package com.example.backend.report.service;

import com.example.backend.common.service.InputSanitizer;
import com.example.backend.problemtype.service.ProblemTypeService;

import com.example.backend.report.dto.CreateReportRequest;
import com.example.backend.report.dto.NearbyReportResponse;
import com.example.backend.report.dto.ReportNoteResponse;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.admin.service.SystemSettingsService;
import com.example.backend.common.exception.ApiException;
import com.example.backend.report.exception.DuplicateReportException;
import com.example.backend.problemtype.model.ProblemType;
import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportNote;
import com.example.backend.report.model.ReportPhoto;
import com.example.backend.report.model.ReportStatus;
import com.example.backend.report.model.ReportUpvote;
import com.example.backend.report.model.ReportVisibility;
import com.example.backend.user.model.User;
import com.example.backend.report.repository.ReportNoteRepository;
import com.example.backend.report.repository.ReportPhotoRepository;
import com.example.backend.report.repository.ReportRepository;
import com.example.backend.report.repository.ReportUpvoteRepository;
import com.example.backend.user.repository.UserRepository;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.util.AbstractMap;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Core service for report management.
 * <p>
 * Handles report creation with duplicate detection, nearby report queries, listing,
 * retrieval, upvoting, and photo URL resolution. Supports both PostgreSQL/PostGIS
 * (authoritative duplicate detection) and H2 (Haversine fallback) databases.
 */
@Service
public class ReportService {

    private static final Logger log = LoggerFactory.getLogger(ReportService.class);

    private final ReportRepository reportRepository;
    private final ReportPhotoRepository photoRepository;
    private final ReportUpvoteRepository upvoteRepository;
    private final ReportNoteRepository noteRepository;
    private final ProblemTypeService problemTypeService;
    private final SystemSettingsService systemSettingsService;
    private final UserRepository userRepository;
    private final RedisGeoService redisGeoService;
    private final PhotoStorageService photoStorageService;
    private final InputSanitizer sanitizer;
    private final TransactionTemplate transactionTemplate;
    private final ConcurrentHashMap<String, ReentrantLock> localCellLocks = new ConcurrentHashMap<>();
    private final boolean isPostgres;

    public ReportService(
            ReportRepository reportRepository,
            ReportPhotoRepository photoRepository,
            ReportUpvoteRepository upvoteRepository,
            ReportNoteRepository noteRepository,
            ProblemTypeService problemTypeService,
            SystemSettingsService systemSettingsService,
            UserRepository userRepository,
            RedisGeoService redisGeoService,
            PhotoStorageService photoStorageService,
            InputSanitizer sanitizer,
            PlatformTransactionManager transactionManager,
            DataSource dataSource) {
        this.reportRepository = reportRepository;
        this.photoRepository = photoRepository;
        this.upvoteRepository = upvoteRepository;
        this.noteRepository = noteRepository;
        this.problemTypeService = problemTypeService;
        this.systemSettingsService = systemSettingsService;
        this.userRepository = userRepository;
        this.redisGeoService = redisGeoService;
        this.photoStorageService = photoStorageService;
        this.sanitizer = sanitizer;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.isPostgres = detectPostgres(dataSource);
    }

    /**
     * Creates a new report with duplicate detection.
     * <p>
     * Validates coordinates, resolves the problem type, sanitizes text, stores photos
     * (with EXIF/GPS stripping), acquires cell locks to prevent concurrent duplicates,
     * checks for existing duplicates via Redis GEO (fast path) and PostGIS (authoritative),
     * then persists the report and photos.
     *
     * @param request        the report creation request (validated)
     * @param photos         the uploaded photo files (may be empty)
     * @param reporterUserId the ID of the reporting user, or null if anonymous
     * @return the created {@link ReportResponse}
     * @throws DuplicateReportException if a similar open report already exists within radius
     */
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

        String cellKey = problemType.getSlug() + ":" + Math.round(request.latitude() * 1000) + ":" + Math.round(request.longitude() * 1000);
        ReentrantLock localLock = localCellLocks.computeIfAbsent(cellKey, k -> new ReentrantLock());
        localLock.lock();
        String lockHandle = acquireRedisCellLockWithRetry(problemType.getSlug(), request.latitude(), request.longitude());
        final List<PhotoStorageService.StoredPhoto> storedPhotos = new ArrayList<>();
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
                    double duplicateRadiusMeters = systemSettingsService.getDuplicateRadiusMeters();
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

