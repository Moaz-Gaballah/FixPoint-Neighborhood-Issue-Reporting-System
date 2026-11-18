package com.example.backend.security;

import com.example.backend.model.Role;
import com.example.backend.model.User;
import com.example.backend.repository.UserRepository;
import com.example.backend.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Optional;

@Component
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final UserService userService;
    private final String frontendUrl;

    public OAuth2SuccessHandler(
            JwtService jwtService,
            UserRepository userRepository,
            UserService userService,
            @Value("${fixpoint.cors.allowed-origins}") String frontendUrl) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.userService = userService;
        this.frontendUrl = frontendUrl.split(",")[0].trim();
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();

        String email = oauthUser.getAttribute("email");
        String name = oauthUser.getAttribute("name");
        String googleId = oauthUser.getAttribute("sub");

        Optional<User> existing = userRepository.findByEmail(email.toLowerCase());
        User user = existing.orElseGet(() -> {
            User newUser = new User(name, email.toLowerCase(), "GOOGLE_SSO_" + googleId, Role.RESIDENT);
            newUser.setIsActive(true);
            return userRepository.save(newUser);
        });

        if (!user.isActive()) {
            response.sendRedirect(frontendUrl + "/auth/callback?error=account_disabled");
            return;
        }

        String token = jwtService.createToken(user);
        response.sendRedirect(frontendUrl + "/auth/callback?token=" + token);
    }
}
