package com.example.backend.admin.config;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates or repairs the configured administrator account on startup.
 * <p>
 * This {@link ApplicationRunner} reads the admin credentials from configuration and ensures an
 * administrator user exists, is active, is email-verified, and holds the {@link Role#ADMIN} role.
 */
@Component
public class AdminSeeder implements ApplicationRunner {
    private static final Logger logger = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;

    /**
     * Constructs an {@link AdminSeeder} with the required dependencies and admin credentials.
     *
     * @param userService  service used to create and save users
     * @param passwordEncoder encoder used to hash the admin password
     * @param email        admin email address (from {@code fixpoint.admin.email})
     * @param password     admin password (from {@code fixpoint.admin.password})
     */
    public AdminSeeder(UserService userService,
                       PasswordEncoder passwordEncoder,
                       @Value("${fixpoint.admin.email:}") String email,
                       @Value("${fixpoint.admin.password:}") String password) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
    }

    /**
     * Runs the admin seeding logic after the application context starts.
     * <p>
     * If no email or password is configured, seeding is skipped with a warning log.
     * Otherwise the admin account is created or repaired to meet the required state.
     *
     * @args application arguments (unused)
     */
    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.isBlank()) {
            logger.warn("Admin seeding skipped: configure FIXPOINT_ADMIN_EMAIL and FIXPOINT_ADMIN_PASSWORD.");
            return;
        }
        User admin = userService.findByEmail(email)
                .orElseGet(() -> userService.createUser("City Admin", email, password, null, Role.ADMIN));
        boolean updated = false;
        if (admin.getRole() != Role.ADMIN) {
            admin.setRole(Role.ADMIN);
            updated = true;
        }
        if (!admin.isEmailVerified()) {
            admin.setEmailVerified(true);
            updated = true;
        }
        if (!admin.isActive()) {
            admin.setIsActive(true);
            updated = true;
        }
        if (admin.getPasswordHash() == null || !passwordEncoder.matches(password, admin.getPasswordHash())) {
            admin.setPasswordHash(passwordEncoder.encode(password));
            updated = true;
        }
        if (updated) {
            userService.save(admin);
        }
    }
}
