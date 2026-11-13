package com.example.backend.config;

import com.example.backend.model.Role;
import com.example.backend.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
/** Runs once at startup: creates the first admin if FIXPOINT_ADMIN_EMAIL and FIXPOINT_ADMIN_PASSWORD are set. */
@Component
public class AdminSeeder  implements ApplicationRunner {
    private final UserService userService;
    private final String email;
    private final String password;


    @Autowired
    public AdminSeeder(UserService userService,
                       @Value("${fixpoint.admin.email:}") String email,
                       @Value("${fixpoint.admin.password:}") String password) {
        this.userService = userService;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.isBlank()) return;
        if (userService.findByEmail(email).isPresent()) return;
        userService.createUser("City Admin", email, password, null, Role.RESIDENT);
        System.out.println("Created the first admin: " + email);
    }
}
