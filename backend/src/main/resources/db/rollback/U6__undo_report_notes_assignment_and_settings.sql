DROP TABLE IF EXISTS system_settings;
DROP TABLE IF EXISTS report_notes;
DROP INDEX IF EXISTS idx_reports_assigned_to;
ALTER TABLE reports
    DROP COLUMN IF EXISTS resolved_at,
    DROP COLUMN IF EXISTS assigned_to;
