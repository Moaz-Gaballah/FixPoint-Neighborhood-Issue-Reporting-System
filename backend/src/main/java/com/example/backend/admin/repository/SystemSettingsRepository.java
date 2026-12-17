package com.example.backend.admin.repository;

import com.example.backend.admin.model.SystemSettings;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repository for SystemSettings entities.
 */
public interface SystemSettingsRepository extends JpaRepository<SystemSettings, Long> {
}
