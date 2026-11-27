package com.example.backend.dto;

import java.util.List;

public record NearbyReportResponse(
        String id,
        String title,
        String description,
        String address,
        String category,
        String status,
        double latitude,
        double longitude,
        long distanceMeters,
        int upvotes,
        String imageUrl,
        List<String> images,
        boolean upvoted,
        boolean ownedByMe
) {
    public NearbyReportResponse(
            String id,
            String title,
            String description,
            String address,
            String category,
            String status,
            double latitude,
            double longitude,
            long distanceMeters,
            int upvotes,
            String imageUrl,
            List<String> images,
            boolean upvoted
    ) {
        this(
                id,
                title,
                description,
                address,
                category,
                status,
                latitude,
                longitude,
                distanceMeters,
                upvotes,
                imageUrl,
                images,
                upvoted,
                false
        );
    }

    public NearbyReportResponse(
            String id,
            String title,
            String category,
            String status,
            double latitude,
            double longitude,
            long distanceMeters,
            int upvotes,
            String imageUrl
    ) {
        this(
                id,
                title,
                "",
                "Pin location",
                category,
                status,
                latitude,
                longitude,
                distanceMeters,
                upvotes,
                imageUrl,
                imageUrl != null ? List.of(imageUrl) : List.of(),
                false,
                false
        );
    }
}
