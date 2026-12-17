package com.example.backend.user.model;

/**
 * User roles in the FixPoint system.
 * <p>
 * Roles are used for authorization across the backend. Each role maps to a set of
 * permissions defined in {@link com.example.backend.common.config.SecurityConfig}.
 */
public enum Role {
    /** Resident user: can submit reports, upvote, view nearby reports. */
    RESIDENT,
    /** Operator: can view and act on reports in the triage queue (status updates, assignments). */
    OPERATOR,
    /** Employee / Governor: can view and act on reports in the triage queue. */
    EMPLOYEE,
    /** Administrator: full system access including user management and settings. */
    ADMIN
}
