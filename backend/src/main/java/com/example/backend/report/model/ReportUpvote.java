package com.example.backend.report.model;

import com.example.backend.user.model.User;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Upvote record linking a user (or IP-based voter key) to a report.
 */
@Entity
@Table(
        name = "report_upvotes",
        uniqueConstraints = @UniqueConstraint(columnNames = {"report_id", "voter_key"})
)
public class ReportUpvote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "report_id", nullable = false)
    private Report report;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "voter_key", nullable = false, length = 128)
    private String voterKey;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Report getReport() { return report; }
    public void setReport(Report report) { this.report = report; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getVoterKey() { return voterKey; }
    public void setVoterKey(String voterKey) { this.voterKey = voterKey; }
    public Instant getCreatedAt() { return createdAt; }
}
