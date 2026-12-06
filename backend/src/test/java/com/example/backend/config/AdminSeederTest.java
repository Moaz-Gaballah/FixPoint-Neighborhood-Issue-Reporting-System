package com.example.backend.config;

import com.example.backend.admin.config.AdminSeeder;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.ApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminSeederTest {
    @Mock
    private UserService userService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private ApplicationArguments applicationArguments;

    @Test
    void run_createsVerifiedAdminWithAdminRole() {
        User admin = new User("City Admin", "admin@example.com", "encoded-password", Role.ADMIN);
        when(userService.findByEmail("admin@example.com")).thenReturn(Optional.empty());
        when(userService.createUser("City Admin", "admin@example.com", "password", null, Role.ADMIN))
                .thenReturn(admin);
        when(passwordEncoder.matches("password", "encoded-password")).thenReturn(true);

        seeder().run(applicationArguments);

        assertEquals(Role.ADMIN, admin.getRole());
        assertTrue(admin.isEmailVerified());
        verify(userService).save(admin);
    }

    @Test
    void run_repairsExistingConfiguredAccount() {
        User existing = new User("Existing User", "admin@example.com", "encoded-password", Role.RESIDENT);
        when(userService.findByEmail("admin@example.com")).thenReturn(Optional.of(existing));
        when(passwordEncoder.matches("password", "encoded-password")).thenReturn(true);

        seeder().run(applicationArguments);

        assertEquals(Role.ADMIN, existing.getRole());
        assertTrue(existing.isEmailVerified());
        verify(userService).save(existing);
    }

    private AdminSeeder seeder() {
        return new AdminSeeder(userService, passwordEncoder, "admin@example.com", "password");
    }
}
