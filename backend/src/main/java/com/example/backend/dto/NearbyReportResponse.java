package com.example.backend.dto;

public record NearbyReportResponse(
        String id,
        String title,
        String category,
        String status,
        double latitude,
        double longitude,
        long distanceMeters,
        int upvotes,
        String imageUrl
) {}
