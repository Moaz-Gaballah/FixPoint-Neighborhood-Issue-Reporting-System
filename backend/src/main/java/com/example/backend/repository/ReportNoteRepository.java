package com.example.backend.repository;

import com.example.backend.model.ReportNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReportNoteRepository extends JpaRepository<ReportNote, Long> {
    List<ReportNote> findByReportIdOrderByCreatedAtDesc(Long reportId);
}
