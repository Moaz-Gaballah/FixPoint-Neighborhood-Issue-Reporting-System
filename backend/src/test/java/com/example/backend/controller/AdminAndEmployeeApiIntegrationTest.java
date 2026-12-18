package com.example.backend.controller;

import com.example.backend.problemtype.model.ProblemType;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.contact.repository.ContactSubmissionRepository;
import com.example.backend.problemtype.repository.ProblemTypeRepository;
import com.example.backend.report.repository.ReportNoteRepository;
import com.example.backend.report.repository.ReportPhotoRepository;
import com.example.backend.report.repository.ReportRepository;
import com.example.backend.report.repository.ReportUpvoteRepository;
import com.example.backend.admin.repository.SystemSettingsRepository;
import com.example.backend.user.repository.UserRepository;
import com.example.backend.common.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:admin-employee-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "spring.data.redis.host=127.0.0.1",
        "spring.data.redis.port=6399",
        "spring.data.redis.repositories.enabled=false",
        "spring.security.oauth2.client.registration.google.client-id=test-client-id",
        "spring.security.oauth2.client.registration.google.client-secret=test-client-secret",
        "spring.security.oauth2.client.registration.google.scope=email,profile",
        "fixpoint.jwt.secret=test-only-secret-value-must-be-32-chars-long",
        "fixpoint.jwt.ttl-minutes=15",
        "fixpoint.cors.allowed-origins=http://localhost:4200",
        "fixpoint.admin.email=",
        "fixpoint.admin.password=",
        "management.health.mail.enabled=false",
        "spring.session.store-type=none"
})
@AutoConfigureMockMvc
class AdminAndEmployeeApiIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ProblemTypeRepository problemTypeRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private ReportNoteRepository reportNoteRepository;
    @Autowired private ReportUpvoteRepository upvoteRepository;
    @Autowired private SystemSettingsRepository settingsRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    @MockitoBean
    private JavaMailSender mailSender;

    private String residentToken;
    private String employeeToken;
    private String adminToken;
    private User employeeUser;

    @BeforeEach
    void setUp() {
        reportNoteRepository.deleteAll();
        upvoteRepository.deleteAll();
        reportRepository.deleteAll();
        problemTypeRepository.deleteAll();
        settingsRepository.deleteAll();
        userRepository.deleteAll();

        problemTypeRepository.save(new ProblemType("pothole", "Pothole", "Road hole", "alert-triangle", true));

        User resident = new User("Resident User", "res@test.example", passwordEncoder.encode("Pass1234"), Role.RESIDENT);
        resident.setIsActive(true);
        resident.setEmailVerified(true);
        resident.setGovernorate("Cairo");
        resident = userRepository.save(resident);
        residentToken = jwtService.createToken(resident);

        employeeUser = new User("Employee User", "emp@test.example", passwordEncoder.encode("Pass1234"), Role.EMPLOYEE);
        employeeUser.setIsActive(true);
        employeeUser.setEmailVerified(true);
        employeeUser = userRepository.save(employeeUser);
        employeeToken = jwtService.createToken(employeeUser);

        User admin = new User("Admin User", "adm@test.example", passwordEncoder.encode("Pass1234"), Role.ADMIN);
        admin.setIsActive(true);
        admin.setEmailVerified(true);
        admin = userRepository.save(admin);
        adminToken = jwtService.createToken(admin);
    }

    @Test
    void employeeQueue_assignStatusAndNotes_andResidentForbidden() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/reports")
                        .header("Authorization", "Bearer " + residentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "pothole",
                                  "title": "Broken curb on Nile St",
                                  "description": "Deep crack near crosswalk",
                                  "address": "Nile St",
                                  "latitude": 30.0444,
                                  "longitude": 31.2357,
                                  "visibility": "public"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String reportId = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(created.getResponse().getContentAsString()).get("id").asText();

        // Resident cannot upvote own report
        mockMvc.perform(post("/api/reports/" + reportId + "/upvote")
                        .header("Authorization", "Bearer " + residentToken))
                .andExpect(status().isForbidden());

        // Resident cannot access employee queue
        mockMvc.perform(get("/api/employee/reports")
                        .header("Authorization", "Bearer " + residentToken))
                .andExpect(status().isForbidden());

        // Employee lists queue filtered by governorate
        mockMvc.perform(get("/api/employee/reports?governorate=Cairo&sort=priority")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Total-Count", "1"))
                .andExpect(jsonPath("$[0].id").value(reportId));

        // Employee claims report
        mockMvc.perform(patch("/api/employee/reports/" + reportId + "/assign")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignedToId").value(employeeUser.getId()))
                .andExpect(jsonPath("$.assignedToName").value("Employee User"))
                .andExpect(jsonPath("$.status").value("in_progress"));

        // Employee resolves report with a staff note
        mockMvc.perform(patch("/api/employee/reports/" + reportId + "/status")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "status": "resolved",
                                  "note": "Asphalt patched and inspected."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("resolved"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty())
                .andExpect(jsonPath("$.notes[0].note").value("Asphalt patched and inspected."))
                .andExpect(jsonPath("$.notes[0].authorName").value("Employee User"));

        // Regression test: listing queue must not fail with LazyInitializationException
        // when reports have lazy assignedTo and note author proxies (open-in-view=false).
        mockMvc.perform(get("/api/employee/reports?page=0&size=50")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assignedToName").value("Employee User"))
                .andExpect(jsonPath("$[0].notes[0].authorName").value("Employee User"));

        // Reopen report as in_progress so it appears in topOpenReports of analytics
        mockMvc.perform(patch("/api/employee/reports/" + reportId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"in_progress\", \"note\": \"Follow-up inspection.\"}"))
                .andExpect(status().isOk());

        // Regression test: analytics must serialize assignedToName without LazyInitializationException
        mockMvc.perform(get("/api/admin/analytics")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalReports").value(1))
                .andExpect(jsonPath("$.topUpvotedOpen[0].assignedToName").value("Employee User"));

        // Public reports endpoint stays 200 even if client sends an invalid bearer token
        mockMvc.perform(get("/api/reports?mine=false&page=0&size=100")
                        .header("Authorization", "Bearer invalid-expired-token"))
                .andExpect(status().isOk());
    }

    @Test
    void adminUsersSettingsAndAnalytics_workEndToEnd() throws Exception {
        // List users
        mockMvc.perform(get("/api/admin/users?role=RESIDENT")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value("res@test.example"));

        // Create staff via /api/admin/users
        MvcResult staffRes = mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Field Inspector",
                                  "email": "inspector@test.example",
                                  "password": "Password123!",
                                  "role": "EMPLOYEE"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("EMPLOYEE"))
                .andReturn();

        long staffId = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(staffRes.getResponse().getContentAsString()).get("id").asLong();

        // Deactivate user
        mockMvc.perform(patch("/api/admin/users/" + staffId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\": false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isActive").value(false));

        // Update system settings
        mockMvc.perform(put("/api/admin/settings")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "duplicateRadiusMeters": 150,
                                  "slaHoursDefault": 36,
                                  "slaHoursByCategory": {"pothole": 24}
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicateRadiusMeters").value(150.0))
                .andExpect(jsonPath("$.slaHoursDefault").value(36));

        // Analytics summary
        mockMvc.perform(get("/api/admin/analytics")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalReports").value(0))
                .andExpect(jsonPath("$.countsByStatus.received").value(0));
    }

    @Test
    void authLogin_rateLimitReturns429WithRetryAfterHeader() throws Exception {
        for (int i = 0; i < 15; i++) {
            mockMvc.perform(post("/auth/login")
                    .header("X-Forwarded-For", "203.0.113.55")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"email\":\"nobody@test.example\",\"password\":\"WrongPass123\"}"));
        }

        mockMvc.perform(post("/auth/login")
                        .header("X-Forwarded-For", "203.0.113.55")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@test.example\",\"password\":\"WrongPass123\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}
