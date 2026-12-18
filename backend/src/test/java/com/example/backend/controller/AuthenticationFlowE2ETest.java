package com.example.backend.controller;

import com.example.backend.user.model.User;
import com.example.backend.user.repository.UserRepository;
import com.example.backend.auth.service.AuthActionTokenStore;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.json.JsonMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:authentication-e2e;DB_CLOSE_DELAY=-1",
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
        "fixpoint.frontend-url=http://localhost:4200",
        "fixpoint.mail-from=noreply@test.example",
        "fixpoint.auth.verification-token-ttl-hours=24",
        "fixpoint.auth.password-reset-token-ttl-minutes=60",
        "fixpoint.admin.email=",
        "fixpoint.admin.password=",
        "management.health.mail.enabled=false"
})
@AutoConfigureMockMvc
class AuthenticationFlowE2ETest {
    private static Process redisProcess;
    private static int redisPort;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private AuthActionTokenStore tokenStore;

    @MockitoBean
    private JavaMailSender mailSender;

    @DynamicPropertySource
    static void configureRedis(DynamicPropertyRegistry registry) {
        startRedis();
        registry.add("spring.data.redis.host", () -> "127.0.0.1");
        registry.add("spring.data.redis.port", () -> redisPort);
        registry.add("spring.data.redis.repositories.enabled", () -> false);
    }

