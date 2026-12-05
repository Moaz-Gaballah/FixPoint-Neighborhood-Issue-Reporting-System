package com.example.backend.service;

import com.example.backend.dto.ReportNoteResponse;
import com.example.backend.dto.ReportResponse;
import com.example.backend.exception.ApiException;
import com.example.backend.model.ProblemType;
import com.example.backend.model.Report;
import com.example.backend.model.ReportNote;
import com.example.backend.model.ReportStatus;
import com.example.backend.model.Role;
import com.example.backend.model.User;
import com.example.backend.repository.ReportNoteRepository;
import com.example.backend.repository.ReportRepository;
import com.example.backend.repository.UserRepository;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Handles Employee / Governor triage queue, report assignment, status
 * transitions, and staff notes.
 */
@Service
public class EmployeeReportService {

    private final ReportRepository reportRepository;
    private final ReportNoteRepository noteRepository;
    private final ProblemTypeService problemTypeService;
    private final UserRepository userRepository;
    private final RedisGeoService redisGeoService;
    private final InputSanitizer sanitizer;
    private final ReportService reportService;

    public EmployeeReportService(
            ReportRepository reportRepository,
            ReportNoteRepository noteRepository,
            ProblemTypeService problemTypeService,
            UserRepository userRepository,
            RedisGeoService redisGeoService,
            InputSanitizer sanitizer,
            ReportService reportService) {
        this.reportRepository = reportRepository;
        this.noteRepository = noteRepository;
        this.problemTypeService = problemTypeService;
        this.userRepository = userRepository;
        this.redisGeoService = redisGeoService;
        this.sanitizer = sanitizer;
        this.reportService = reportService;
    }

    public Page<ReportResponse> listQueue(
            String categorySlug,
            String statusRaw,
            String governorate,
            String search,
            Boolean assignedToMe,
            String sortBy,
            Long currentUserId,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Sort sort = "priority".equalsIgnoreCase(sortBy) || "upvotes".equalsIgnoreCase(sortBy)
                ? Sort.by(Sort.Order.desc("upvotes"), Sort.Order.desc("createdAt"))
                : Sort.by(Sort.Direction.DESC, "createdAt");
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);

        ProblemType problemType = (categorySlug != null && !categorySlug.isBlank())
                ? problemTypeService.resolveActiveBySlug(categorySlug)
                : null;
        ReportStatus status = (statusRaw != null && !statusRaw.isBlank())
                ? ReportStatus.fromInput(statusRaw)
                : null;

        Specification<Report> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (problemType != null) {
                predicates.add(cb.equal(root.get("problemType").get("id"), problemType.getId()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (Boolean.TRUE.equals(assignedToMe) && currentUserId != null) {
                predicates.add(cb.equal(root.get("assignedTo").get("id"), currentUserId));
            }
            if (governorate != null && !governorate.isBlank()) {
                var reporterJoin = root.join("reporter", JoinType.LEFT);
                String govPattern = "%" + governorate.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(reporterJoin.get("governorate")), govPattern),
                        cb.like(cb.lower(root.get("address")), govPattern)));
            }
            if (search != null && !search.isBlank()) {
                String q = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), q),
                        cb.like(cb.lower(root.get("address")), q),
                        cb.like(cb.lower(root.get("description")), q)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return reportRepository.findAll(spec, pageable)
                .map(r -> ReportResponse.from(
                        r,
                        reportService.photoUrlsForReport(r.getId()),
                        false,
                        reportService.isOwnedBy(r, currentUserId),
                        notesForReport(r.getId())));
    }

    @Transactional
    public ReportResponse updateStatus(Long id, String rawStatus, String rawNote, Long actorUserId) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        ReportStatus newStatus = ReportStatus.fromInput(rawStatus);
        report.setStatus(newStatus);
        if (newStatus == ReportStatus.resolved && report.getResolvedAt() == null) {
            report.setResolvedAt(Instant.now());
        } else if (newStatus != ReportStatus.resolved) {
            report.setResolvedAt(null);
        }
        Report saved = reportRepository.save(report);

        String cleanNote = (rawNote != null && !rawNote.isBlank()) ? sanitizer.sanitizeText(rawNote) : null;
        if (cleanNote != null && !cleanNote.isBlank()) {
            ReportNote note = new ReportNote();
            note.setReport(saved);
            if (actorUserId != null) {
                userRepository.findById(actorUserId).ifPresent(note::setAuthor);
            }
            note.setStatus(newStatus.toFrontendStatus());
            note.setNote(cleanNote);
            noteRepository.save(note);
        }

        if (newStatus.isActiveForDuplicates()) {
            redisGeoService.addActiveReport(
                    saved.getProblemType().getSlug(), saved.getId(), saved.getLatitude(), saved.getLongitude());
        } else {
            redisGeoService.removeReport(saved.getProblemType().getSlug(), saved.getId());
        }

        return ReportResponse.from(
                saved,
                reportService.photoUrlsForReport(saved.getId()),
                false,
                reportService.isOwnedBy(saved, actorUserId),
                notesForReport(saved.getId()));
    }

    @Transactional
    public ReportResponse assignReport(Long id, Long assigneeId, Long actorUserId, boolean isAdmin) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        Long targetId = (assigneeId != null && isAdmin) ? assigneeId : actorUserId;
        if (targetId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Assignee user ID is required.");
        }
        User assignee = userRepository.findById(targetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assignee user not found."));
        if (assignee.getRole() != Role.EMPLOYEE && assignee.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Reports can only be assigned to staff members.");
        }
        report.setAssignedTo(assignee);
        if (report.getStatus() == ReportStatus.open) {
            report.setStatus(ReportStatus.in_progress);
        }
        Report saved = reportRepository.save(report);
        return ReportResponse.from(
                saved,
                reportService.photoUrlsForReport(saved.getId()),
                false,
                reportService.isOwnedBy(saved, actorUserId),
                notesForReport(saved.getId()));
    }

    public List<ReportNoteResponse> notesForReport(Long reportId) {
        return noteRepository.findByReportIdOrderByCreatedAtDesc(reportId).stream()
                .map(ReportNoteResponse::from)
                .toList();
    }
}
