package com.example.backend.admin.service;

import com.example.backend.admin.dto.SystemSettingsDto;
import com.example.backend.admin.model.SystemSettings;
import com.example.backend.admin.repository.SystemSettingsRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Service for managing system-wide settings.
 * <p>
 * Settings are stored as a singleton row (id = 1) in the {@code system_settings} table.
 * Provides access to the duplicate-detection radius and SLA hours configuration.
 */
@Service
public class SystemSettingsService {

    private static final long SINGLETON_ID = 1L;
    private static final TypeReference<Map<String, Integer>> MAP_TYPE = new TypeReference<>() {};

    private final SystemSettingsRepository repository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final double defaultRadiusMeters;

    public SystemSettingsService(
            SystemSettingsRepository repository,
            @Value("${fixpoint.reports.duplicate-radius-meters:100}") double defaultRadiusMeters) {
        this.repository = repository;
        this.defaultRadiusMeters = defaultRadiusMeters;
    }

    /**
     * Retrieves the current system settings.
     * <p>
     * If no settings row exists, a default entity is created and returned.
     *
     * @return the {@link SystemSettingsDto}
     */
    public SystemSettingsDto getSettings() {
        SystemSettings settings = repository.findById(SINGLETON_ID).orElseGet(this::createDefaultEntity);
        return toDto(settings);
    }

    /**
     * Retrieves the configured duplicate-detection radius in meters.
     *
     * @return the duplicate radius in meters
     */
    public double getDuplicateRadiusMeters() {
        return repository.findById(SINGLETON_ID)
                .map(SystemSettings::getDuplicateRadiusMeters)
                .orElse(defaultRadiusMeters);
    }

    /**
     * Updates the system settings.
     * <p>
     * SLA hours by category are serialized to JSON before storage.
     *
     * @param dto the settings to update (validated)
     * @return the updated {@link SystemSettingsDto}
     */
    @Transactional
    public SystemSettingsDto updateSettings(SystemSettingsDto dto) {
        SystemSettings settings = repository.findById(SINGLETON_ID).orElseGet(this::createDefaultEntity);
        settings.setDuplicateRadiusMeters(dto.duplicateRadiusMeters());
        settings.setSlaHoursDefault(dto.slaHoursDefault());
        try {
            settings.setSlaHoursByCategory(objectMapper.writeValueAsString(dto.slaHoursByCategory()));
        } catch (Exception ex) {
            settings.setSlaHoursByCategory("{}");
        }
        return toDto(repository.save(settings));
    }

    private SystemSettings createDefaultEntity() {
        SystemSettings s = new SystemSettings();
        s.setId(SINGLETON_ID);
        s.setDuplicateRadiusMeters(defaultRadiusMeters);
        s.setSlaHoursDefault(48);
        s.setSlaHoursByCategory("{\"pothole\":48,\"streetlight\":24,\"garbage\":24,\"water_leak\":12,\"graffiti\":72,\"other\":72}");
        return s;
    }

    private SystemSettingsDto toDto(SystemSettings s) {
        Map<String, Integer> map;
        try {
            map = objectMapper.readValue(s.getSlaHoursByCategory(), MAP_TYPE);
        } catch (Exception ex) {
            map = new LinkedHashMap<>();
        }
        return new SystemSettingsDto(s.getDuplicateRadiusMeters(), s.getSlaHoursDefault(), map);
    }
}
