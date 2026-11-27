package com.example.backend.repository;

import com.example.backend.model.ReportUpvote;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportUpvoteRepository extends JpaRepository<ReportUpvote, Long> {
    boolean existsByReportIdAndVoterKey(Long reportId, String voterKey);
}
