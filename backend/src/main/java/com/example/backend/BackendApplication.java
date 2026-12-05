package com.example.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Entry point of the FixPoint backend application.
 * <p>
 * This class is annotated with {@link SpringBootApplication} and launches the Spring
 * application context when executed.
 *
 * @author FixPoint Team
 */
@SpringBootApplication
public class BackendApplication {

    /**
     * Application entry point. Starts the Spring Boot context.
     *
     * @args command-line arguments passed to the application
     */
    public static void main(String[] args) {
        SpringApplication.run(BackendApplication.class, args);
    }

}
