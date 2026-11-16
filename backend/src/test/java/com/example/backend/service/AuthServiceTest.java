package com.example.backend.service;

import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.LoginRequest;
import com.example.backend.dto.RegisterRequest;
import com.example.backend.exception.ApiException;
import com.example.backend.model.Role;
import com.example.backend.model.User;
import com.example.backend.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.lang.reflect.Field;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthServiceTest {

    @Mock
    private UserService userService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    private static final String FAKE_HASH = "fake-hash";
    private static final String RAW_PASSWORD = "password123";
    private static final String ENCODED_PASSWORD = "encoded-pass";
    private static final String JWT_TOKEN = "jwt-token";

    @BeforeEach
    void setUp() throws Exception {
        Field f = AuthService.class.getDeclaredField("fakeHash");
        f.setAccessible(true);
        f.set(authService, FAKE_HASH);
    }

    @Test
    void register_createsUserAndReturnsToken() {
        RegisterRequest req = new RegisterRequest("John Doe", "john@example.com", RAW_PASSWORD, "555-1234");
        User user = new User(req.fullName(), req.email(), ENCODED_PASSWORD, Role.RESIDENT);

        when(userService.createUser(any(), any(), any(), any(), any(), any()))
                .thenReturn(user);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.register(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
        verify(userService).createUser(
                eq(req.fullName()), eq(req.email()), eq(req.password()), eq(req.phone()), eq(req.governorate()), eq(Role.RESIDENT));
    }

    @Test
    void register_withGovernorate_createsUserAndReturnsToken() {
        RegisterRequest req = new RegisterRequest("Jane Doe", "jane@example.com", RAW_PASSWORD, "01012345678", "Cairo");
        User user = new User(req.fullName(), req.email(), ENCODED_PASSWORD, Role.RESIDENT);
        user.setGovernorate("Cairo");
        user.setPhone("01012345678");

        when(userService.createUser(any(), any(), any(), any(), any(), any()))
                .thenReturn(user);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.register(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
        assertEquals("Cairo", response.userResponse().governorate());
        assertEquals("01012345678", response.userResponse().phone());
        verify(userService).createUser(
                eq("Jane Doe"), eq("jane@example.com"), eq(RAW_PASSWORD), eq("01012345678"), eq("Cairo"), eq(Role.RESIDENT));
    }

    @Test
    void login_successful() {
        LoginRequest req = new LoginRequest("john@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.login(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
    }

    @Test
    void login_wrongPassword_throws401() {
        LoginRequest req = new LoginRequest("john@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void login_userNotFound_throws401() {
        LoginRequest req = new LoginRequest("nobody@example.com", RAW_PASSWORD);

        when(userService.findByEmail(req.email())).thenReturn(Optional.empty());
        when(passwordEncoder.matches(RAW_PASSWORD, FAKE_HASH)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void login_inactiveUser_throws401() {
        LoginRequest req = new LoginRequest("inactive@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(false);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void login_roleMatch_successful() {
        LoginRequest req = new LoginRequest("user@example.com", RAW_PASSWORD, "USER", false);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);
        user.setRole(Role.RESIDENT);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.login(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
    }

    @Test
    void login_roleMismatch_throws403() {
        LoginRequest req = new LoginRequest("user@example.com", RAW_PASSWORD, "SYSTEM_ADMIN", false);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);
        user.setRole(Role.RESIDENT);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }
}
