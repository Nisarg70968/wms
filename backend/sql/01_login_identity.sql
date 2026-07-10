-- =============================================================================
-- Warehouse Management System (WMS)
-- Phase 1 : Login Identity
-- Target   : PostgreSQL 14+
-- =============================================================================
-- Tables introduced in this phase (8) :
--   user_types, countries, states, cities,
--   users, employees, importers, marketing_agents
--
-- Run order : 01 -> 02 -> 03 -> 04 -> 05   (each phase builds on earlier ones)
-- The shared set_updated_at() trigger function is defined ONCE here, at the
-- beginning of Phase 1; phases 02-05 reuse it, so they must be run after 01.
--
-- Conventions
--   * Keys   : id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY
--   * Strings: TEXT (fixed-length CHAR kept only for ISO / currency codes)
--   * Audit  : created_at, updated_at, created_by, updated_by,
--              is_active, deleted_at, deleted_by (soft delete)
--   * created_by/updated_by/deleted_by hold a users.id but are not FK-constrained
--     (avoids the bootstrap/circular dependency on the users table itself).
--   * updated_at is auto-maintained by the set_updated_at() trigger.
-- =============================================================================

BEGIN;

-- Shared trigger function — defined ONCE here and reused by every phase.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;


-- =============================================================================
-- USER_TYPES   (1 user_type -> M users)
-- =============================================================================
CREATE TABLE IF NOT EXISTS user_types (
    id            BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          TEXT        NOT NULL,
    description   TEXT,

    is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by    BIGINT,
    updated_by    BIGINT,
    deleted_at    TIMESTAMPTZ,
    deleted_by    BIGINT
);
COMMENT ON TABLE user_types IS 'Categories of user accounts (Employee, Importer, Marketing Agent, ...).';


-- =============================================================================
-- COUNTRIES -> STATES -> CITIES   (shared geography hierarchy)
-- =============================================================================
CREATE TABLE IF NOT EXISTS countries (
    id             BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    iso_code2      CHAR(2),
    iso_code3      CHAR(3),
    name           TEXT        NOT NULL,
    currency_code  CHAR(3),

    is_active      BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by     BIGINT,
    updated_by     BIGINT,
    deleted_at     TIMESTAMPTZ,
    deleted_by     BIGINT,

    CONSTRAINT uq_countries_name UNIQUE (name),
    CONSTRAINT uq_countries_iso2 UNIQUE (iso_code2),
    CONSTRAINT uq_countries_iso3 UNIQUE (iso_code3)
);
COMMENT ON TABLE countries IS 'Top level of the geography hierarchy.';


CREATE TABLE IF NOT EXISTS states (
    id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_id   BIGINT      NOT NULL,
    code         TEXT,
    name         TEXT        NOT NULL,

    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   BIGINT,
    updated_by   BIGINT,
    deleted_at   TIMESTAMPTZ,
    deleted_by   BIGINT,

    CONSTRAINT fk_states_country
        FOREIGN KEY (country_id) REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_states_country_name UNIQUE (country_id, name)
);
CREATE INDEX IF NOT EXISTS ix_states_country_id ON states (country_id);
COMMENT ON TABLE states IS 'States / provinces belonging to a country.';


CREATE TABLE IF NOT EXISTS cities (
    id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    state_id     BIGINT      NOT NULL,
    name         TEXT        NOT NULL,

    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   BIGINT,
    updated_by   BIGINT,
    deleted_at   TIMESTAMPTZ,
    deleted_by   BIGINT,

    CONSTRAINT fk_cities_state
        FOREIGN KEY (state_id) REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_cities_state_name UNIQUE (state_id, name)
);
CREATE INDEX IF NOT EXISTS ix_cities_state_id ON cities (state_id);
COMMENT ON TABLE cities IS 'Cities belonging to a state.';


-- =============================================================================
-- USERS   (central login account; 1 user_type -> M users)
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
    id                    BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_type_id          BIGINT      NOT NULL,
    email                 TEXT        NOT NULL,
    phone                 TEXT,
    password_hash         TEXT        NOT NULL,
    password_salt         TEXT,
    password_changed_at   TIMESTAMPTZ,
    must_change_password  BOOLEAN     NOT NULL DEFAULT FALSE,

    profile_image         TEXT,

    is_email_verified     BOOLEAN     NOT NULL DEFAULT FALSE,
    email_verified_at     TIMESTAMPTZ,
    is_phone_verified     BOOLEAN     NOT NULL DEFAULT FALSE,
    phone_verified_at     TIMESTAMPTZ,

    is_active             BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by            BIGINT,
    updated_by            BIGINT,
    deleted_at            TIMESTAMPTZ,
    deleted_by            BIGINT,

    CONSTRAINT fk_users_user_type
        FOREIGN KEY (user_type_id) REFERENCES user_types (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_users_email UNIQUE (email)
);
CREATE INDEX IF NOT EXISTS ix_users_user_type_id ON users (user_type_id);
CREATE INDEX IF NOT EXISTS ix_users_email        ON users (email);
COMMENT ON TABLE users IS 'Central authentication account; every profile logs in as one user.';


