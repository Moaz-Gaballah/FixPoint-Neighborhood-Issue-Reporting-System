package com.example.backend.controller;

import com.example.backend.problemtype.model.ProblemType;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.contact.repository.ContactSubmissionRepository;
import com.example.backend.problemtype.repository.ProblemTypeRepository;
import com.example.backend.report.repository.ReportRepository;
import com.example.backend.report.repository.ReportUpvoteRepository;
import com.example.backend.user.repository.UserRepository;
import com.example.backend.common.security.JwtService;
import com.example.backend.report.service.RedisGeoService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
                "spring.datasource.url=jdbc:h2:mem:reports-integration;DB_CLOSE_DELAY=-1",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.datasource.username=sa",
                "spring.jpa.hibernate.ddl-auto=create-drop",
                "spring.flyway.enabled=false",
                "spring.security.oauth2.client.registration.google.client-id=test-client-id",
                "spring.security.oauth2.client.registration.google.client-secret=test-client-secret",
                "spring.security.oauth2.client.registration.google.scope=email,profile",
                "fixpoint.jwt.secret=test-only-secret-value-must-be-32-chars-long",
                "fixpoint.jwt.ttl-minutes=15",
                "fixpoint.cors.allowed-origins=http://localhost:4200",
                "fixpoint.admin.email=admin@test.example",
                "fixpoint.admin.password=",
                "fixpoint.reports.duplicate-radius-meters=100",
                "fixpoint.reports.upload-dir=target/test-uploads",
                "management.health.mail.enabled=false",
                "spring.session.store-type=none"
})
@AutoConfigureMockMvc
class ReportsApiIntegrationTest {

        private static Process redisProcess;
        private static int redisPort;

        @Autowired
        private MockMvc mockMvc;
        @Autowired
        private ProblemTypeRepository problemTypeRepository;
        @Autowired
        private ReportRepository reportRepository;
        @Autowired
        private ReportUpvoteRepository upvoteRepository;
        @Autowired
        private ContactSubmissionRepository contactRepository;
        @Autowired
        private UserRepository userRepository;
        @Autowired
        private PasswordEncoder passwordEncoder;
        @Autowired
        private JwtService jwtService;
        @Autowired
        private StringRedisTemplate redisTemplate;
        @Autowired
        private RedisGeoService redisGeoService;

        @MockitoBean
        private JavaMailSender mailSender;

        private String residentToken;
        private String otherResidentToken;
        private String employeeToken;
        private String adminToken;

        @DynamicPropertySource
        static void configureRedis(DynamicPropertyRegistry registry) {
                startRedis();
                registry.add("spring.data.redis.host", () -> "127.0.0.1");
                registry.add("spring.data.redis.port", () -> redisPort);
                registry.add("spring.data.redis.repositories.enabled", () -> false);
        }

        @AfterAll
        static void stopRedis() throws InterruptedException {
                if (redisProcess != null) {
                        redisProcess.destroy();
                        if (!redisProcess.waitFor(5, TimeUnit.SECONDS)) {
                                redisProcess.destroyForcibly();
                        }
                }
        }

