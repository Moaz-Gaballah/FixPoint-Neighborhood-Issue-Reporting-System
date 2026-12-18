package com.example.backend.common.config;

import com.example.backend.common.security.JwtAuthFilter;
import com.example.backend.common.security.JwtService;
import com.example.backend.auth.security.OAuth2SuccessHandler;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Spring Security configuration for the FixPoint backend.
 * <p>
 * Defines the HTTP security filter chain, CORS settings, authentication entry points, and
 * OAuth2 login behaviour. Stateless JWT-based sessions are used.
 */
@Configuration
public class SecurityConfig {

    /**
     * Builds the security filter chain.
     * <p>
     * Configures CORS, stateless sessions, security headers, request authorization rules,
     * the JWT authentication filter, OAuth2 login, and exception handling.
     *
     * @param http                the {@link HttpSecurity} to configure
     * @param jwtService          service used to validate JWT tokens
     * @param oAuth2SuccessHandler handler invoked after a successful OAuth2 login
     * @return the built {@link SecurityFilterChain}
     * @throws Exception if the security configuration is invalid
     */
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtService jwtService,
            OAuth2SuccessHandler oAuth2SuccessHandler) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(frame -> frame.deny())
                        .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'self'")))
                .authorizeHttpRequests(rules -> rules
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(
                                "/auth/register",
                                "/auth/login",
                                "/auth/refresh",
                                "/auth/logout",
                                "/auth/verify-email",
                                "/auth/resend-verification",
                                "/auth/forgot-password",
                                "/auth/reset-password",
                                "/api/health",
                                "/oauth2/**",
                                "/login/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/contact").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/problem-types").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/reports", "/api/reports/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/reports", "/api/reports/*/upvote").permitAll()
                        .requestMatchers("/actuator/health", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        .requestMatchers("/admin/**", "/api/admin/**").hasRole("ADMIN")
                        .requestMatchers("/employee/**", "/api/employee/**")
                                .hasAnyRole("EMPLOYEE", "ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(new JwtAuthFilter(jwtService), UsernamePasswordAuthenticationFilter.class)
                .oauth2Login(oauth2 -> oauth2
                        .loginPage("/oauth2/authorization/google")
                        .successHandler(oAuth2SuccessHandler)
                )
                .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)));

        return http.build();
    }

    /**
     * Creates the CORS configuration source.
     * <p>
     * Allows the configured origins to make cross-origin requests with the supported HTTP
     * methods and headers, and exposes pagination headers to the client.
     *
     * @param origins the allowed CORS origins (from {@code fixpoint.cors.allowed-origins})
     * @return a {@link CorsConfigurationSource} configured for the application
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${fixpoint.cors.allowed-origins}") List<String> origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowCredentials(true);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        config.setExposedHeaders(List.of("X-Total-Count", "X-Page", "X-Page-Size"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
