package com.example.backend.report.repository;

import com.example.backend.report.model.ReportPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * Repository for ReportPhoto entities.
 */
public interface ReportPhotoRepository extends JpaRepository<ReportPhoto, Long> {
    List<ReportPhoto> findByReportIdOrderByIdAsc(Long reportId);
    Optional<ReportPhoto> findFirstByReportIdOrderByIdAsc(Long reportId);

    @Query("SELECT p FROM ReportPhoto p JOIN FETCH p.report r LEFT JOIN FETCH r.reporter WHERE p.storageKey = :storageKey")
    Optional<ReportPhoto> findByStorageKey(@Param("storageKey") String storageKey);
}
