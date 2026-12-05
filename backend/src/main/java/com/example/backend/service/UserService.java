package com.example.backend.service;

import com.example.backend.dto.CreateStaffRequest;
import com.example.backend.dto.UserResponse;
import com.example.backend.exception.ApiException;
import com.example.backend.model.Role;
import com.example.backend.model.User;
import com.example.backend.repository.UserRepository;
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

    public User createUser(String fullName, String email, String password, String phone, Role role) {
        return createUser(fullName, email, password, phone, null, role);
    }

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

    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(cleanEmail(email));
    }

    public User getById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "This account no longer exists"));
    }

    public void recordLogin(User user) {
        user.recordLogin();
        userRepository.save(user);
    }

    public User save(User user) {
        return userRepository.save(user);
    }

    public List<UserResponse> listUsers(Role role, Boolean active) {
        List<User> users = (role != null)
                ? userRepository.findByRoleOrderByIdDesc(role)
                : userRepository.findAllByOrderByIdDesc();
        return users.stream()
                .filter(u -> active == null || u.isActive() == active)
                .map(UserResponse::from)
                .toList();
    }

    public UserResponse updateUserStatus(Long userId, boolean active) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setIsActive(active);
        return UserResponse.from(userRepository.save(user));
    }
}
