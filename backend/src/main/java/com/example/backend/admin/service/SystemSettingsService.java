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
     * Get settings.
     * @return the get settings result
     */
    public SystemSettingsDto getSettings() {
        SystemSettings settings = repository.findById(SINGLETON_ID).orElseGet(this::createDefaultEntity);
        return toDto(settings);
    }

    /**
     * Get duplicate radius meters.
     * @return the get duplicate radius meters result
     */
    public double getDuplicateRadiusMeters() {
        return repository.findById(SINGLETON_ID)
                .map(SystemSettings::getDuplicateRadiusMeters)
                .orElse(defaultRadiusMeters);
    }

    /**
     * Update settings.
     * @param dto the dto
     * @return the update settings result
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