        @BeforeEach
        void setUp() {
                contactRepository.deleteAll();
                upvoteRepository.deleteAll();
                reportRepository.deleteAll();
                problemTypeRepository.deleteAll();
                userRepository.deleteAll();
                try (var conn = redisTemplate.getConnectionFactory().getConnection()) {
                        conn.serverCommands().flushDb();
                }
                clearInvocations(mailSender);

                problemTypeRepository.save(new ProblemType("pothole", "Pothole", "Road hole", "alert-triangle", true));
                problemTypeRepository.save(
                                new ProblemType("streetlight", "Broken Streetlight", "Dark lamp", "lightbulb", true));
                problemTypeRepository.save(new ProblemType("inactive_type", "Inactive Type", "Disabled", "ban", false));

                User resident = new User("Resident One", "resident1@test.example", passwordEncoder.encode("Pass1234"),
                                Role.RESIDENT);
                resident.setIsActive(true);
                resident.setEmailVerified(true);
                resident = userRepository.save(resident);
                residentToken = jwtService.createToken(resident);

                User other = new User("Resident Two", "resident2@test.example", passwordEncoder.encode("Pass1234"),
                                Role.RESIDENT);
                other.setIsActive(true);
                other.setEmailVerified(true);
                other = userRepository.save(other);
                otherResidentToken = jwtService.createToken(other);

                User employee = new User("City Employee", "employee@test.example", passwordEncoder.encode("Pass1234"),
                                Role.EMPLOYEE);
                employee.setIsActive(true);
                employee.setEmailVerified(true);
                employee = userRepository.save(employee);
                employeeToken = jwtService.createToken(employee);

                User admin = new User("Admin User", "admin@test.example", passwordEncoder.encode("Pass1234"),
                                Role.ADMIN);
                admin.setIsActive(true);
                admin.setEmailVerified(true);
                admin = userRepository.save(admin);
                adminToken = jwtService.createToken(admin);

                User employee = new User("City Employee", "employee@test.example", passwordEncoder.encode("Pass1234"), Role.EMPLOYEE);
                employee.setIsActive(true);
                employee.setEmailVerified(true);
                employee = userRepository.save(employee);
                employeeToken = jwtService.createToken(employee);
        }

        @Test
        void duplicateDetection_blocksAt99m_allowsAt101m_andDifferentTypeAtSameSpot() throws Exception {
                // Base point: Cairo (30.044400, 31.235700)
                // ~99 m north: +0.000890 deg latitude (98.96 m)
                // ~101 m north: +0.000910 deg latitude (101.19 m)
                String basePayload = """
                                {
                                  "category": "pothole",
                                  "title": "Deep pothole",
                                  "description": "Large pothole near intersection",
                                  "address": "Tahrir St",
                                  "latitude": 30.044400,
                                  "longitude": 31.235700,
                                  "visibility": "public"
                                }
                                """;
                MvcResult created = mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(basePayload))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.status").value("received"))
                                .andReturn();

