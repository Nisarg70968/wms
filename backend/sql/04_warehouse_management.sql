-- =============================================================================
-- Warehouse Management System (WMS)
-- Phase 4 : Warehouse Management
-- Target   : PostgreSQL 14+
-- Depends  : 01 (countries, states, cities, users, set_updated_at()),
--            02 (user_roles)
-- =============================================================================
-- Tables introduced in this phase (2) : warehouses, warehouse_user_roles
--
--   1 state                 -> M warehouses     (located via geography)
--   M user_roles <-> M warehouses               (who manages which warehouse,
--                        resolved by warehouse_user_roles)
--
-- warehouse_user_roles is the scope junction: it attaches a user+role (a row in
-- user_roles, e.g. "Ravi as WAREHOUSE_ADMIN" or "Priya as INWARD") to the
-- warehouse(s) they manage. Multiple rows per warehouse = multiple managers/
-- admins; the same user_role across rows = one person over many warehouses.
-- Use it for every WAREHOUSE-scoped role (Admin, Inward, Dispatch, LR, Importer).
-- Note: set_updated_at() is defined once in Phase 1; run 01 before this file.
-- =============================================================================

BEGIN;

-- =============================================================================
-- WAREHOUSES
-- =============================================================================
CREATE TABLE IF NOT EXISTS warehouses (
    id                BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code              TEXT        NOT NULL,
    name              TEXT        NOT NULL,
    warehouse_type    TEXT,                               -- OWNED, RENTED, BONDED, COLD_STORAGE ...

    -- geography / address
    country_id        BIGINT,
    state_id          BIGINT      NOT NULL,
    city_id           BIGINT,
    address           TEXT,
    postal_code       TEXT,
    google_map_url    TEXT,

    -- contact
    contact_person    TEXT,
    phone             TEXT,
    email             TEXT,
    manager_user_id   BIGINT,

    -- capacity
    total_area        NUMERIC(15,2),

    -- operations
    operational_from  DATE,
    is_operational    BOOLEAN     NOT NULL DEFAULT TRUE,

    is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by        BIGINT,
    updated_by        BIGINT,
    deleted_at        TIMESTAMPTZ,
    deleted_by        BIGINT,

    CONSTRAINT fk_warehouses_country
        FOREIGN KEY (country_id)      REFERENCES countries (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_state
        FOREIGN KEY (state_id)        REFERENCES states (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_warehouses_city
        FOREIGN KEY (city_id)         REFERENCES cities (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_warehouses_manager
        FOREIGN KEY (manager_user_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT uq_warehouses_code UNIQUE (code)
);
CREATE INDEX IF NOT EXISTS ix_warehouses_country_id ON warehouses (country_id);
CREATE INDEX IF NOT EXISTS ix_warehouses_state_id   ON warehouses (state_id);
CREATE INDEX IF NOT EXISTS ix_warehouses_city_id    ON warehouses (city_id);
CREATE INDEX IF NOT EXISTS ix_warehouses_manager    ON warehouses (manager_user_id);
COMMENT ON TABLE warehouses IS 'Physical warehouse locations positioned within the geography hierarchy.';


-- =============================================================================
-- WAREHOUSE_USER_ROLES   (scope junction: who manages which warehouse)
--   warehouse (M) <-> (M) user_roles
--   many rows per warehouse   = many admins/managers on that warehouse
--   same user_role many rows  = one person managing many warehouses
-- =============================================================================
CREATE TABLE IF NOT EXISTS warehouse_user_roles (
    id            BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    warehouse_id  BIGINT      NOT NULL,
    user_role_id  BIGINT      NOT NULL,   -- the user+role (from user_roles) assigned to this warehouse

    assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_by   BIGINT,

    is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by    BIGINT,
    updated_by    BIGINT,
    deleted_at    TIMESTAMPTZ,
    deleted_by    BIGINT,

    CONSTRAINT fk_warehouse_user_roles_warehouse
        FOREIGN KEY (warehouse_id) REFERENCES warehouses (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_warehouse_user_roles_user_role
        FOREIGN KEY (user_role_id) REFERENCES user_roles (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT uq_warehouse_user_roles UNIQUE (warehouse_id, user_role_id)
);
CREATE INDEX IF NOT EXISTS ix_warehouse_user_roles_warehouse ON warehouse_user_roles (warehouse_id);
CREATE INDEX IF NOT EXISTS ix_warehouse_user_roles_user_role ON warehouse_user_roles (user_role_id);
COMMENT ON TABLE warehouse_user_roles IS 'Scopes a user-role to the warehouse(s) it manages. Many rows per warehouse = many admins/managers; same user_role across rows = one person over many warehouses.';


CREATE OR REPLACE TRIGGER trg_warehouses_updated_at           BEFORE UPDATE ON warehouses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_warehouse_user_roles_updated_at BEFORE UPDATE ON warehouse_user_roles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- End of Phase 4
-- =============================================================================
