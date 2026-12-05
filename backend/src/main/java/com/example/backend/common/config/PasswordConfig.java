package com.example.backend.common.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Configuration for password encoding.
 * <p>
 * Provides the Spring Security {@link PasswordEncoder} bean used to hash and verify user passwords.
 */
@Configuration
public class PasswordConfig {

    /**
     * Creates a bcrypt password encoder bean.
     *
     * @return a {@link BCryptPasswordEncoder} instance used to encode and match passwords
     */
    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }
}
