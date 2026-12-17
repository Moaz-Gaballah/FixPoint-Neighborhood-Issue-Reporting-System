package com.example.backend.operator.service;

import com.example.backend.common.exception.ApiException;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportNote;
import com.example.backend.report.model.ReportStatus;
import com.example.backend.report.repository.ReportNoteRepository;
import com.example.backend.report.repository.ReportRepository;
import com.example.backend.report.service.ReportService;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.repository.UserRepository;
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
 * Service for operator-level report operations.
 * <p>
 * Operators can view the triage queue, retrieve report details, update report status,
 * and assign reports to staff members. This service mirrors the employee triage
 * capabilities but is exposed under the {@code /api/operator/**} endpoint path.
 */
@Service
public class OperatorReportService {

    private final ReportRepository reportRepository;
    private final ReportNoteRepository noteRepository;
    private final UserRepository userRepository;
    private final ReportService reportService;

    public OperatorReportService(
            ReportRepository reportRepository,
            ReportNoteRepository noteRepository,
            UserRepository userRepository,
            ReportService reportService) {
        this.reportRepository = reportRepository;
        this.noteRepository = noteRepository;
        this.userRepository = userRepository;
        this.reportService = reportService;
    }

    /**
     * Lists reports in the operator triage queue with optional filtering and pagination.
     *
     * @param categorySlug optional problem-type category slug filter
     * @param statusRaw    optional status filter
     * @param governorate  optional governorate filter
     * @param search       optional full-text search term
     * @param assignedToMe optional filter to show only reports assigned to the current user
     * @param sortBy       the sort field (default {@code priority})
     * @param currentUserId the ID of the current operator
     * @param page         the zero-based page number
     * @param size         the page size
     * @return a paginated page of {@link ReportResponse} objects
     */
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

        ReportStatus status = (statusRaw != null && !statusRaw.isBlank())
                ? ReportStatus.fromInput(statusRaw)
                : null;

        Specification<Report> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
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

    /**
     * Retrieves a single report by ID for operator viewing.
     *
     * @param id            the ID of the report
     * @param currentUserId the ID of the current operator
     * @return the {@link ReportResponse} including staff notes
     */
    public ReportResponse getReport(Long id, Long currentUserId) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        return ReportResponse.from(
                report,
                reportService.photoUrlsForReport(report.getId()),
                false,
                reportService.isOwnedBy(report, currentUserId),
                notesForReport(report.getId()));
    }

    /**
     * Updates the status of a report and optionally adds a staff note.
     * <p>
     * When the status is set to {@code resolved}, the {@code resolvedAt} timestamp is set.
     * When the status changes away from {@code resolved}, the timestamp is cleared.
     *
     * @param id            the ID of the report
     * @param rawStatus     the new status string
     * @param rawNote       optional staff note
     * @param actorUserId   the ID of the operator performing the action
     * @return the updated {@link ReportResponse}
     */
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

        String cleanNote = (rawNote != null && !rawNote.isBlank())
                ? rawNote.trim()
                : null;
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

        return ReportResponse.from(
                saved,
                reportService.photoUrlsForReport(saved.getId()),
                false,
                reportService.isOwnedBy(saved, actorUserId),
                notesForReport(saved.getId()));
    }

    /**
     * Assigns a report to a staff member.
     * <p>
     * If no assignee ID is provided, the report is assigned to the current operator.
     *
     * @param id            the ID of the report
     * @param assigneeId    optional ID of the user to assign the report to
     * @param actorUserId   the ID of the operator performing the assignment
     * @return the updated {@link ReportResponse}
     */
    @Transactional
    public ReportResponse assignReport(Long id, Long assigneeId, Long actorUserId) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        Long targetId = (assigneeId != null) ? assigneeId : actorUserId;
        if (targetId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Assignee user ID is required.");
        }
        User assignee = userRepository.findById(targetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assignee user not found."));
        if (assignee.getRole() != Role.OPERATOR && assignee.getRole() != Role.EMPLOYEE && assignee.getRole() != Role.ADMIN) {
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

    /**
     * Retrieves staff notes for a report.
     *
     * @param reportId the ID of the report
     * @return a list of staff notes
     */
    public List<com.example.backend.report.dto.ReportNoteResponse> notesForReport(Long reportId) {
        return noteRepository.findByReportIdOrderByCreatedAtDesc(reportId).stream()
                .map(com.example.backend.report.dto.ReportNoteResponse::from)
                .toList();
    }
}
