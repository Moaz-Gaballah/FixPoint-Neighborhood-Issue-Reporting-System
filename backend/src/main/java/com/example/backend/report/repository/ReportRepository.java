package com.example.backend.report.repository;

import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/**
 * Repository for Report entities.
 * <p>
 * Provides JPA CRUD operations, specification-based queries, and native PostGIS queries
 * for nearby report and duplicate detection.
 */
public interface ReportRepository extends JpaRepository<Report, Long>, JpaSpecificationExecutor<Report> {

    List<Report> findByStatusIn(Collection<ReportStatus> statuses);

    /**
     * Authoritative PostGIS duplicate check using ST_DWithin on the geography column.
     * Note: ST_MakePoint takes (longitude, latitude).
     * Uses idx_reports_location_gist and idx_reports_active_type_status indexes.
     */
    @Query(value = """
            SELECT r.id AS id,
                   r.reporter_id AS "reporterId",
                   r.title AS title,
                   r.description AS description,
                   r.address AS address,
                   pt.slug AS category,
                   r.status AS status,
                   r.latitude AS latitude,
                   r.longitude AS longitude,
                   ST_Distance(r.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) AS "distanceMeters",
                   r.upvotes AS upvotes
            FROM reports r
            JOIN problem_types pt ON pt.id = r.problem_type_id
            WHERE r.problem_type_id = :problemTypeId
              AND r.visibility = 'public'
              AND r.status IN ('open', 'in_progress')
              AND ST_DWithin(
                    r.location,
                    ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    :radiusMeters
                  )
            ORDER BY "distanceMeters" ASC
            """, nativeQuery = true)
    List<NearbyReportProjection> findNearbyActiveDuplicatesPostGis(
            @Param("problemTypeId") Long problemTypeId,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMeters") double radiusMeters
    );

    /**
     * PostGIS nearby query for public active reports matching a specific problem type.
     */
    @Query(value = """
            SELECT r.id AS id,
                   r.reporter_id AS "reporterId",
                   r.title AS title,
                   r.description AS description,
                   r.address AS address,
                   pt.slug AS category,
                   r.status AS status,
                   r.latitude AS latitude,
                   r.longitude AS longitude,
                   ST_Distance(r.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) AS "distanceMeters",
                   r.upvotes AS upvotes
            FROM reports r
            JOIN problem_types pt ON pt.id = r.problem_type_id
            WHERE r.visibility = 'public'
              AND r.status IN ('open', 'in_progress')
              AND r.problem_type_id = :problemTypeId
              AND ST_DWithin(
                    r.location,
                    ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    :radiusMeters
                  )
            ORDER BY "distanceMeters" ASC
            """, nativeQuery = true)
    List<NearbyReportProjection> findNearbyPublicActivePostGisByType(
            @Param("problemTypeId") Long problemTypeId,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMeters") double radiusMeters
    );

    /**
     * PostGIS nearby query for public active reports across all problem types.
     */
    @Query(value = """
            SELECT r.id AS id,
                   r.reporter_id AS "reporterId",
                   r.title AS title,
                   r.description AS description,
                   r.address AS address,
                   pt.slug AS category,
                   r.status AS status,
                   r.latitude AS latitude,
                   r.longitude AS longitude,
                   ST_Distance(r.location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) AS "distanceMeters",
                   r.upvotes AS upvotes
            FROM reports r
            JOIN problem_types pt ON pt.id = r.problem_type_id
            WHERE r.visibility = 'public'
              AND r.status IN ('open', 'in_progress')
              AND ST_DWithin(
                    r.location,
                    ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                    :radiusMeters
                  )
            ORDER BY "distanceMeters" ASC
            """, nativeQuery = true)
    List<NearbyReportProjection> findNearbyPublicActivePostGisAll(
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMeters") double radiusMeters
    );

    /**
     * Transaction-scoped PostgreSQL advisory lock to prevent concurrent duplicate
     * detection and insert race conditions.
     */
    @Query(value = "SELECT pg_advisory_xact_lock(:key1, :key2)", nativeQuery = true)
    void acquireAdvisoryXactLock(@Param("key1") int key1, @Param("key2") int key2);

    interface NearbyReportProjection {
        Long getId();
        Long getReporterId();
        String getTitle();
        String getDescription();
        String getAddress();
        String getCategory();
        String getStatus();
        double getLatitude();
        double getLongitude();
        double getDistanceMeters();
        int getUpvotes();
    }
}
