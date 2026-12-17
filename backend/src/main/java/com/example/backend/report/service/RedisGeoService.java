package com.example.backend.report.service;

import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportStatus;
import com.example.backend.report.repository.ReportRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.geo.Circle;
import org.springframework.data.geo.Distance;
import org.springframework.data.geo.GeoResult;
import org.springframework.data.geo.GeoResults;
import org.springframework.data.geo.Metrics;
import org.springframework.data.geo.Point;
import org.springframework.data.redis.connection.RedisGeoCommands;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.*;

/**
 * Service for Redis-based geospatial indexing of active reports.
 * <p>
 * Provides fast-path nearby report lookups via Redis GEOSEARCH, distributed cell
 * locking for duplicate-submission serialization, and startup index rebuilding
 * from the authoritative database.
 */
@Service
public class RedisGeoService {

    private static final Logger log = LoggerFactory.getLogger(RedisGeoService.class);
    private static final String GEO_KEY_PREFIX = "fixpoint:geo:reports:";
    private static final String LOCK_KEY_PREFIX = "fixpoint:lock:report:";

    private final StringRedisTemplate redisTemplate;
    private final ReportRepository reportRepository;

    public RedisGeoService(StringRedisTemplate redisTemplate, ReportRepository reportRepository) {
        this.redisTemplate = redisTemplate;
        this.reportRepository = reportRepository;
    }

    /**
     * Builds the Redis GEO key for a problem type.
     *
     * @param problemTypeSlug the problem type slug
     * @return the Redis key
     */
    public String geoKey(String problemTypeSlug) {
        return GEO_KEY_PREFIX + problemTypeSlug;
    }

    /**
     * Rebuilds Redis GEO sets from authoritative database state on startup.
     * <p>
     * Fails gracefully if Redis is unavailable; callers fall back to database queries.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void rebuildOnStartup() {
        try {
            List<Report> active = reportRepository.findByStatusIn(List.of(ReportStatus.open, ReportStatus.in_progress)).stream()
                    .filter(r -> "public".equals(r.getVisibility()))
                    .toList();
            Set<String> existingKeys = redisTemplate.keys(GEO_KEY_PREFIX + "*");
            if (existingKeys != null && !existingKeys.isEmpty()) {
                redisTemplate.delete(existingKeys);
            }
            for (Report report : active) {
                addActiveReport(
                        report.getProblemType().getSlug(),
                        report.getId(),
                        report.getLatitude(),
                        report.getLongitude()
                );
            }
            log.info("Rebuilt Redis GEO index with {} active reports.", active.size());
        } catch (Exception ex) {
            log.warn("Could not rebuild Redis GEO index on startup (falling back to DB): {}", ex.getMessage());
        }
    }

    /**
     * Adds a report to the GEO index for its problem type.
     * <p>
     * Failures are logged but not propagated, so the caller can continue without Redis.
     *
     * @param problemTypeSlug the problem type slug
     * @param reportId        the report ID
     * @param latitude        the report latitude
     * @param longitude       the report longitude
     */
    public void addActiveReport(String problemTypeSlug, Long reportId, double latitude, double longitude) {
        try {
            redisTemplate.opsForGeo().add(
                    geoKey(problemTypeSlug),
                    new Point(longitude, latitude),
                    String.valueOf(reportId)
            );
        } catch (Exception ex) {
            log.warn("Redis GEOADD failed for report {}: {}", reportId, ex.getMessage());
        }
    }

    /**
     * Removes a report from the GEO index for its problem type.
     *
     * @param problemTypeSlug the problem type slug
     * @param reportId        the report ID
     */
    public void removeReport(String problemTypeSlug, Long reportId) {
        try {
            redisTemplate.opsForZSet().remove(geoKey(problemTypeSlug), String.valueOf(reportId));
        } catch (Exception ex) {
            log.warn("Redis ZREM failed for report {}: {}", reportId, ex.getMessage());
        }
    }

    /**
     * Performs a fast-path GEOSEARCH for nearby reports within a radius.
     * <p>
     * Returns {@link Optional#empty()} when Redis is unavailable so callers fall back
     * to PostGIS or database queries.
     *
     * @param problemTypeSlug the problem type slug
     * @param latitude        the centre latitude
     * @param longitude       the centre longitude
     * @param radiusMeters    the search radius in meters
     * @return an optional list of {@link GeoMatch} results
     */
    public Optional<List<GeoMatch>> findNearby(
            String problemTypeSlug,
            double latitude,
            double longitude,
            double radiusMeters) {
        try {
            GeoResults<RedisGeoCommands.GeoLocation<String>> results = redisTemplate.opsForGeo().radius(
                    geoKey(problemTypeSlug),
                    new Circle(new Point(longitude, latitude), new Distance(radiusMeters / 1000.0, Metrics.KILOMETERS)),
                    RedisGeoCommands.GeoRadiusCommandArgs.newGeoRadiusArgs().includeDistance().sortAscending()
            );
            if (results == null) {
                return Optional.of(List.of());
            }
            List<GeoMatch> matches = new ArrayList<>();
            for (GeoResult<RedisGeoCommands.GeoLocation<String>> result : results) {
                String member = result.getContent().getName();
                double meters = result.getDistance().in(Metrics.KILOMETERS).getValue() * 1000.0;
                try {
                    matches.add(new GeoMatch(Long.parseLong(member), meters));
                } catch (NumberFormatException ignored) {
                }
            }
            return Optional.of(matches);
        } catch (Exception ex) {
            log.warn("Redis GEOSEARCH failed, falling back to PostGIS/DB: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Acquires a short-lived distributed lock on a (problem type, grid cell) to serialize
     * concurrent duplicate submissions.
     *
     * @param problemTypeSlug the problem type slug
     * @param lat             the latitude
     * @param lng             the longitude
     * @param ttl             the lock time-to-live
     * @return a lock handle (key|token), or null if the lock could not be acquired
     */
    public String tryAcquireCellLock(String problemTypeSlug, double lat, double lng, Duration ttl) {
        String cellKey = LOCK_KEY_PREFIX + problemTypeSlug + ":" + Math.round(lat * 1000) + ":" + Math.round(lng * 1000);
        String token = UUID.randomUUID().toString();
        try {
            Boolean acquired = redisTemplate.opsForValue().setIfAbsent(cellKey, token, ttl);
            return Boolean.TRUE.equals(acquired) ? cellKey + "|" + token : null;
        } catch (Exception ex) {
            log.warn("Redis lock unavailable: {}", ex.getMessage());
            return null;
        }
    }

    /**
     * Releases a previously acquired cell lock, only if the token still matches.
     *
     * @param lockHandle the lock handle returned by {@link #tryAcquireCellLock}
     */
    public void releaseCellLock(String lockHandle) {
        if (lockHandle == null) {
            return;
        }
        int sep = lockHandle.indexOf('|');
        if (sep <= 0) {
            return;
        }
        String key = lockHandle.substring(0, sep);
        String token = lockHandle.substring(sep + 1);
        try {
            String current = redisTemplate.opsForValue().get(key);
            if (token.equals(current)) {
                redisTemplate.delete(key);
            }
        } catch (Exception ex) {
            log.warn("Redis lock release failed: {}", ex.getMessage());
        }
    }

    /**
     * A geospatial match result containing a report ID and distance.
     *
     * @param reportId      the matched report ID
     * @param distanceMeters the distance from the query point in meters
     */
    public record GeoMatch(Long reportId, double distanceMeters) {}
}
