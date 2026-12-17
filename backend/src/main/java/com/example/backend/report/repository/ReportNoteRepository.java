package com.example.backend.report.repository;

import com.example.backend.report.model.ReportNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Repository for ReportNote entities.
 */
public interface ReportNoteRepository extends JpaRepository<ReportNote, Long> {
    List<ReportNote> findByReportIdOrderByCreatedAtDesc(Long reportId);
}
