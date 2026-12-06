package com.example.backend.user.service;

import com.example.backend.user.dto.CreateStaffRequest;
import com.example.backend.user.dto.UserResponse;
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

@Service
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.passwordEncoder = passwordEncoder;
        this.userRepository = userRepository;
    }

    private String cleanEmail(String email) {
        return email.trim().toLowerCase();
    }

    private ApiException emailTaken() {
        return new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
    }

    /**
     * Create user.
     * @param fullName the full name
     * @param email the email
     * @param password the password
     * @param phone the phone
     * @param governorate the governorate
     * @param role the role
     * @return the create user result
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
     * Create user.
     * @param fullName the full name
     * @param email the email
     * @param password the password
     * @param phone the phone
     * @param role the role
     * @return the create user result
     */
    public User createUser(String fullName, String email, String password, String phone, Role role) {
        return createUser(fullName, email, password, phone, null, role);
    }

    /**
     * Create staff.
     * @param request the request
     * @return the create staff result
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
     * Find by email.
     * @param email the email
     * @return the find by email result
     */
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(cleanEmail(email));
    }

    /**
     * Get by id.
     * @param id the id
     * @return the get by id result
     */
    public User getById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "This account no longer exists"));
    }

    /**
     * Record login.
     * @param user the user
     */
    public void recordLogin(User user) {
        user.recordLogin();
        userRepository.save(user);
    }

    /**
     * Save.
     * @param user the user
     * @return the save result
     */
    public User save(User user) {
        return userRepository.save(user);
    }

    /**
     * List users.
     * @param role the role
     * @param active the active
     * @return the list users result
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
     * Update user status.
     * @param userId the user id
     * @param active the active
     * @return the update user status result
     */
    public UserResponse updateUserStatus(Long userId, boolean active) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setIsActive(active);
        return UserResponse.from(userRepository.save(user));
    }
}
