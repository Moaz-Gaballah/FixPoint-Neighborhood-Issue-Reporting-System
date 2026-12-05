package com.example.backend.problemtype.repository;

import com.example.backend.problemtype.model.ProblemType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProblemTypeRepository extends JpaRepository<ProblemType, Long> {
    List<ProblemType> findAllByIsActiveTrueOrderByIdAsc();
    List<ProblemType> findAllByOrderByIdAsc();
    Optional<ProblemType> findBySlugIgnoreCase(String slug);
    boolean existsBySlugIgnoreCase(String slug);
}
