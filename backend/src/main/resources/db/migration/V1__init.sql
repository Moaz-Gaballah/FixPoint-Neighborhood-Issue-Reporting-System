CREATE TABLE users (
       id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
       email          VARCHAR(255) NOT NULL UNIQUE,
       password_hash  TEXT         NOT NULL,
       full_name      VARCHAR(255) NOT NULL,
       phone          VARCHAR(255),
       role           VARCHAR(255) NOT NULL CHECK (role IN ('RESIDENT', 'EMPLOYEE', 'ADMIN')),
       is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
       email_verified BOOLEAN      NOT NULL DEFAULT FALSE,
       created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
       last_login_at  TIMESTAMPTZ
);