                // Store photos only after duplicate checks pass, so rejected submissions leave no files behind.
                storedPhotos.addAll(photoStorageService.storeValidatedPhotos(photos));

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
        } catch (RuntimeException ex) {
            photoStorageService.deleteStoredPhotos(storedPhotos);
            throw ex;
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

    /**
     * Finds public reports near a given location (convenience overload without user context).
     *
     * @param categorySlug optional problem-type category slug
     * @param latitude     the centre latitude
     * @param longitude    the centre longitude
     * @param radiusMeters optional search radius in meters
     * @return a list of {@link NearbyReportResponse} objects
     */
    @Transactional(readOnly = true)
    public List<NearbyReportResponse> findNearbyPublic(
            String categorySlug,
            double latitude,
            double longitude,
            Double radiusMeters) {
        return findNearbyPublic(categorySlug, latitude, longitude, radiusMeters, null, null);
    }

    /**
     * Finds public reports near a given location with user context for upvote/ownership flags.
     * <p>
     * Uses PostGIS {@code ST_DWithin} on PostgreSQL, or Haversine distance on H2.
     * Results are capped at 50 km radius.
     *
     * @param categorySlug optional problem-type category slug
     * @param latitude     the centre latitude
     * @param longitude    the centre longitude
     * @param radiusMeters optional search radius in meters
     * @param currentUserId the ID of the current user, or null
     * @param clientIp     the client IP address, or null
     * @return a list of {@link NearbyReportResponse} objects
     */
    @Transactional(readOnly = true)
    public List<NearbyReportResponse> findNearbyPublic(
            String categorySlug,
            double latitude,
            double longitude,
            Double radiusMeters,
            Long currentUserId,
            String clientIp) {

        validateCoordinates(latitude, longitude);
        double defaultRadius = systemSettingsService.getDuplicateRadiusMeters();
        double radius = (radiusMeters != null && radiusMeters > 0) ? Math.min(radiusMeters, 50_000) : defaultRadius;

        ProblemType problemType = (categorySlug != null && !categorySlug.isBlank())
                ? problemTypeService.resolveActiveBySlug(categorySlug)
                : null;

        String voterKey = (currentUserId != null) ? "user:" + currentUserId : (clientIp != null ? "ip:" + clientIp : null);

        if (isPostgres) {
            List<ReportRepository.NearbyReportProjection> projections = (problemType != null)
                    ? reportRepository.findNearbyPublicActivePostGisByType(
                            problemType.getId(), latitude, longitude, radius)
                    : reportRepository.findNearbyPublicActivePostGisAll(
                            latitude, longitude, radius);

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

    /**
     * Lists reports with optional filtering by category, status, bounding box, and ownership.
     *
     * @param categorySlug  optional problem-type category slug
     * @param statusRaw     optional status filter
     * @param minLng        optional minimum longitude (bounding box)
     * @param minLat        optional minimum latitude (bounding box)
     * @param maxLng        optional maximum longitude (bounding box)
     * @param maxLat        optional maximum latitude (bounding box)
     * @param currentUserId the ID of the current user, or null
     * @param isAdminOrEmployee whether the user has admin or employee role
     * @param mineOnly      optional filter to show only the current user's reports
     * @param page          the zero-based page number
     * @param size          the page size
     * @return a paginated page of {@link ReportResponse} objects
     */
    @Transactional(readOnly = true)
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

            boolean shouldFilterByOwner = Boolean.TRUE.equals(mineOnly)
                    || (!isAdminOrEmployee && currentUserId != null && !Boolean.FALSE.equals(mineOnly));

            if (shouldFilterByOwner) {
                Predicate ownerPred = cb.equal(root.join("reporter", JoinType.LEFT).get("id"), currentUserId);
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
            return predicates.isEmpty() ? cb.conjunction() : cb.and(predicates.toArray(new Predicate[0]));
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
                isOwnedBy(r, currentUserId),
                noteRepository.findByReportIdOrderByCreatedAtDesc(r.getId()).stream()
                        .map(ReportNoteResponse::from)
                        .toList()
        ));
    }

    /**
     * Lists reports (overload without the mineOnly parameter).
     *
     * @param categorySlug   optional problem-type category slug
     * @param statusRaw      optional status filter
     * @param minLng         optional minimum longitude
     * @param minLat         optional minimum latitude
     * @param maxLng         optional maximum longitude
     * @param maxLat         optional maximum latitude
     * @param currentUserId  the ID of the current user, or null
     * @param isAdminOrEmployee whether the user has admin or employee role
     * @param page           the zero-based page number
     * @param size           the page size
     * @return a paginated page of {@link ReportResponse} objects
     */
    @Transactional(readOnly = true)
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

    /**
     * Retrieves a single report by ID with access control.
     * <p>
     * Private reports are only visible to the reporter or to admin/employee users.
     *
     * @param id             the ID of the report
     * @param currentUserId  the ID of the current user, or null
     * @param isAdminOrEmployee whether the user has admin or employee role
     * @return the {@link ReportResponse} including staff notes
     */
    @Transactional(readOnly = true)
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
        List<ReportNoteResponse> notes = noteRepository.findByReportIdOrderByCreatedAtDesc(report.getId()).stream()
                .map(ReportNoteResponse::from)
                .toList();
        return ReportResponse.from(
                report,
                photoUrlsForReport(report.getId()),
                upvoted,
                isOwnedBy(report, currentUserId),
                notes);
    }

    /**
     * Upvotes a report.
     * <p>
     * Users cannot upvote their own reports. Private reports can only be upvoted by
     * their reporter. Each user/IP can upvote a report at most once.
     *
     * @param id          the ID of the report to upvote
     * @param currentUserId the ID of the current user, or null
     * @param clientIp    the client IP address (used for anonymous upvoting)
     * @return the updated {@link ReportResponse}
     */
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

    /**
     * Checks whether a report is owned by a given user.
     *
     * @param report the report
     * @param userId the user ID, or null
     * @return true if the user owns the report
     */
    public boolean isOwnedBy(Report report, Long userId) {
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

    public List<String> photoUrlsForReport(Long reportId) {
        return photoRepository.findByReportIdOrderByIdAsc(reportId).stream()
                .map(p -> "/api/reports/photos/" + p.getStorageKey())
                .toList();
    }

    private void validateCoordinates(Double lat, Double lng) {
        if (lat == null || Double.isNaN(lat) || Double.isInfinite(lat) || lat < -90.0 || lat > 90.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Latitude must be between -90 and 90.");
        }
        if (lng == null || Double.isNaN(lng) || Double.isInfinite(lng) || lng < -180.0 || lng > 180.0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Longitude must be between -180 and 180.");
        }
    }

    /**
     * Calculates the great-circle distance between two coordinates using the Haversine formula.
     *
     * @param lat1 latitude of point 1
     * @param lng1 longitude of point 1
     * @param lat2 latitude of point 2
     * @param lng2 longitude of point 2
     * @return distance in meters
     */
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
