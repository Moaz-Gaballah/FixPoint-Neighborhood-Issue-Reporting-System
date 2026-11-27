package com.example.backend.repository;

import com.example.backend.model.ContactSubmission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactSubmissionRepository extends JpaRepository<ContactSubmission, Long> {
    Page<ContactSubmission> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<ContactSubmission> findByHandledOrderByCreatedAtDesc(boolean handled, Pageable pageable);
}
