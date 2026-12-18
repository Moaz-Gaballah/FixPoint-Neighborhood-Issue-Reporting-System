package com.example.backend.user.service;

import com.example.backend.user.dto.CreateStaffRequest;
import com.example.backend.user.dto.UserResponse;
import com.example.backend.auth.service.RefreshTokenService;
import com.example.backend.common.exception.ApiException;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.user.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Service for user management operations.
 * <p>
 * Handles user creation, lookup, status updates, staff account creation, and login
 * recording. All email lookups are case-insensitive.
 */
@Service
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       RefreshTokenService refreshTokenService) {
        this.passwordEncoder = passwordEncoder;
        this.userRepository = userRepository;
        this.refreshTokenService = refreshTokenService;
    }

    private String cleanEmail(String email) {
        return email.trim().toLowerCase();
    }

    private ApiException emailTaken() {
        return new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
    }

    /**
     * Creates a new user account with the given details.
     * <p>
     * The email is normalized (trimmed, lowercased) before checking for duplicates.
     * Passwords are encoded using the configured {@link PasswordEncoder}.
     *
     * @param fullName   the user's full name
     * @param email      the user's email address (normalized to lowercase)
     * @param password   the user's plain-text password (will be encoded)
     * @param phone      optional phone number
     * @param governorate optional governorate
     * @param role       the role to assign
     * @return the created {@link User}
     * @throws ApiException if the email is already taken
     */
    public User createUser(String fullName, String email, String password, String phone, String governorate, Role role) {
        String cleanEmail = cleanEmail(email);
        if (userRepository.existsByEmail(cleanEmail)) {
            throw emailTaken();
        }
        User user = new User(fullName.trim(), cleanEmail, passwordEncoder.encode(password), role);
        user.setPhone((phone == null || phone.isBlank()) ? null : phone.trim());
        user.setGovernorate((governorate == null || governorate.isBlank()) ? null : governorate.trim());
        try {
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException exception) {
            throw emailTaken();
        }
    }

    /**
     * Creates a new user account without a governorate.
     *
     * @param fullName the user's full name
     * @param email    the user's email address
     * @param password the user's plain-text password
     * @param phone    optional phone number
     * @param role     the role to assign
     * @return the created {@link User}
     */
    public User createUser(String fullName, String email, String password, String phone, Role role) {
        return createUser(fullName, email, password, phone, null, role);
    }

    /**
     * Creates a staff account (admin or employee).
     * <p>
     * Staff accounts are automatically email-verified.
     *
     * @param request the staff creation request (validated)
     * @return the created {@link UserResponse}
     * @throws ApiException if the role is not a staff role
     */
    public UserResponse createStaff(CreateStaffRequest request) {
        if (request.role() != Role.ADMIN && request.role() != Role.EMPLOYEE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Staff accounts must be an employee or an admin.");
        }
        User user = createUser(
                request.fullName(),
                request.email(),
                request.password(),
                request.phone(),
                request.governorate(),
                request.role()
        );
        user.setEmailVerified(true);
        user = userRepository.save(user);
        return UserResponse.from(user);
    }

    /**
     * Finds a user by email address (case-insensitive).
     *
     * @param email the email address to look up
     * @return an {@link Optional} containing the user, or empty if not found
     */
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(cleanEmail(email));
    }

    /**
     * Retrieves a user by ID.
     *
     * @param id the user ID
     * @return the {@link User}
     * @throws ApiException if the user is not found
     */
    public User getById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "This account no longer exists"));
    }

    /**
     * Records a login timestamp for the given user and persists the change.
     *
     * @param user the user who logged in
     */
    public void recordLogin(User user) {
        user.recordLogin();
        userRepository.save(user);
    }

    /**
     * Saves a user entity.
     *
     * @param user the user to save
     * @return the saved {@link User}
     */
    public User save(User user) {
        return userRepository.save(user);
    }

    /**
     * Lists users, optionally filtered by role and/or active status.
     *
     * @param role  optional role filter
     * @param active optional active-status filter
     * @return a list of {@link UserResponse} objects matching the filters
     */
    public List<UserResponse> listUsers(Role role, Boolean active) {
        List<User> users = (role != null)
                ? userRepository.findByRoleOrderByIdDesc(role)
                : userRepository.findAllByOrderByIdDesc();
        return users.stream()
                .filter(u -> active == null || u.isActive() == active)
                .map(UserResponse::from)
                .toList();
    }

    /**
     * Updates the active status of a user.
     *
     * @param userId the ID of the user to update
     * @param active the new active status
     * @return the updated {@link UserResponse}
     * @throws ApiException if the user is not found
     */
    public UserResponse updateUserStatus(Long userId, boolean active) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setIsActive(active);
        User saved = userRepository.save(user);
        if (!active) {
            refreshTokenService.revokeAllForUser(saved.getId());
        }
        return UserResponse.from(saved);
    }
}
