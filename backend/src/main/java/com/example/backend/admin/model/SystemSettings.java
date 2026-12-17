package com.example.backend.admin.model;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Singleton system settings entity (id = 1).
 * <p>
 * Stores global configuration such as the duplicate-detection radius and SLA hours.
 */
@Entity
@Table(name = "system_settings")
public class SystemSettings {

    @Id
    private Long id = 1L;

    @Column(name = "duplicate_radius_meters", nullable = false)
    private double duplicateRadiusMeters = 100.0;

    @Column(name = "sla_hours_default", nullable = false)
    private int slaHoursDefault = 48;

    @Column(name = "sla_hours_by_category", nullable = false, columnDefinition = "TEXT")
    private String slaHoursByCategory = "{}";

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public double getDuplicateRadiusMeters() { return duplicateRadiusMeters; }
    public void setDuplicateRadiusMeters(double duplicateRadiusMeters) { this.duplicateRadiusMeters = duplicateRadiusMeters; }
    public int getSlaHoursDefault() { return slaHoursDefault; }
    public void setSlaHoursDefault(int slaHoursDefault) { this.slaHoursDefault = slaHoursDefault; }
    public String getSlaHoursByCategory() { return slaHoursByCategory; }
    public void setSlaHoursByCategory(String slaHoursByCategory) { this.slaHoursByCategory = slaHoursByCategory; }
    public Instant getUpdatedAt() { return updatedAt; }
}