    @BeforeEach
    void cleanDatabase() {
        userRepository.deleteAll();
        try (var connection = redisTemplate.getConnectionFactory().getConnection()) {
            connection.serverCommands().flushDb();
        }
        clearInvocations(mailSender);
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

    @Test
    void signupResendAndVerifyFlowUsesRedisAndEnablesLoginOnlyAfterVerification() throws Exception {
        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Alex Morgan",
                                  "email": "  Alex@Example.com ",
                                  "password": "Password123",
                                  "phoneNumber": "01012345678",
                                  "governorate": "Cairo"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Check your email for a link to verify your account."));

        User user = userRepository.findByEmail("alex@example.com").orElseThrow();
        assertFalse(user.isEmailVerified());
        String firstToken = tokenFromLastEmail("/verify-email?token=");
        String firstTokenHash = hash(firstToken);
        String firstRedisKey = tokenKey(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, firstTokenHash);
        assertEquals(user.getId().toString(), redisTemplate.opsForValue().get(firstRedisKey));
        long ttlSeconds = redisTemplate.getExpire(firstRedisKey, TimeUnit.SECONDS);
        assertTrue(ttlSeconds > 0 && ttlSeconds <= Duration.ofHours(24).toSeconds());

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("alex@example.com", "Password123")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Verify your email before logging in."));

        mockMvc.perform(post("/auth/resend-verification")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": " ALEX@example.com "}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value(
                        "If an unverified account exists for that email, a verification link is on its way."));

        String replacementToken = tokenFromLastEmail("/verify-email?token=");
        assertNull(redisTemplate.opsForValue().get(firstRedisKey), "resending must revoke the earlier link");

        mockMvc.perform(post("/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tokenJson(firstToken)))
                .andExpect(status().isBadRequest());

        String replacementHash = hash(replacementToken);
        String replacementKey = tokenKey(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, replacementHash);
        assertEquals(user.getId().toString(), redisTemplate.opsForValue().get(replacementKey));

        mockMvc.perform(post("/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tokenJson(replacementToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Your email has been verified. You can now log in."));

        assertTrue(userRepository.findById(user.getId()).orElseThrow().isEmailVerified());
        assertNull(redisTemplate.opsForValue().get(replacementKey), "a verified link must be consumed");

        mockMvc.perform(post("/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tokenJson(replacementToken)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("alex@example.com", "Password123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userResponse.emailVerified").value(true));
    }

    @Test
    void passwordResetFlowSendsEmailAndReplacesPasswordWithSingleUseToken() throws Exception {
        User user = new User("Sam Resident", "sam@example.com",
                passwordEncoder.encode("OldPassword123"), com.example.backend.user.model.Role.RESIDENT);
        user.setEmailVerified(true);
        user = userRepository.saveAndFlush(user);

        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": " SAM@EXAMPLE.COM "}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value(
                        "If an account exists for that email, a password reset link is on its way."));

        String resetToken = tokenFromLastEmail("/reset-password?token=");
        String resetHash = hash(resetToken);
        String resetKey = tokenKey(AuthActionTokenStore.Purpose.PASSWORD_RESET, resetHash);
        assertEquals(user.getId().toString(), redisTemplate.opsForValue().get(resetKey));
        long ttlSeconds = redisTemplate.getExpire(resetKey, TimeUnit.SECONDS);
        assertTrue(ttlSeconds > 0 && ttlSeconds <= Duration.ofMinutes(60).toSeconds());
        assertNull(redisTemplate.opsForValue().get(
                        tokenKey(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, resetHash)),
                "password reset tokens stay in their own Redis namespace");

        mockMvc.perform(post("/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "sam@example.com"}
                                """))
                .andExpect(status().isOk());
        assertNull(redisTemplate.opsForValue().get(resetKey), "a new reset link must revoke the earlier one");
        String replacementToken = tokenFromLastEmail("/reset-password?token=");

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(resetPasswordJson(resetToken, "NewPassword456")))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(resetPasswordJson(replacementToken, "NewPassword456")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Your password has been reset. You can now log in."));

        assertNull(redisTemplate.opsForValue().get(
                tokenKey(AuthActionTokenStore.Purpose.PASSWORD_RESET, hash(replacementToken))));

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("sam@example.com", "OldPassword123")))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("sam@example.com", "NewPassword456")))
                .andExpect(status().isOk());

        mockMvc.perform(post("/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(resetPasswordJson(resetToken, "AnotherPassword789")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void invalidEmailAndExpiredRedisVerificationTokensAreRejected() throws Exception {
        mockMvc.perform(post("/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Invalid Email",
                                  "email": "not-an-email",
                                  "password": "Password123",
                                  "phoneNumber": "01012345678"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());

        User user = new User("Expired Resident", "expired@example.com", "password-hash",
                com.example.backend.user.model.Role.RESIDENT);
        user = userRepository.saveAndFlush(user);
        String expiredHash = hash("short-lived-token");
        tokenStore.store(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, expiredHash, user.getId(), Duration.ofSeconds(1));
        String key = tokenKey(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, expiredHash);
        assertNotNull(redisTemplate.opsForValue().get(key));
        assertTrue(redisTemplate.getExpire(key, TimeUnit.MILLISECONDS) > 0);

        Thread.sleep(1200);
        assertNull(redisTemplate.opsForValue().get(key), "Redis should expire the verification key");
        mockMvc.perform(post("/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tokenJson("short-lived-token")))
                .andExpect(status().isBadRequest());
        assertFalse(userRepository.findById(user.getId()).orElseThrow().isEmailVerified());
    }


    @Test
    void loginIssuesRotatingRefreshTokenThatCanBeRotatedAndRevoked() throws Exception {
        User user = new User("Refresh User", "refresh@example.com",
                passwordEncoder.encode("Password123"), com.example.backend.user.model.Role.RESIDENT);
        user.setEmailVerified(true);
        user = userRepository.saveAndFlush(user);

        var loginResult = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("refresh@example.com", "Password123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.expiresInSeconds").value(Duration.ofMinutes(15).toSeconds()))
                .andExpect(jsonPath("$.refreshExpiresInSeconds").value(Duration.ofDays(30).toSeconds()))
                .andReturn();

        JsonNode loginBody = JsonMapper.builder().build()
                .readTree(loginResult.getResponse().getContentAsString());
        String refreshToken = loginBody.get("refreshToken").asText();
        String refreshHash = hash(refreshToken);
        String tokenKey = "auth:refresh:token:" + refreshHash;
        assertEquals(user.getId().toString(), redisTemplate.opsForValue().get(tokenKey));
        assertEquals(refreshHash, redisTemplate.opsForValue().get("auth:refresh:user:" + user.getId()));
        long ttlSeconds = redisTemplate.getExpire(tokenKey, TimeUnit.SECONDS);
        assertTrue(ttlSeconds > 0 && ttlSeconds <= Duration.ofDays(30).toSeconds());

        var refreshResult = mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(refreshToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode refreshBody = JsonMapper.builder().build()
                .readTree(refreshResult.getResponse().getContentAsString());
        String rotatedToken = refreshBody.get("refreshToken").asText();
        assertNotEquals(refreshToken, rotatedToken);
        assertEquals(user.getId().toString(), redisTemplate.opsForValue().get(tokenKey),
                "superseded refresh tokens stay in the grace window");
        long graceTtl = redisTemplate.getExpire(tokenKey, TimeUnit.SECONDS);
        assertTrue(graceTtl > 0 && graceTtl <= 60);
        assertEquals(user.getId().toString(),
                redisTemplate.opsForValue().get("auth:refresh:token:" + hash(rotatedToken)));
        assertEquals(hash(rotatedToken), redisTemplate.opsForValue().get("auth:refresh:user:" + user.getId()));

        // A second tab still holding the original token can refresh inside the grace window.
        var graceRefreshResult = mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(refreshToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode graceRefreshBody = JsonMapper.builder().build()
                .readTree(graceRefreshResult.getResponse().getContentAsString());
        String secondRotatedToken = graceRefreshBody.get("refreshToken").asText();
        assertNotEquals(rotatedToken, secondRotatedToken);
        assertEquals(hash(secondRotatedToken), redisTemplate.opsForValue().get("auth:refresh:user:" + user.getId()));
        assertNotNull(redisTemplate.opsForValue().get("auth:refresh:token:" + hash(rotatedToken)),
                "the previous tab's token also stays in the grace window");

        // Logging out from the stale tab must not revoke the newer token.
        mockMvc.perform(post("/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(rotatedToken)))
                .andExpect(status().isOk());
        assertEquals(hash(secondRotatedToken), redisTemplate.opsForValue().get("auth:refresh:user:" + user.getId()));
        assertNotNull(redisTemplate.opsForValue().get("auth:refresh:token:" + hash(secondRotatedToken)));

        var currentRefreshResult = mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(secondRotatedToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode currentRefreshBody = JsonMapper.builder().build()
                .readTree(currentRefreshResult.getResponse().getContentAsString());
        String finalToken = currentRefreshBody.get("refreshToken").asText();

        mockMvc.perform(post("/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(finalToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Signed out."));

        assertNull(redisTemplate.opsForValue().get("auth:refresh:token:" + hash(finalToken)));
        assertNull(redisTemplate.opsForValue().get("auth:refresh:user:" + user.getId()));

        for (String revokedToken : List.of(refreshToken, rotatedToken, secondRotatedToken, finalToken)) {
            mockMvc.perform(post("/auth/refresh")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(refreshTokenJson(revokedToken)))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void malformedSessionCookieDoesNotBreakJwtApiAndLogoutClearsOnlySessionCookies() throws Exception {
        User admin = new User("Admin User", "admin-cookie@example.com",
                passwordEncoder.encode("Password123"), com.example.backend.user.model.Role.ADMIN);
        admin.setEmailVerified(true);
        userRepository.saveAndFlush(admin);

        // Seed a corrupt Spring Session hash in Redis (missing creationTime) to reproduce the exact crash scenario.
        String corruptSessionId = "corrupt-session-id";
        redisTemplate.opsForHash().put("spring:session:sessions:" + corruptSessionId, "sessionAttr:orphan", "1");
        String encodedSessionCookie = Base64.getEncoder()
                .encodeToString(corruptSessionId.getBytes(StandardCharsets.UTF_8));

        var loginResult = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson("admin-cookie@example.com", "Password123")))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode loginBody = JsonMapper.builder().build()
                .readTree(loginResult.getResponse().getContentAsString());
        String accessToken = loginBody.get("accessToken").asText();
        String refreshToken = loginBody.get("refreshToken").asText();

        Cookie[] cookies = new Cookie[] {
                new Cookie("SESSION", encodedSessionCookie),
                new Cookie("OAUTH_SESSION", "stale-oauth-session"),
                new Cookie("JSESSIONID", "stale-jsessionid"),
                new Cookie("theme", "dark")
        };

        mockMvc.perform(get("/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .cookie(cookies))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("admin-cookie@example.com"));

        mockMvc.perform(get("/api/admin/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .cookie(cookies))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/reports")
                        .param("mine", "false")
                        .param("page", "0")
                        .param("size", "20")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .cookie(cookies))
                .andExpect(status().isOk());

        var logoutResult = mockMvc.perform(post("/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshTokenJson(refreshToken))
                        .cookie(cookies))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Signed out."))
                .andReturn();

        List<String> setCookies = logoutResult.getResponse().getHeaders(HttpHeaders.SET_COOKIE);
        assertEquals(3, setCookies.size(), "Logout should emit Set-Cookie headers only for known session cookies");
        for (String name : List.of("SESSION", "OAUTH_SESSION", "JSESSIONID")) {
            assertTrue(setCookies.stream().anyMatch(header ->
                            header.startsWith(name + "=;")
                                    && header.contains("Path=/")
                                    && header.contains("Max-Age=0")
                                    && header.contains("HttpOnly")
                                    && header.contains("SameSite=Lax")),
                    "Expected clearing Set-Cookie header for " + name + ", got: " + setCookies);
        }
        assertTrue(setCookies.stream().noneMatch(header -> header.startsWith("theme=")),
                "Logout must not clear unrelated cookies");
    }

    private String tokenFromLastEmail(String linkSuffix) {
        org.mockito.ArgumentCaptor<SimpleMailMessage> messages =
                org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender, atLeastOnce()).send(messages.capture());
        String body = messages.getValue().getText();
        int tokenStart = body.indexOf(linkSuffix);
        assertTrue(tokenStart >= 0, "email should contain the expected action link");
        tokenStart += linkSuffix.length();
        int tokenEnd = body.indexOf('\n', tokenStart);
        return body.substring(tokenStart, tokenEnd >= 0 ? tokenEnd : body.length()).trim();
    }

    private String loginJson(String email, String password) {
        return """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);
    }

    private String tokenJson(String token) {
        return """
                {"token":"%s"}
                """.formatted(token);
    }

    private String refreshTokenJson(String refreshToken) {
        return """
                {"refreshToken":"%s"}
                """.formatted(refreshToken);
    }

    private String resetPasswordJson(String token, String password) {
        return """
                {"token":"%s","password":"%s"}
                """.formatted(token, password);
    }

    private String tokenKey(AuthActionTokenStore.Purpose purpose, String tokenHash) {
        return purpose.tokenPrefix() + tokenHash;
    }

    private String hash(String token) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
    }

    private static synchronized void startRedis() {
        if (redisProcess != null && redisProcess.isAlive()) {
            return;
        }
        try (ServerSocket socket = new ServerSocket(0)) {
            redisPort = socket.getLocalPort();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not reserve a port for the Redis E2E test", exception);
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
                if (!redisProcess.isAlive()) {
                    throw new IllegalStateException("The Redis process exited before the E2E test connected");
                }
                if (redisRespondsToPing()) {
                    return;
                }
                Thread.sleep(50);
            }
            throw new IllegalStateException("Redis did not become ready for the E2E test");
        } catch (IOException exception) {
            throw new IllegalStateException("Could not start redis-server for the E2E test", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while starting Redis for the E2E test", exception);
        }
    }

    private static boolean redisRespondsToPing() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", redisPort), 100);
            socket.getOutputStream().write("*1\r\n$4\r\nPING\r\n".getBytes(StandardCharsets.US_ASCII));
            byte[] response = new byte[7];
            return socket.getInputStream().read(response) == response.length
                    && "+PONG\r\n".equals(new String(response, StandardCharsets.US_ASCII));
        } catch (IOException exception) {
            return false;
        }
    }
}
