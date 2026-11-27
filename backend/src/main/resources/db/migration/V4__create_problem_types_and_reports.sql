-- PostGIS extension must be installed by a superuser before running this migration.
-- Run: scripts/setup-db.sh  (or manually: CREATE EXTENSION IF NOT EXISTS postgis;)

CREATE TABLE problem_types (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    name        VARCHAR(150) NOT NULL,
    description TEXT,
    icon        VARCHAR(100),
    is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_problem_types_slug ON problem_types (slug);

CREATE TABLE reports (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    problem_type_id BIGINT           NOT NULL REFERENCES problem_types (id) ON DELETE RESTRICT,
    reporter_id     BIGINT           REFERENCES users (id) ON DELETE SET NULL,
    title           VARCHAR(120)     NOT NULL CHECK (char_length(trim(title)) >= 1),
    description     VARCHAR(500)     NOT NULL CHECK (char_length(trim(description)) >= 1 AND char_length(description) <= 500),
    address         VARCHAR(255)     NOT NULL DEFAULT 'Pin location',
    latitude        DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
    longitude       DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
    location        geography(Point, 4326) NOT NULL,
    visibility      VARCHAR(20)      NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    status          VARCHAR(20)      NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'rejected')),
    upvotes         INTEGER          NOT NULL DEFAULT 1 CHECK (upvotes >= 0),
    created_at      TIMESTAMPTZ      NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ      NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION sync_report_location()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reports_sync_location
    BEFORE INSERT OR UPDATE OF latitude, longitude ON reports
    FOR EACH ROW
    EXECUTE FUNCTION sync_report_location();

CREATE INDEX idx_reports_location_gist ON reports USING GIST (location);
CREATE INDEX idx_reports_problem_type_id ON reports (problem_type_id);
CREATE INDEX idx_reports_reporter_id ON reports (reporter_id);
CREATE INDEX idx_reports_status ON reports (status);
CREATE INDEX idx_reports_created_at_desc ON reports (created_at DESC);
CREATE INDEX idx_reports_active_type_status
    ON reports (problem_type_id, status)
    WHERE status IN ('open', 'in_progress');

CREATE TABLE report_photos (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id    BIGINT       NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    storage_key  VARCHAR(255) NOT NULL UNIQUE,
    content_type VARCHAR(50)  NOT NULL,
    file_size    BIGINT       NOT NULL CHECK (file_size > 0),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_report_photos_report_id ON report_photos (report_id);

CREATE TABLE report_upvotes (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id  BIGINT       NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    user_id    BIGINT       REFERENCES users (id) ON DELETE CASCADE,
    voter_key  VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (report_id, voter_key)
);

CREATE INDEX idx_report_upvotes_report_id ON report_upvotes (report_id);
CREATE INDEX idx_report_upvotes_user_id ON report_upvotes (user_id);

CREATE TABLE contact_submissions (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100)  NOT NULL CHECK (char_length(trim(name)) >= 1),
    email      VARCHAR(254)  NOT NULL CHECK (char_length(trim(email)) >= 3),
    subject    VARCHAR(200)  NOT NULL CHECK (char_length(trim(subject)) >= 1),
    message    VARCHAR(2000) NOT NULL CHECK (char_length(trim(message)) >= 1),
    ip_address VARCHAR(64),
    is_handled BOOLEAN       NOT NULL DEFAULT FALSE,
    handled_at TIMESTAMPTZ,
    handled_by BIGINT        REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_contact_submissions_is_handled ON contact_submissions (is_handled);
CREATE INDEX idx_contact_submissions_handled_by ON contact_submissions (handled_by);
CREATE INDEX idx_contact_submissions_created_at_desc ON contact_submissions (created_at DESC);
