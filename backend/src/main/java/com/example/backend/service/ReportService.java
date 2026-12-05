package com.example.backend.service;

import com.example.backend.dto.AdminAnalyticsResponse;
import com.example.backend.dto.CreateReportRequest;
import com.example.backend.dto.NearbyReportResponse;
import com.example.backend.dto.ReportNoteResponse;
import com.example.backend.dto.ReportResponse;
import com.example.backend.exception.ApiException;
import com.example.backend.exception.DuplicateReportException;
import com.example.backend.model.*;
import com.example.backend.repository.ReportNoteRepository;
import com.example.backend.repository.ReportPhotoRepository;
import com.example.backend.repository.ReportRepository;
import com.example.backend.repository.ReportUpvoteRepository;
import com.example.backend.repository.UserRepository;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class ReportService {

    private static final Logger log = LoggerFactory.getLogger(ReportService.class);

    private final ReportRepository reportRepository;
    private final ReportPhotoRepository photoRepository;
    private final ReportUpvoteRepository upvoteRepository;
    private final ReportNoteRepository noteRepository;
    private final ProblemTypeService problemTypeService;
    private final UserRepository userRepository;
    private final RedisGeoService redisGeoService;
    private final PhotoStorageService photoStorageService;
    private final InputSanitizer sanitizer;
    private final TransactionTemplate transactionTemplate;
    private final ConcurrentHashMap<String, ReentrantLock> localCellLocks = new ConcurrentHashMap<>();
    private final double duplicateRadiusMeters;
    private final boolean isPostgres;

    public ReportService(
            ReportRepository reportRepository,
            ReportPhotoRepository photoRepository,
            ReportUpvoteRepository upvoteRepository,
            ReportNoteRepository noteRepository,
            ProblemTypeService problemTypeService,
            UserRepository userRepository,
            RedisGeoService redisGeoService,
            PhotoStorageService photoStorageService,
            InputSanitizer sanitizer,
            PlatformTransactionManager transactionManager,
            DataSource dataSource,
            @Value("${fixpoint.reports.duplicate-radius-meters:100}") double duplicateRadiusMeters) {
        this.reportRepository = reportRepository;
        this.photoRepository = photoRepository;
        this.upvoteRepository = upvoteRepository;
        this.noteRepository = noteRepository;
        this.problemTypeService = problemTypeService;
        this.userRepository = userRepository;
        this.redisGeoService = redisGeoService;
        this.photoStorageService = photoStorageService;
        this.sanitizer = sanitizer;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.duplicateRadiusMeters = duplicateRadiusMeters;
        this.isPostgres = detectPostgres(dataSource);
    }

    public ReportResponse createReport(
            CreateReportRequest request,
            List<MultipartFile> photos,
            Long reporterUserId) {

        validateCoordinates(request.latitude(), request.longitude());

        ProblemType problemType = problemTypeService.resolveActiveBySlug(request.category());
        ReportVisibility visibility = ReportVisibility.fromInput(request.visibility());

        String cleanDescription = sanitizer.sanitizeText(request.description());
        if (cleanDescription == null || cleanDescription.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Description is required.");
        }
        String rawTitle = (request.title() != null && !request.title().isBlank())
                ? request.title()
                : problemType.getName();
        String cleanTitle = sanitizer.sanitizeText(rawTitle);
        if (cleanTitle.length() > 120) {
            cleanTitle = cleanTitle.substring(0, 120);
        }
        String cleanAddress = (request.address() != null && !request.address().isBlank())
                ? sanitizer.sanitizeText(request.address())
                : "Pin location";

        // Validate & store photos outside web root (strips EXIF GPS)
        List<PhotoStorageService.StoredPhoto> storedPhotos = photoStorageService.storeValidatedPhotos(photos);

        String cellKey = problemType.getSlug() + ":" + Math.round(request.latitude() * 1000) + ":" + Math.round(request.longitude() * 1000);
        ReentrantLock localLock = localCellLocks.computeIfAbsent(cellKey, k -> new ReentrantLock());
        localLock.lock();
        String lockHandle = acquireRedisCellLockWithRetry(problemType.getSlug(), request.latitude(), request.longitude());
        try {
            final String finalTitle = cleanTitle;
            final String finalAddress = cleanAddress;
            return transactionTemplate.execute(status -> {
                if (isPostgres) {
                    int cellHash = Objects.hash(
                            Math.round(request.latitude() * 1000),
                            Math.round(request.longitude() * 1000)
                    );
                    reportRepository.acquireAdvisoryXactLock(problemType.getId().intValue(), cellHash);
                }

                boolean forceSubmit = Boolean.TRUE.equals(request.force());
                if (!forceSubmit) {
                    // Layer 1 (fast path): Redis GEOSEARCH
                    Optional<List<RedisGeoService.GeoMatch>> redisMatches = redisGeoService.findNearby(
                            problemType.getSlug(), request.latitude(), request.longitude(), duplicateRadiusMeters);
                    if (redisMatches.isPresent() && !redisMatches.get().isEmpty()) {
                        log.debug("Redis GEO fast-path found {} candidate duplicates for type {}",
                                redisMatches.get().size(), problemType.getSlug());
                    }

                    // Layer 2 (authoritative): PostGIS ST_DWithin inside the insert transaction
                    List<NearbyReportResponse> duplicates = findActiveDuplicatesAuthoritative(
                            problemType, request.latitude(), request.longitude(), duplicateRadiusMeters);
                    if (!duplicates.isEmpty()) {
                        throw new DuplicateReportException(
                                "A similar open report already exists within "
                                        + Math.round(duplicateRadiusMeters) + " m.",
                                duplicates);
                    }
                }

                Report report = new Report();
                report.setProblemType(problemType);
                if (reporterUserId != null) {
                    userRepository.findById(reporterUserId).ifPresent(report::setReporter);
                }
                report.setTitle(finalTitle);
                report.setDescription(cleanDescription);
                report.setAddress(finalAddress);
                report.setLatitude(request.latitude());
                report.setLongitude(request.longitude());
                report.setVisibility(visibility.getValue());
                report.setStatus(ReportStatus.open);
                report.setUpvotes(1);

                Report saved = reportRepository.saveAndFlush(report);

                List<String> photoUrls = new ArrayList<>();
                for (PhotoStorageService.StoredPhoto sp : storedPhotos) {
                    ReportPhoto photo = new ReportPhoto();
                    photo.setReport(saved);
                    photo.setStorageKey(sp.storageKey());
                    photo.setContentType(sp.contentType());
                    photo.setFileSize(sp.fileSize());
                    photoRepository.save(photo);
                    photoUrls.add("/api/reports/photos/" + sp.storageKey());
                }

                if (visibility == ReportVisibility.public_view) {
                    redisGeoService.addActiveReport(
                            problemType.getSlug(), saved.getId(), saved.getLatitude(), saved.getLongitude());
                }

                return ReportResponse.from(saved, photoUrls, false, reporterUserId != null);
            });
        } finally {
            redisGeoService.releaseCellLock(lockHandle);
            localLock.unlock();
        }
    }

    private String acquireRedisCellLockWithRetry(String slug, double lat, double lng) {
        for (int attempt = 0; attempt < 15; attempt++) {
            String handle = redisGeoService.tryAcquireCellLock(slug, lat, lng, Duration.ofSeconds(5));
            if (handle != null) {
                return handle;
            }
            try {
                Thread.sleep(50);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return null;
            }
        }
        return null;
    }

    public List<NearbyReportResponse> findNearbyPublic(
            String categorySlug,
            double latitude,
            double longitude,
            Double radiusMeters) {
        return findNearbyPublic(categorySlug, latitude, longitude, radiusMeters, null, null);
    }

    public List<NearbyReportResponse> findNearbyPublic(
            String categorySlug,
            double latitude,
            double longitude,
            Double radiusMeters,
            Long currentUserId,
            String clientIp) {

        validateCoordinates(latitude, longitude);
        double radius = (radiusMeters != null && radiusMeters > 0) ? Math.min(radiusMeters, 50_000) : duplicateRadiusMeters;

        ProblemType problemType = (categorySlug != null && !categorySlug.isBlank())
                ? problemTypeService.resolveActiveBySlug(categorySlug)
                : null;

        String voterKey = (currentUserId != null) ? "user:" + currentUserId : (clientIp != null ? "ip:" + clientIp : null);

        if (isPostgres) {
            List<ReportRepository.NearbyReportProjection> projections = reportRepository.findNearbyPublicActivePostGis(
                            problemType != null ? problemType.getId() : null,
                            latitude,
                            longitude,
                            radius);

            List<Long> ids = projections.stream().map(ReportRepository.NearbyReportProjection::getId).toList();
            Set<Long> upvotedIds = (voterKey != null && !ids.isEmpty())
                    ? upvoteRepository.findUpvotedReportIds(voterKey, ids)
                    : Set.of();

            return projections.stream()
                    .map(p -> {
                        List<String> photos = photoUrlsForReport(p.getId());
                        return new NearbyReportResponse(
                                String.valueOf(p.getId()),
                                p.getTitle(),
                                p.getDescription() != null ? p.getDescription() : "",
                                p.getAddress() != null ? p.getAddress() : "Pin location",
                                p.getCategory(),
                                ReportStatus.fromInput(p.getStatus()).toFrontendStatus(),
                                p.getLatitude(),
                                p.getLongitude(),
                                Math.round(p.getDistanceMeters()),
                                p.getUpvotes(),
                                photos.isEmpty() ? null : photos.get(0),
                                photos,
                                upvotedIds.contains(p.getId()),
                                currentUserId != null && currentUserId.equals(p.getReporterId())
                        );
                    })
                    .toList();
        }

        // H2 / non-PostGIS fallback
        var nearbyReports = reportRepository.findByStatusIn(List.of(ReportStatus.open, ReportStatus.in_progress)).stream()
                .filter(r -> "public".equals(r.getVisibility()))
                .filter(r -> problemType == null || r.getProblemType().getId().equals(problemType.getId()))
                .map(r -> new AbstractMap.SimpleEntry<>(r, haversineMeters(latitude, longitude, r.getLatitude(), r.getLongitude())))
                .filter(e -> e.getValue() <= radius)
                .sorted(Comparator.comparingDouble(Map.Entry::getValue))
                .toList();

        List<Long> ids = nearbyReports.stream().map(e -> e.getKey().getId()).toList();
        Set<Long> upvotedIds = (voterKey != null && !ids.isEmpty())
                ? upvoteRepository.findUpvotedReportIds(voterKey, ids)
                : Set.of();

        return nearbyReports.stream()
                .map(e -> toNearbyDto(
                        e.getKey(),
                        e.getValue(),
                        upvotedIds.contains(e.getKey().getId()),
                        isOwnedBy(e.getKey(), currentUserId)))
                .toList();
    }

    public Page<ReportResponse> listReports(
            String categorySlug,
            String statusRaw,
            Double minLng,
            Double minLat,
            Double maxLng,
            Double maxLat,
            Long currentUserId,
            boolean isAdminOrEmployee,
            Boolean mineOnly,
            int page,
            int size) {

        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        ProblemType problemType = (categorySlug != null && !categorySlug.isBlank())
                ? problemTypeService.resolveActiveBySlug(categorySlug)
                : null;
        ReportStatus status = (statusRaw != null && !statusRaw.isBlank())
                ? ReportStatus.fromInput(statusRaw)
                : null;

        Specification<Report> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // User report ownership & upvoted reports:
            // 1. If mineOnly == true (or non-admin resident viewing reports without explicit mine=false):
            //    Return reports belonging to currentUserId OR upvoted by currentUserId.
            // 2. If admin/employee (and not mineOnly): can see all reports.
            // 3. If unauthenticated: only public reports.
            boolean shouldFilterByOwner = Boolean.TRUE.equals(mineOnly)
                    || (!isAdminOrEmployee && currentUserId != null && !Boolean.FALSE.equals(mineOnly));

            if (shouldFilterByOwner) {
                Predicate ownerPred = cb.equal(root.get("reporter").get("id"), currentUserId);
                if (Boolean.TRUE.equals(mineOnly)) {
                    predicates.add(ownerPred);
                } else {
                    String voterKey = "user:" + currentUserId;
                    var subquery = query.subquery(Long.class);
                    var upvoteRoot = subquery.from(ReportUpvote.class);
                    subquery.select(upvoteRoot.get("report").get("id"))
                            .where(
                                    cb.equal(upvoteRoot.get("voterKey"), voterKey),
                                    cb.equal(upvoteRoot.get("report").get("id"), root.get("id"))
                            );
                    predicates.add(cb.or(ownerPred, cb.exists(subquery)));
                }
            } else if (!isAdminOrEmployee) {
                predicates.add(cb.equal(root.get("visibility"), "public"));
            }

            if (problemType != null) {
                predicates.add(cb.equal(root.get("problemType").get("id"), problemType.getId()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (minLat != null && maxLat != null && minLng != null && maxLng != null) {
                predicates.add(cb.between(root.get("latitude"), minLat, maxLat));
                predicates.add(cb.between(root.get("longitude"), minLng, maxLng));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Report> pageResult = reportRepository.findAll(spec, pageable);
        List<Long> reportIds = pageResult.getContent().stream().map(Report::getId).toList();
        String voterKey = currentUserId != null ? "user:" + currentUserId : null;
        Set<Long> upvotedIds = (voterKey != null && !reportIds.isEmpty())
                ? upvoteRepository.findUpvotedReportIds(voterKey, reportIds)
                : Set.of();

        return pageResult.map(r -> ReportResponse.from(
                r,
                photoUrlsForReport(r.getId()),
                upvotedIds.contains(r.getId()),
                isOwnedBy(r, currentUserId)
        ));
    }

    public Page<ReportResponse> listReports(
            String categorySlug,
            String statusRaw,
            Double minLng,
            Double minLat,
            Double maxLng,
            Double maxLat,
            Long currentUserId,
            boolean isAdminOrEmployee,
            int page,
            int size) {
        return listReports(
                categorySlug, statusRaw, minLng, minLat, maxLng, maxLat,
                currentUserId, isAdminOrEmployee, null, page, size);
    }

    public ReportResponse getReport(Long id, Long currentUserId, boolean isAdminOrEmployee) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));

        boolean isPrivate = "private".equalsIgnoreCase(report.getVisibility());
        if (isPrivate && !isAdminOrEmployee) {
            Long reporterId = report.getReporter() != null ? report.getReporter().getId() : null;
            if (currentUserId == null || !currentUserId.equals(reporterId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You do not have permission to view this private report.");
            }
        }
        boolean upvoted = currentUserId != null
                && upvoteRepository.existsByReportIdAndVoterKey(report.getId(), "user:" + currentUserId);
        return ReportResponse.from(
                report,
                photoUrlsForReport(report.getId()),
                upvoted,
                isOwnedBy(report, currentUserId),
                notesForReport(report.getId()));
    }

    @Transactional
    public ReportResponse updateStatus(Long id, String rawStatus) {
        return updateStatus(id, rawStatus, null, null);
    }

    @Transactional
    public ReportResponse updateStatus(Long id, String rawStatus, String rawNote, Long actorUserId) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        ReportStatus newStatus = ReportStatus.fromInput(rawStatus);
        report.setStatus(newStatus);
        if (newStatus == ReportStatus.resolved && report.getResolvedAt() == null) {
            report.setResolvedAt(java.time.Instant.now());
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
            // Explicitly clean up resolved/rejected members from Redis GEO set
            redisGeoService.removeReport(saved.getProblemType().getSlug(), saved.getId());
        }

        return ReportResponse.from(
                saved,
                photoUrlsForReport(saved.getId()),
                false,
                isOwnedBy(saved, actorUserId),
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
                photoUrlsForReport(saved.getId()),
                false,
                isOwnedBy(saved, actorUserId),
                notesForReport(saved.getId()));
    }

    public Page<ReportResponse> listEmployeeReports(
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
                        cb.like(cb.lower(root.get("address")), govPattern)
                ));
            }
            if (search != null && !search.isBlank()) {
                String q = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), q),
                        cb.like(cb.lower(root.get("address")), q),
                        cb.like(cb.lower(root.get("description")), q)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return reportRepository.findAll(spec, pageable)
                .map(r -> ReportResponse.from(
                        r,
                        photoUrlsForReport(r.getId()),
                        false,
                        isOwnedBy(r, currentUserId),
                        notesForReport(r.getId())));
    }

    public AdminAnalyticsResponse getAnalytics() {
        List<Report> all = reportRepository.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        byStatus.put("received", 0L);
        byStatus.put("in_progress", 0L);
        byStatus.put("resolved", 0L);
        byStatus.put("rejected", 0L);

        Map<String, Long> byCategory = new LinkedHashMap<>();
        double totalResolutionHours = 0.0;
        long resolvedCount = 0;

        for (Report r : all) {
            String feStatus = r.getStatus().toFrontendStatus();
            byStatus.merge(feStatus, 1L, Long::sum);
            String slug = r.getProblemType().getSlug();
            byCategory.merge(slug, 1L, Long::sum);
            if (r.getStatus() == ReportStatus.resolved && r.getResolvedAt() != null && r.getCreatedAt() != null) {
                long minutes = Duration.between(r.getCreatedAt(), r.getResolvedAt()).toMinutes();
                totalResolutionHours += Math.max(0, minutes) / 60.0;
                resolvedCount++;
            }
        }

        double avgHours = resolvedCount > 0
                ? Math.round((totalResolutionHours / resolvedCount) * 10.0) / 10.0
                : 0.0;

        List<ReportResponse> topOpen = all.stream()
                .filter(r -> r.getStatus() == ReportStatus.open || r.getStatus() == ReportStatus.in_progress)
                .sorted(Comparator.comparingInt(Report::getUpvotes).reversed())
                .limit(5)
                .map(r -> ReportResponse.from(r, photoUrlsForReport(r.getId())))
                .toList();

        return new AdminAnalyticsResponse(all.size(), byStatus, byCategory, avgHours, topOpen);
    }

    private List<ReportNoteResponse> notesForReport(Long reportId) {
        return noteRepository.findByReportIdOrderByCreatedAtDesc(reportId).stream()
                .map(ReportNoteResponse::from)
                .toList();
    }

    @Transactional
    public ReportResponse upvote(Long id, Long currentUserId, String clientIp) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report not found."));
        if (isOwnedBy(report, currentUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot upvote your own report.");
        }
        if ("private".equalsIgnoreCase(report.getVisibility())) {
            Long reporterId = report.getReporter() != null ? report.getReporter().getId() : null;
            if (currentUserId == null || !currentUserId.equals(reporterId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Cannot upvote a private report.");
            }
        }

        String voterKey = (currentUserId != null) ? "user:" + currentUserId : "ip:" + clientIp;
        if (!upvoteRepository.existsByReportIdAndVoterKey(id, voterKey)) {
            ReportUpvote upvote = new ReportUpvote();
            upvote.setReport(report);
            if (currentUserId != null) {
                userRepository.findById(currentUserId).ifPresent(upvote::setUser);
            }
            upvote.setVoterKey(voterKey);
            upvoteRepository.save(upvote);
            report.setUpvotes(report.getUpvotes() + 1);
            report = reportRepository.save(report);
        }
        boolean upvoted = currentUserId != null
                && upvoteRepository.existsByReportIdAndVoterKey(report.getId(), "user:" + currentUserId);
        return ReportResponse.from(report, photoUrlsForReport(report.getId()), upvoted);
    }

    private List<NearbyReportResponse> findActiveDuplicatesAuthoritative(
            ProblemType problemType,
            double latitude,
            double longitude,
            double radiusMeters) {
        if (isPostgres) {
            return reportRepository.findNearbyActiveDuplicatesPostGis(
                            problemType.getId(), latitude, longitude, radiusMeters)
                    .stream()
                    .map(p -> {
                        List<String> photos = photoUrlsForReport(p.getId());
                        return new NearbyReportResponse(
                                String.valueOf(p.getId()),
                                p.getTitle(),
                                p.getDescription() != null ? p.getDescription() : "",
                                p.getAddress() != null ? p.getAddress() : "Pin location",
                                p.getCategory(),
                                ReportStatus.fromInput(p.getStatus()).toFrontendStatus(),
                                p.getLatitude(),
                                p.getLongitude(),
                                Math.round(p.getDistanceMeters()),
                                p.getUpvotes(),
                                photos.isEmpty() ? null : photos.get(0),
                                photos,
                                false
                        );
                    })
                    .toList();
        }

        return reportRepository.findByStatusIn(List.of(ReportStatus.open, ReportStatus.in_progress)).stream()
                .filter(r -> "public".equals(r.getVisibility()))
                .filter(r -> r.getProblemType().getId().equals(problemType.getId()))
                .map(r -> new AbstractMap.SimpleEntry<>(r, haversineMeters(latitude, longitude, r.getLatitude(), r.getLongitude())))
                .filter(e -> e.getValue() <= radiusMeters)
                .sorted(Comparator.comparingDouble(Map.Entry::getValue))
                .map(e -> toNearbyDto(e.getKey(), e.getValue(), false))
                .toList();
    }

    private boolean isOwnedBy(Report report, Long userId) {
        return userId != null
                && report.getReporter() != null
                && userId.equals(report.getReporter().getId());
    }

    private NearbyReportResponse toNearbyDto(Report r, double distanceMeters, boolean upvoted) {
        return toNearbyDto(r, distanceMeters, upvoted, false);
    }

    private NearbyReportResponse toNearbyDto(Report r, double distanceMeters, boolean upvoted, boolean ownedByMe) {
        List<String> photos = photoUrlsForReport(r.getId());
        return new NearbyReportResponse(
                String.valueOf(r.getId()),
                r.getTitle(),
                r.getDescription() != null ? r.getDescription() : "",
                r.getAddress() != null ? r.getAddress() : "Pin location",
                r.getProblemType().getSlug(),
                r.getStatus().toFrontendStatus(),
                r.getLatitude(),
                r.getLongitude(),
                Math.round(distanceMeters),
                r.getUpvotes(),
                photos.isEmpty() ? null : photos.get(0),
                photos,
                upvoted,
                ownedByMe
        );
    }

    private List<String> photoUrlsForReport(Long reportId) {
        return photoRepository.findByReportIdOrderByIdAsc(reportId).stream()
                .map(p -> "/api/reports/photos/" + p.getStorageKey())
                .toList();
    }

    private String firstPhotoUrl(Long reportId) {
        return photoRepository.findFirstByReportIdOrderByIdAsc(reportId)
                .map(p -> "/api/reports/photos/" + p.getStorageKey())
                .orElse(null);
    }

    private void validateCoordinates(Double lat, Double lng) {
        if (lat == null || Double.isNaN(lat) || Double.isInfinite(lat) || lat < -90.0 || lat > 90.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Latitude must be between -90 and 90.");
        }
        if (lng == null || Double.isNaN(lng) || Double.isInfinite(lng) || lng < -180.0 || lng > 180.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Longitude must be between -180 and 180.");
        }
    }

    public static double haversineMeters(double lat1, double lng1, double lat2, double lng2) {
        final double R = 6_371_000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return R * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
    }

    private boolean detectPostgres(DataSource dataSource) {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName();
            return product != null && product.toLowerCase(Locale.ROOT).contains("postgresql");
        } catch (Exception ex) {
            return false;
        }
    }
}
