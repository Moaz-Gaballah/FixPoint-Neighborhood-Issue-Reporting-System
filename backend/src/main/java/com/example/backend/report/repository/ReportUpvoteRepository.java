package com.example.backend.report.repository;

import com.example.backend.report.model.ReportUpvote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Set;

/**
 * Repository for ReportUpvote entities.
 */
public interface ReportUpvoteRepository extends JpaRepository<ReportUpvote, Long> {
    boolean existsByReportIdAndVoterKey(Long reportId, String voterKey);

    @Query("SELECT u.report.id FROM ReportUpvote u WHERE u.voterKey = :voterKey AND u.report.id IN :reportIds")
    Set<Long> findUpvotedReportIds(@Param("voterKey") String voterKey, @Param("reportIds") Collection<Long> reportIds);
}
