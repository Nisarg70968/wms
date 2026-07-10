-- =============================================================================
-- Warehouse Management System (WMS)
-- Phase 5 : Transporters Management
-- Target   : PostgreSQL 14+
-- Depends  : 01 (countries, states, cities, users, set_updated_at()),
--            02 (user_roles)
-- =============================================================================
-- Tables introduced in this phase (3) : vehicle_types, transporters, vehicles
--
--   1 state        -> M transporters      (transporter located via geography)
--   1 transporter  -> M vehicles          ("owns")
--   1 vehicle_type -> M vehicles          ("has")
--
-- Transport Manager / Vehicle Manager are GLOBAL roles (they manage all
-- transporters/vehicles), so transporters carry no per-row role scope. If you
-- ever need transporter-scoped roles, add a transporter_user_roles junction
-- mirroring warehouse_user_roles.
-- Note: set_updated_at() is defined once in Phase 1; run 01 before this file.
-- =============================================================================

BEGIN;

-- =============================================================================
-- VEHICLE_TYPES   (Truck, Container, Trailer, Tempo, Reefer, ...)
-- =============================================================================
CREATE TABLE IF NOT EXISTS vehicle_types (
    id               BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name             TEXT        NOT NULL,
    description      TEXT,
    min_capacity     NUMERIC(12,2),
    max_capacity     NUMERIC(12,2),

    is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by       BIGINT,
    updated_by       BIGINT,
    deleted_at       TIMESTAMPTZ,
    deleted_by       BIGINT,

    CONSTRAINT ck_vehicle_types_capacity
        CHECK (min_capacity IS NULL OR max_capacity IS NULL OR max_capacity >= min_capacity)
);
COMMENT ON TABLE vehicle_types IS 'Categories of vehicles with their capacity range.';


-- =============================================================================
-- TRANSPORTERS   (carriers; located via geography)
-- =============================================================================
CREATE TABLE IF NOT EXISTS transporters (
    id                 BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id            BIGINT,                                                 -- optional login (transporter self-service portal, if ever enabled)
    code               TEXT        NOT NULL,
    name               TEXT        NOT NULL,
    company_name       TEXT,
    contact_person     TEXT,
    email              TEXT,
    phone              TEXT,
    alternate_phone    TEXT,
    website            TEXT,

    gst_number         TEXT,
    pan_number         TEXT,

    address            TEXT,
    country_id         BIGINT,
    state_id           BIGINT      NOT NULL,
    city_id            BIGINT,
    postal_code        TEXT,

    is_active          BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by         BIGINT,
    updated_by         BIGINT,
    deleted_at         TIMESTAMPTZ,
    deleted_by         BIGINT,

    CONSTRAINT fk_transporters_user
        FOREIGN KEY (user_id)    REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_transporters_country
        FOREIGN KEY (country_id) REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_transporters_state
        FOREIGN KEY (state_id)   REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_transporters_city
        FOREIGN KEY (city_id)    REFERENCES cities (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT uq_transporters_code    UNIQUE (code),
    CONSTRAINT uq_transporters_user_id UNIQUE (user_id)
);
CREATE INDEX IF NOT EXISTS ix_transporters_user_id    ON transporters (user_id);
CREATE INDEX IF NOT EXISTS ix_transporters_country_id ON transporters (country_id);
CREATE INDEX IF NOT EXISTS ix_transporters_state_id   ON transporters (state_id);
CREATE INDEX IF NOT EXISTS ix_transporters_city_id    ON transporters (city_id);
COMMENT ON TABLE transporters IS 'Carrier / logistics companies that own vehicles.';


-- =============================================================================
-- VEHICLES   (owned by a transporter, classified by a vehicle_type)
-- =============================================================================
CREATE TABLE IF NOT EXISTS vehicles (
    id                    BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transporter_id        BIGINT      NOT NULL,           -- "owns"
    vehicle_type_id       BIGINT      NOT NULL,           -- "has"
    registration_number   TEXT        NOT NULL,
    model                 TEXT,
    fuel_type             TEXT,

    insurance_number      TEXT,
    insurance_expiry      DATE,
    fitness_number        TEXT,
    fitness_expiry        DATE,
    permit_number         TEXT,
    permit_expiry         DATE,
    pollution_cert_number TEXT,
    pollution_cert_expiry DATE,

    is_active             BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by            BIGINT,
    updated_by            BIGINT,
    deleted_at            TIMESTAMPTZ,
    deleted_by            BIGINT,

    CONSTRAINT fk_vehicles_transporter
        FOREIGN KEY (transporter_id)  REFERENCES transporters (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_vehicles_vehicle_type
        FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_vehicles_registration UNIQUE (registration_number)
);
CREATE INDEX IF NOT EXISTS ix_vehicles_transporter_id  ON vehicles (transporter_id);
CREATE INDEX IF NOT EXISTS ix_vehicles_vehicle_type_id ON vehicles (vehicle_type_id);
COMMENT ON TABLE vehicles IS 'Individual vehicles owned by transporters, classified by vehicle type.';


CREATE OR REPLACE TRIGGER trg_vehicle_types_updated_at BEFORE UPDATE ON vehicle_types
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_transporters_updated_at  BEFORE UPDATE ON transporters
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_vehicles_updated_at      BEFORE UPDATE ON vehicles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- End of Phase 5
-- =============================================================================
