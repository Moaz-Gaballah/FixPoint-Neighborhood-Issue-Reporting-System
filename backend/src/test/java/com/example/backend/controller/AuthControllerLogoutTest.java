package com.example.backend.controller;

import com.example.backend.auth.controller.AuthController;
import com.example.backend.auth.dto.LogoutRequest;
import com.example.backend.auth.service.AuthService;
import com.example.backend.common.dto.MessageResponse;
import com.example.backend.common.service.InputSanitizer;
import com.example.backend.common.service.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthControllerLogoutTest {
    @Mock
    private AuthService authService;

    @Mock
    private RateLimitService rateLimitService;

    @Mock
    private InputSanitizer sanitizer;

    @Mock
    private HttpServletRequest request;

    private AuthController controller;

    @BeforeEach
    void setUp() {
        controller = new AuthController(authService, rateLimitService, sanitizer);
    }

    @Test
    void logoutClearsKnownSessionCookiesEvenWhenGetSessionThrows() {
        when(request.getSession(false)).thenThrow(new IllegalStateException("creationTime key must not be null"));
        when(request.isSecure()).thenReturn(true);
        when(authService.logout("refresh-token")).thenReturn(new MessageResponse("Signed out."));

        MockHttpServletResponse response = new MockHttpServletResponse();
        MessageResponse result = controller.logout(new LogoutRequest("refresh-token"), request, response);

        assertEquals("Signed out.", result.message());
        verify(authService).logout("refresh-token");
        assertKnownSessionCookiesCleared(response, true);
    }

    @Test
    void logoutStillClearsKnownSessionCookiesWhenAuthServiceThrows() {
        when(request.getSession(false)).thenReturn(null);
        when(request.isSecure()).thenReturn(false);
        when(authService.logout("refresh-token")).thenThrow(new RuntimeException("Redis unavailable"));

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThrows(RuntimeException.class,
                () -> controller.logout(new LogoutRequest("refresh-token"), request, response));

        assertKnownSessionCookiesCleared(response, false);
    }

    private void assertKnownSessionCookiesCleared(MockHttpServletResponse response, boolean expectSecure) {
        List<String> setCookies = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertEquals(3, setCookies.size());
        for (String name : List.of("SESSION", "OAUTH_SESSION", "JSESSIONID")) {
            assertTrue(setCookies.stream().anyMatch(header ->
                            header.startsWith(name + "=;")
                                    && header.contains("Path=/")
                                    && header.contains("Max-Age=0")
                                    && header.contains("HttpOnly")
                                    && header.contains("SameSite=Lax")
                                    && (!expectSecure || header.contains("Secure"))),
                    "Expected clearing header for " + name + ", got: " + setCookies);
        }
    }
}
