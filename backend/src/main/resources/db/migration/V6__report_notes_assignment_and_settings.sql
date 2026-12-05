ALTER TABLE reports
    ADD COLUMN assigned_to BIGINT REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN resolved_at TIMESTAMPTZ;

CREATE INDEX idx_reports_assigned_to ON reports (assigned_to);

CREATE TABLE report_notes (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id  BIGINT      NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    author_id  BIGINT      REFERENCES users (id) ON DELETE SET NULL,
    status     VARCHAR(20) NOT NULL,
    note       TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_report_notes_report_id ON report_notes (report_id);

CREATE TABLE system_settings (
    id                     BIGINT PRIMARY KEY,
    duplicate_radius_meters DOUBLE PRECISION NOT NULL DEFAULT 100,
    sla_hours_default      INTEGER          NOT NULL DEFAULT 48,
    sla_hours_by_category  TEXT             NOT NULL DEFAULT '{}',
    updated_at             TIMESTAMPTZ      NOT NULL DEFAULT now()
);

INSERT INTO system_settings (id, duplicate_radius_meters, sla_hours_default, sla_hours_by_category)
VALUES (1, 100, 48, '{"pothole":48,"streetlight":24,"garbage":24,"water_leak":12,"graffiti":72,"other":72}');
