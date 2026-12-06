package com.example.backend.report.dto;

import java.util.List;

/**
 * Response representation of a nearby report for map/list views.
 *
 * @param id            the report ID
 * @param title         the report title
 * @param description   the report description
 * @param address       the report address
 * @param category      the problem-type category slug
 * @param status        the frontend status string
 * @param latitude      the report latitude
 * @param longitude     the report longitude
 * @param distanceMeters the distance from the query point in meters
 * @param upvotes       the number of upvotes
 * @param imageUrl      the URL of the primary photo
 * @param images        the list of photo URLs
 * @param upvoted       whether the current user has upvoted this report
 * @param ownedByMe     whether the current user owns this report
 */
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
    /**
     * Constructs a response without the ownedByMe flag (defaults to false).
     *
     * @param id            the report ID
     * @param title         the report title
     * @param description   the report description
     * @param address       the report address
     * @param category      the problem-type category slug
     * @param status        the frontend status string
     * @param latitude      the report latitude
     * @param longitude     the report longitude
     * @param distanceMeters the distance from the query point in meters
     * @param upvotes       the number of upvotes
     * @param imageUrl      the URL of the primary photo
     * @param images        the list of photo URLs
     * @param upvoted       whether the current user has upvoted this report
     */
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

    /**
     * Compact constructor with minimal fields (defaults description, address, images, upvoted, ownedByMe).
     *
     * @param id            the report ID
     * @param title         the report title
     * @param category      the problem-type category slug
     * @param status        the frontend status string
     * @param latitude      the report latitude
     * @param longitude     the report longitude
     * @param distanceMeters the distance from the query point in meters
     * @param upvotes       the number of upvotes
     * @param imageUrl      the URL of the primary photo
     */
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
