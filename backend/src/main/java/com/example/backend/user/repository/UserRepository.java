package com.example.backend.user.repository;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository for User entities.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String cleanEmail);
    List<User> findAllByOrderByIdDesc();
    List<User> findByRoleOrderByIdDesc(Role role);
}
