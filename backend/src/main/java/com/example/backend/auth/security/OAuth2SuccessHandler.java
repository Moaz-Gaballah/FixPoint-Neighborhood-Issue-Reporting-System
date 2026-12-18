package com.example.backend.auth.security;

import com.example.backend.auth.service.RefreshTokenService;
import com.example.backend.common.security.JwtService;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.UUID;

/**
 * Handles successful OAuth2 authentication (e.g. Google login).
 * <p>
 * Creates or retrieves the user, marks email as verified, issues a JWT token, and
 * redirects to the frontend callback URL.
 */
@Component
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {
    private static final Logger log = LoggerFactory.getLogger(OAuth2SuccessHandler.class);
    private static final java.util.List<String> SESSION_COOKIE_NAMES = java.util.List.of("SESSION", "OAUTH_SESSION", "JSESSIONID");

    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final UserService userService;
    private final String frontendUrl;

    public OAuth2SuccessHandler(
            JwtService jwtService,
            RefreshTokenService refreshTokenService,
            UserService userService,
            @Value("${fixpoint.frontend-url}") String frontendUrl) {
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.userService = userService;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();

        String email = oauthUser.getAttribute("email");
        String name = oauthUser.getAttribute("name");
        String googleId = oauthUser.getAttribute("sub");
        Boolean emailVerified = oauthUser.getAttribute("email_verified");

        if (email == null || name == null || googleId == null || !Boolean.TRUE.equals(emailVerified)) {
            redirect(response, "error", "email_not_verified");
            return;
        }

        email = email.trim().toLowerCase();
        User existing = userService.findByEmail(email).orElse(null);
        User user = existing != null
                ? existing
                : userService.createUser(name, email, UUID.randomUUID().toString(), null, Role.RESIDENT);

        if (!user.isActive()) {
            redirect(response, "error", "account_disabled");
            return;
        }

        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            userService.save(user);
        }

        String refreshToken = refreshTokenService.issue(user.getId()).token();
        String tokens = UriComponentsBuilder.fromUriString(frontendUrl)
                .path("/auth/callback")
                .queryParam("token", jwtService.createToken(user))
                .queryParam("refreshToken", refreshToken)
                .build()
                .encode()
                .toUriString();
        cleanupOAuthSession(request, response);
        response.sendRedirect(tokens);
    }

    private void cleanupOAuthSession(HttpServletRequest request, HttpServletResponse response) {
        try {
            HttpSession session = request.getSession(false);
            if (session != null) {
                session.invalidate();
            }
        } catch (RuntimeException ex) {
            log.warn("Ignoring error while clearing OAuth2 HTTP session: {}", ex.getMessage());
        } finally {
            boolean secure = request.isSecure();
            for (String cookieName : SESSION_COOKIE_NAMES) {
                ResponseCookie cookie = ResponseCookie.from(cookieName, "")
                        .path("/")
                        .maxAge(0)
                        .httpOnly(true)
                        .secure(secure)
                        .sameSite("Lax")
                        .build();
                response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
            }
        }
    }

    private void redirect(HttpServletResponse response, String queryName, String queryValue) throws IOException {
        String target = UriComponentsBuilder.fromUriString(frontendUrl)
                .path("/auth/callback")
                .queryParam(queryName, queryValue)
                .build()
                .encode()
                .toUriString();
        response.sendRedirect(target);
    }
}
