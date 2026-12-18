package com.example.backend.security;

import com.example.backend.auth.security.OAuth2SuccessHandler;
import com.example.backend.auth.service.RefreshTokenService;
import com.example.backend.common.security.JwtService;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.service.UserService;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OAuth2SuccessHandlerTest {
    @Mock
    private JwtService jwtService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private UserService userService;

    private OAuth2SuccessHandler handler;

    @BeforeEach
    void setUp() {
        handler = new OAuth2SuccessHandler(jwtService, refreshTokenService, userService, "http://localhost:4200");
    }

    @Test
    void unverifiedGoogleEmailIsRejectedWithoutCreatingAccount() throws Exception {
        MockHttpServletResponse response = authenticate(Map.of(
                "email", "person@example.com",
                "name", "Person",
                "sub", "google-subject",
                "email_verified", false));

        assertEquals(HttpServletResponse.SC_FOUND, response.getStatus());
        assertEquals("http://localhost:4200/auth/callback?error=email_not_verified", response.getRedirectedUrl());
        verifyNoInteractions(userService, jwtService);
    }

    @Test
    void verifiedGoogleEmailCreatesVerifiedAccountAndIssuesToken() throws Exception {
        User user = new User("Google Person", "person@example.com", "random-password-hash", Role.RESIDENT);
        user.setId(42L);
        when(userService.findByEmail("person@example.com")).thenReturn(Optional.empty());
        when(userService.createUser(
                eq("Google Person"), eq("person@example.com"), any(), isNull(), eq(Role.RESIDENT)))
                .thenReturn(user);
        when(jwtService.createToken(user)).thenReturn("signed-jwt");
        when(refreshTokenService.issue(42L)).thenReturn(
                new RefreshTokenService.IssuedRefreshToken("refresh-token", 2592000L));

        MockHttpServletResponse response = authenticate(Map.of(
                "email", "Person@Example.com",
                "name", "Google Person",
                "sub", "google-subject",
                "email_verified", true));

        assertEquals(HttpServletResponse.SC_FOUND, response.getStatus());
        assertEquals("http://localhost:4200/auth/callback?token=signed-jwt&refreshToken=refresh-token",
                response.getRedirectedUrl());
        assertEquals(true, user.isEmailVerified());
        verify(userService).save(user);
        verify(refreshTokenService).issue(42L);
        List<String> setCookies = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertEquals(3, setCookies.size());
        for (String name : List.of("SESSION", "OAUTH_SESSION", "JSESSIONID")) {
            assertTrue(setCookies.stream().anyMatch(h ->
                    h.startsWith(name + "=;") && h.contains("Max-Age=0") && h.contains("HttpOnly")));
        }
    }

    @Test
    void verifiedGoogleEmailVerifiesAnExistingAccount() throws Exception {
        User user = new User("Existing Person", "person@example.com", "encoded-password", Role.RESIDENT);
        user.setId(7L);
        when(userService.findByEmail("person@example.com")).thenReturn(Optional.of(user));
        when(jwtService.createToken(user)).thenReturn("signed-jwt");
        when(refreshTokenService.issue(7L)).thenReturn(
                new RefreshTokenService.IssuedRefreshToken("refresh-token-2", 2592000L));

        authenticate(Map.of(
                "email", "person@example.com",
                "name", "Existing Person",
                "sub", "google-subject",
                "email_verified", true));

        assertEquals(true, user.isEmailVerified());
        verify(userService).save(user);
        verify(userService, never()).createUser(any(), any(), any(), any(), any());
    }

    private MockHttpServletResponse authenticate(Map<String, Object> attributes) throws Exception {
        OAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                attributes,
                "sub");
        Authentication authentication = new UsernamePasswordAuthenticationToken(principal, null, List.of());
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();

        handler.onAuthenticationSuccess(request, response, authentication);

        return response;
    }
}
