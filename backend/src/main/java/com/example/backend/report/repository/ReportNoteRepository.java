package com.example.backend.report.repository;

import com.example.backend.report.model.ReportNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/**
 * Repository for ReportNote entities.
 */
public interface ReportNoteRepository extends JpaRepository<ReportNote, Long> {
    @Query("SELECT n FROM ReportNote n LEFT JOIN FETCH n.author WHERE n.report.id = :reportId ORDER BY n.createdAt DESC")
    List<ReportNote> findByReportIdOrderByCreatedAtDesc(@Param("reportId") Long reportId);
}
