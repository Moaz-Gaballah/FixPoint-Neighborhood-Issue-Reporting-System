DROP TABLE IF EXISTS contact_submissions;
DROP TABLE IF EXISTS report_upvotes;
DROP TABLE IF EXISTS report_photos;
DROP TRIGGER IF EXISTS trg_reports_sync_location ON reports;
DROP FUNCTION IF EXISTS sync_report_location();
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS problem_types;