                // 99 m away, SAME type -> 409 Conflict
                String at99m = """
                                {
                                  "category": "pothole",
                                  "title": "Another pothole",
                                  "description": "Same pothole 99m away",
                                  "address": "Tahrir St",
                                  "latitude": 30.045290,
                                  "longitude": 31.235700,
                                  "visibility": "public"
                                }
                                """;
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.0.2")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(at99m))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.existingReportId").exists())
                                .andExpect(jsonPath("$.distanceMeters").isNumber());

                // 101 m SOUTH of base (30.043490), ~200m from at99m (30.045290), SAME type ->
                // 201 Created
                String at101m = """
                                {
                                  "category": "pothole",
                                  "title": "Farther pothole",
                                  "description": "Outside 100m radius",
                                  "address": "Tahrir St",
                                  "latitude": 30.043490,
                                  "longitude": 31.235700,
                                  "visibility": "public"
                                }
                                """;
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.0.3")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(at101m))
                                .andExpect(status().isCreated());

                // 0 m away, DIFFERENT type -> 201 Created
                String differentType = """
                                {
                                  "category": "streetlight",
                                  "title": "Dark streetlight",
                                  "description": "Lamp out at same spot",
                                  "address": "Tahrir St",
                                  "latitude": 30.044400,
                                  "longitude": 31.235700,
                                  "visibility": "public"
                                }
                                """;
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.0.4")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(differentType))
                                .andExpect(status().isCreated());

                // Extract ID of first report and mark it resolved by admin -> no longer blocks
                // 99m
                String body = created.getResponse().getContentAsString();
                String firstId = body.replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");

                mockMvc.perform(patch("/api/admin/reports/" + firstId + "/status")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"status\":\"resolved\"}"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("resolved"));

                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.0.5")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(at99m))
                                .andExpect(status().isCreated());
        }

        @Test
        void employeeCanUpdateReportStatusThroughStaffEndpoint() throws Exception {
                String payload = """
                                {
                                  "category": "pothole",
                                  "title": "Pothole near school",
                                  "description": "A deep pothole in the road",
                                  "address": "Tahrir St",
                                  "latitude": 30.044400,
                                  "longitude": 31.235700,
                                  "visibility": "public"
                                }
                                """;
                var created = mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.0.40")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payload))
                                .andExpect(status().isCreated())
                                .andReturn();
                String reportId = created.getResponse().getContentAsString()
                                .replaceAll(".*\\\"id\\\":\\\"([^\\\"]+)\\\".*", "$1");

                mockMvc.perform(patch("/api/employee/reports/" + reportId + "/status")
                                .header("Authorization", "Bearer " + employeeToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"status\":\"in_progress\"}"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("in_progress"));
        }

        @Test
        void redisDownFallback_stillDetectsDuplicatesViaDb() throws Exception {
                // Submit first report
                String payload = """
                                {
                                  "category": "pothole",
                                  "title": "Pothole A",
                                  "description": "Pothole at exact point",
                                  "address": "Nile St",
                                  "latitude": 30.050000,
                                  "longitude": 31.240000
                                }
                                """;
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.1.1")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payload))
                                .andExpect(status().isCreated());

                // Wipe Redis GEO completely to simulate stale/empty/down Redis
                try (var conn = redisTemplate.getConnectionFactory().getConnection()) {
                        conn.serverCommands().flushDb();
                }

                // Authoritative DB check still catches duplicate and returns 409
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.1.2")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payload))
                                .andExpect(status().isConflict());
        }

        @Test
        void concurrentSubmissions_onlyOneSucceedsWithoutForce() throws Exception {
                String payload = """
                                {
                                  "category": "pothole",
                                  "title": "Concurrent pothole",
                                  "description": "Simultaneous submission test",
                                  "address": "Zamalek",
                                  "latitude": 30.060000,
                                  "longitude": 31.220000
                                }
                                """;
                ExecutorService pool = Executors.newFixedThreadPool(4);
                List<Callable<Integer>> tasks = new ArrayList<>();
                for (int i = 0; i < 4; i++) {
                        final String ip = "10.0.2." + (i + 1);
                        tasks.add(() -> mockMvc.perform(post("/api/reports")
                                        .header("X-Forwarded-For", ip)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(payload))
                                        .andReturn().getResponse().getStatus());
                }
                List<Future<Integer>> results = pool.invokeAll(tasks);
                pool.shutdown();

                long createdCount = 0;
                long conflictCount = 0;
                for (Future<Integer> f : results) {
                        int code = f.get();
                        if (code == 201)
                                createdCount++;
                        else if (code == 409)
                                conflictCount++;
                }
                assertEquals(1, createdCount, "Exactly one concurrent submission should succeed");
                assertEquals(3, conflictCount, "Remaining concurrent submissions should return 409");
        }

        @Test
        void rateLimit_returns429WhenExceededOnContactAndReports() throws Exception {
                String contactJson = """
                                {
                                  "name": "Alice",
                                  "email": "alice@example.com",
                                  "subject": "Question",
                                  "message": "Hello Fixpoint"
                                }
                                """;
                for (int i = 0; i < 5; i++) {
                        mockMvc.perform(post("/api/contact")
                                        .header("X-Forwarded-For", "203.0.113.9")
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(contactJson))
                                        .andExpect(status().isCreated());
                }
                mockMvc.perform(post("/api/contact")
                                .header("X-Forwarded-For", "203.0.113.9")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(contactJson))
                                .andExpect(status().isTooManyRequests());
        }

        @Test
        void securityAndValidation_rejectsInvalidCoordsUnknownFieldsSqliOversizedAndUnauthorized() throws Exception {
                // Invalid coordinates
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.3.1")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "description": "Invalid lat",
                                                  "latitude": 95.0,
                                                  "longitude": 31.2
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                // Unknown field rejected
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.3.2")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "description": "Unknown field test",
                                                  "latitude": 30.0,
                                                  "longitude": 31.2,
                                                  "isAdmin": true
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                // Oversized description (> 500 chars)
                String hugeDesc = "a".repeat(501);
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.3.3")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"category\":\"pothole\",\"description\":\"" + hugeDesc
                                                + "\",\"latitude\":30.0,\"longitude\":31.2}"))
                                .andExpect(status().isBadRequest());

                // SQL-injection-style category -> safely rejected as unknown problem type (no
                // SQL error / 500)
                mockMvc.perform(post("/api/reports")
                                .header("X-Forwarded-For", "10.0.3.4")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole' OR '1'='1",
                                                  "description": "SQLi attempt",
                                                  "latitude": 30.0,
                                                  "longitude": 31.2
                                                }
                                                """))
                                .andExpect(status().isBadRequest());

                // Unauthorized (401) & Forbidden (403) on admin endpoints
                mockMvc.perform(get("/api/admin/contact"))
                                .andExpect(status().isUnauthorized());

                mockMvc.perform(get("/api/admin/contact")
                                .header("Authorization", "Bearer " + residentToken))
                                .andExpect(status().isForbidden());

                // IDOR check on private report
                MvcResult priv = mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.3.5")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Private report",
                                                  "description": "Hidden from other users",
                                                  "latitude": 30.070000,
                                                  "longitude": 31.250000,
                                                  "visibility": "private"
                                                }
                                                """))
                                .andExpect(status().isCreated())
                                .andReturn();
                String privId = priv.getResponse().getContentAsString().replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");

                mockMvc.perform(get("/api/reports/" + privId)
                                .header("Authorization", "Bearer " + otherResidentToken))
                                .andExpect(status().isForbidden());

                mockMvc.perform(get("/api/reports/" + privId)
                                .header("Authorization", "Bearer " + residentToken))
                                .andExpect(status().isOk());
        }

        @Test
        void multipartReportUpload_validatesMagicBytesAndServesPhoto() throws Exception {
                BufferedImage img = new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB);
                ByteArrayOutputStream pngOut = new ByteArrayOutputStream();
                ImageIO.write(img, "png", pngOut);

                MockMultipartFile validPhoto = new MockMultipartFile(
                                "photos", "street.png", "image/png", pngOut.toByteArray());

                MvcResult res = mockMvc.perform(multipart("/api/reports")
                                .file(validPhoto)
                                .param("category", "pothole")
                                .param("title", "Photo report")
                                .param("description", "With uploaded photo")
                                .param("latitude", "30.080000")
                                .param("longitude", "31.260000")
                                .header("X-Forwarded-For", "10.0.4.1"))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.imageUrl").isNotEmpty())
                                .andReturn();

                String imageUrl = res.getResponse().getContentAsString().replaceAll(".*\"imageUrl\":\"([^\"]+)\".*",
                                "$1");
                mockMvc.perform(get(imageUrl))
                                .andExpect(status().isOk())
                                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

                // Bad file upload rejected
                MockMultipartFile badFile = new MockMultipartFile(
                                "photos", "script.png", "image/png",
                                "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8));
                mockMvc.perform(multipart("/api/reports")
                                .file(badFile)
                                .param("category", "pothole")
                                .param("description", "Bad upload")
                                .param("latitude", "30.090000")
                                .param("longitude", "31.270000")
                                .header("X-Forwarded-For", "10.0.4.2"))
                                .andExpect(status().isBadRequest());
        }

        @Test
        void contactHoneypotAndAdminWorkflow() throws Exception {
                // Honeypot filled -> returns 201 silently without saving or emailing
                mockMvc.perform(post("/api/contact")
                                .header("X-Forwarded-For", "10.0.5.1")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "name": "Bot",
                                                  "email": "bot@spam.example",
                                                  "subject": "Buy now",
                                                  "message": "Spam",
                                                  "website": "https://spam.example"
                                                }
                                                """))
                                .andExpect(status().isCreated());
                assertEquals(0, contactRepository.count());
                verify(mailSender, never()).send(any(SimpleMailMessage.class));

                // Real contact submission -> saved, emails admin, listed & marked handled
                mockMvc.perform(post("/api/contact")
                                .header("X-Forwarded-For", "10.0.5.2")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "name": "<b>Sara</b>",
                                                  "email": "sara@example.com",
                                                  "subject": "Streetlight help",
                                                  "message": "Need assistance"
                                                }
                                                """))
                                .andExpect(status().isCreated());
                assertEquals(1, contactRepository.count());
                verify(mailSender, times(1)).send(any(SimpleMailMessage.class));

                Long subId = contactRepository.findAll().get(0).getId();
                mockMvc.perform(get("/api/admin/contact")
                                .header("Authorization", "Bearer " + adminToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content[0].name").value("&lt;b&gt;Sara&lt;/b&gt;"));

                mockMvc.perform(patch("/api/admin/contact/" + subId + "/handled")
                                .header("Authorization", "Bearer " + adminToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.handled").value(true));
        }

        @Test
        void problemTypes_publicListsActiveOnly_adminCrudWorks() throws Exception {
                mockMvc.perform(get("/api/problem-types"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(2));

                mockMvc.perform(post("/api/admin/problem-types")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "slug": "open_manhole",
                                                  "name": "Open Manhole",
                                                  "description": "Uncovered manhole",
                                                  "icon": "circle-alert",
                                                  "isActive": true
                                                }
                                                """))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.slug").value("open_manhole"));

                mockMvc.perform(get("/api/problem-types"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(3));
        }

        @Test
        void reportOwnership_residentOnlySeesOwnReports_differentAccountDoesNotSeeIt_adminSeesAll() throws Exception {
                // Resident 1 creates a report
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Resident 1 Pothole",
                                                  "description": "Near home",
                                                  "address": "Street 1",
                                                  "latitude": 30.0444,
                                                  "longitude": 31.2357,
                                                  "visibility": "public"
                                                }
                                                """))
                                .andExpect(status().isCreated());

                // Resident 2 lists reports -> must see 0 reports (cannot see Resident 1's
                // report)
                mockMvc.perform(get("/api/reports")
                                .header("Authorization", "Bearer " + otherResidentToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(0));

                // Resident 1 lists reports -> sees their 1 report
                mockMvc.perform(get("/api/reports")
                                .header("Authorization", "Bearer " + residentToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1))
                                .andExpect(jsonPath("$[0].title").value("Resident 1 Pothole"));

                // Admin lists reports -> sees all reports
                mockMvc.perform(get("/api/reports")
                                .header("Authorization", "Bearer " + adminToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1));
        }

        @Test
        void upvotedReports_appearInTrackMyReports_withUpvotedFlagAndCount() throws Exception {
                // Resident 1 creates a public report
                MvcResult createResult = mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Deep pothole near Tahrir",
                                                  "description": "Large pothole blocking lane",
                                                  "address": "Tahrir Square Intersection",
                                                  "latitude": 30.0444,
                                                  "longitude": 31.2357,
                                                  "visibility": "public"
                                                }
                                                """))
                                .andExpect(status().isCreated())
                                .andReturn();

                String createdJson = createResult.getResponse().getContentAsString();
                String reportId = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                                .readTree(createdJson).get("id").asText();

                // Resident 2 upvotes the report
                mockMvc.perform(post("/api/reports/" + reportId + "/upvote")
                                .header("Authorization", "Bearer " + otherResidentToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.upvotes").value(2))
                                .andExpect(jsonPath("$.upvoted").value(true));

                // Resident 2 lists their reports -> sees the upvoted report flagged as upvoted
                // with count 2 and description
                mockMvc.perform(get("/api/reports")
                                .header("Authorization", "Bearer " + otherResidentToken))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1))
                                .andExpect(jsonPath("$[0].id").value(reportId))
                                .andExpect(jsonPath("$[0].upvoted").value(true))
                                .andExpect(jsonPath("$[0].upvotes").value(2))
                                .andExpect(jsonPath("$[0].description").value("Large pothole blocking lane"))
                                .andExpect(jsonPath("$[0].address").value("Tahrir Square Intersection"));
        }

        @Test
        void duplicateDetection_checksAllUsersPublicReports_andIgnoresPrivateReports() throws Exception {
                // Resident 1 submits a PRIVATE report at (30.050000, 31.240000)
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.6.1")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Private pothole report",
                                                  "description": "Only for staff",
                                                  "address": "Private Lane",
                                                  "latitude": 30.050000,
                                                  "longitude": 31.240000,
                                                  "visibility": "private"
                                                }
                                                """))
                                .andExpect(status().isCreated());

                // Nearby public endpoint must NOT return the private report
                mockMvc.perform(get("/api/reports/nearby")
                                .param("category", "pothole")
                                .param("latitude", "30.050000")
                                .param("longitude", "31.240000")
                                .param("radius", "100"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(0));

                // Resident 2 submits a PUBLIC report at the same spot -> allowed (not blocked
                // by Resident 1's private report)
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + otherResidentToken)
                                .header("X-Forwarded-For", "10.0.6.2")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Public pothole by Resident 2",
                                                  "description": "Visible to everyone",
                                                  "address": "Public Square",
                                                  "latitude": 30.050000,
                                                  "longitude": 31.240000,
                                                  "visibility": "public"
                                                }
                                                """))
                                .andExpect(status().isCreated());

                // Resident 1 queries nearby -> sees Resident 2's public report
                mockMvc.perform(get("/api/reports/nearby")
                                .header("Authorization", "Bearer " + residentToken)
                                .param("category", "pothole")
                                .param("latitude", "30.050000")
                                .param("longitude", "31.240000")
                                .param("radius", "100"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1))
                                .andExpect(jsonPath("$[0].title").value("Public pothole by Resident 2"));

                // Resident 1 tries to submit a public report at the same spot -> blocked with
                // 409 due to Resident 2's public report
                mockMvc.perform(post("/api/reports")
                                .header("Authorization", "Bearer " + residentToken)
                                .header("X-Forwarded-For", "10.0.6.3")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {
                                                  "category": "pothole",
                                                  "title": "Duplicate public pothole",
                                                  "description": "Same issue",
                                                  "address": "Public Square",
                                                  "latitude": 30.050000,
                                                  "longitude": 31.240000,
                                                  "visibility": "public"
                                                }
                                                """))
                                .andExpect(status().isConflict())
                                .andExpect(jsonPath("$.duplicates[0].title").value("Public pothole by Resident 2"));
        }

        private static synchronized void startRedis() {
                if (redisProcess != null && redisProcess.isAlive()) {
                        return;
                }
                try (ServerSocket socket = new ServerSocket(0)) {
                        redisPort = socket.getLocalPort();
                } catch (IOException exception) {
                        throw new IllegalStateException("Could not reserve a port for Redis test", exception);
                }
                try {
                        redisProcess = new ProcessBuilder(
                                        "redis-server",
                                        "--bind", "127.0.0.1",
                                        "--port", Integer.toString(redisPort),
                                        "--protected-mode", "no",
                                        "--save", "",
                                        "--appendonly", "no")
                                        .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                                        .redirectError(ProcessBuilder.Redirect.DISCARD)
                                        .start();
                        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
                        while (System.nanoTime() < deadline) {
                                if (redisRespondsToPing()) {
                                        return;
                                }
                                Thread.sleep(50);
                        }
                        throw new IllegalStateException("Redis did not start in time");
                } catch (Exception ex) {
                        throw new IllegalStateException("Could not start redis-server", ex);
                }
        }

        private static boolean redisRespondsToPing() {
                try (Socket socket = new Socket()) {
                        socket.connect(new InetSocketAddress("127.0.0.1", redisPort), 100);
                        socket.getOutputStream().write("*1\r\n$4\r\nPING\r\n".getBytes(StandardCharsets.US_ASCII));
                        byte[] response = new byte[7];
                        return socket.getInputStream().read(response) == response.length
                                        && "+PONG\r\n".equals(new String(response, StandardCharsets.US_ASCII));
                } catch (IOException ex) {
                        return false;
                }
        }
}
