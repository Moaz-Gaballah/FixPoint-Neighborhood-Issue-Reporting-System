package com.example.backend.contact.repository;

import com.example.backend.contact.model.ContactSubmission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactSubmissionRepository extends JpaRepository<ContactSubmission, Long> {
    Page<ContactSubmission> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<ContactSubmission> findByHandledOrderByCreatedAtDesc(boolean handled, Pageable pageable);
}