-- =============================================================================
-- EMPLOYEES   (1 user -> 1 employee "login as"; located via geography)
-- =============================================================================
CREATE TABLE IF NOT EXISTS employees (
    id                BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           BIGINT      NOT NULL,
    employee_code     TEXT        NOT NULL,

    first_name        TEXT        NOT NULL,
    last_name         TEXT,

    gender            TEXT,
    date_of_birth     DATE,
    email             TEXT,
    phone             TEXT,
    alternate_phone   TEXT,

    designation       TEXT,
    department        TEXT,
    date_of_joining   DATE,
    date_of_leaving   DATE,

    address           TEXT,

    country_id        BIGINT,
    state_id          BIGINT,
    city_id           BIGINT,
    postal_code       TEXT,

    is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by        BIGINT,
    updated_by        BIGINT,
    deleted_at        TIMESTAMPTZ,
    deleted_by        BIGINT,

    CONSTRAINT fk_employees_user
        FOREIGN KEY (user_id)    REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_employees_country
        FOREIGN KEY (country_id) REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_employees_state
        FOREIGN KEY (state_id)   REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_employees_city
        FOREIGN KEY (city_id)    REFERENCES cities (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT uq_employees_user_id UNIQUE (user_id),
    CONSTRAINT uq_employees_code    UNIQUE (employee_code),
    CONSTRAINT ck_employees_gender  CHECK (gender IS NULL OR gender IN ('MALE','FEMALE','OTHER')),
    CONSTRAINT ck_employees_leaving CHECK (date_of_leaving IS NULL OR date_of_joining IS NULL OR date_of_leaving >= date_of_joining)
);
CREATE INDEX IF NOT EXISTS ix_employees_user_id    ON employees (user_id);
CREATE INDEX IF NOT EXISTS ix_employees_state_id   ON employees (state_id);
CREATE INDEX IF NOT EXISTS ix_employees_city_id    ON employees (city_id);
CREATE INDEX IF NOT EXISTS ix_employees_country_id ON employees (country_id);
COMMENT ON TABLE employees IS 'Internal staff login profile, located through the geography hierarchy.';


-- =============================================================================
-- IMPORTERS   (1 user -> 1 importer "login as"; 1 importer -> M agents)
-- =============================================================================
CREATE TABLE IF NOT EXISTS importers (
    id                 BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id            BIGINT      NOT NULL,

    company_name       TEXT        NOT NULL,
    legal_name         TEXT,
    contact_person     TEXT,
    email              TEXT,
    phone              TEXT,
    alternate_phone    TEXT,
    website            TEXT,

    tax_id             TEXT,
    gst_number         TEXT,
    pan_number         TEXT,

    address            TEXT,
    country_id         BIGINT,
    state_id           BIGINT,
    city_id            BIGINT,
    postal_code        TEXT,

    is_active          BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by         BIGINT,
    updated_by         BIGINT,
    deleted_at         TIMESTAMPTZ,
    deleted_by         BIGINT,

    CONSTRAINT fk_importers_user
        FOREIGN KEY (user_id)    REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_importers_country
        FOREIGN KEY (country_id) REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_importers_state
        FOREIGN KEY (state_id)   REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_importers_city
        FOREIGN KEY (city_id)    REFERENCES cities (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT uq_importers_user_id UNIQUE (user_id)
);
CREATE INDEX IF NOT EXISTS ix_importers_user_id    ON importers (user_id);
CREATE INDEX IF NOT EXISTS ix_importers_country_id ON importers (country_id);
CREATE INDEX IF NOT EXISTS ix_importers_state_id   ON importers (state_id);
CREATE INDEX IF NOT EXISTS ix_importers_city_id    ON importers (city_id);
COMMENT ON TABLE importers IS 'External importer organisation login profile.';


-- =============================================================================
-- MARKETING_AGENTS   (1 user -> 1 agent "login as"; belongs to 1 importer)
-- =============================================================================
CREATE TABLE IF NOT EXISTS marketing_agents (
    id                BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           BIGINT      NOT NULL,
    importer_id       BIGINT      NOT NULL,
    agent_code        TEXT        NOT NULL,

    first_name        TEXT        NOT NULL,
    last_name         TEXT,
    gender            TEXT,
    email             TEXT,
    phone             TEXT,
    alternate_phone   TEXT,

    address           TEXT,
    country_id        BIGINT,
    state_id          BIGINT,
    city_id           BIGINT,
    postal_code       TEXT,

    marketing_area    JSONB,

    is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by        BIGINT,
    updated_by        BIGINT,
    deleted_at        TIMESTAMPTZ,
    deleted_by        BIGINT,

    CONSTRAINT fk_marketing_agents_user
        FOREIGN KEY (user_id)     REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_marketing_agents_importer
        FOREIGN KEY (importer_id) REFERENCES importers (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_marketing_agents_country
        FOREIGN KEY (country_id)  REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_marketing_agents_state
        FOREIGN KEY (state_id)    REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_marketing_agents_city
        FOREIGN KEY (city_id)     REFERENCES cities (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT uq_marketing_agents_user_id UNIQUE (user_id),
    CONSTRAINT uq_marketing_agents_code    UNIQUE (agent_code),
    CONSTRAINT ck_marketing_agents_gender  CHECK (gender IS NULL OR gender IN ('MALE','FEMALE','OTHER'))
);
CREATE INDEX IF NOT EXISTS ix_marketing_agents_user_id     ON marketing_agents (user_id);
CREATE INDEX IF NOT EXISTS ix_marketing_agents_importer_id ON marketing_agents (importer_id);
CREATE INDEX IF NOT EXISTS ix_marketing_agents_state_id    ON marketing_agents (state_id);
CREATE INDEX IF NOT EXISTS ix_marketing_agents_city_id     ON marketing_agents (city_id);
COMMENT ON TABLE marketing_agents IS 'Marketing agent login profile belonging to an importer.';


-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_user_types_updated_at       BEFORE UPDATE ON user_types
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_countries_updated_at        BEFORE UPDATE ON countries
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_states_updated_at           BEFORE UPDATE ON states
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_cities_updated_at           BEFORE UPDATE ON cities
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_users_updated_at            BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_employees_updated_at        BEFORE UPDATE ON employees
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_importers_updated_at        BEFORE UPDATE ON importers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_marketing_agents_updated_at BEFORE UPDATE ON marketing_agents
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- End of Phase 1
-- =============================================================================
