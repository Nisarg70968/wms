-- =============================================================================
-- Warehouse Management System (WMS)
-- Phase 2 : Roles Management
-- Target   : PostgreSQL 14+
-- Depends  : 01_login_identity.sql  (users, set_updated_at())
-- =============================================================================
-- Tables introduced in this phase (2) : roles, user_roles
--   M users <-> M roles   (resolved by user_roles)
--
-- roles.scope_type declares whether a role is system-wide or must be scoped to
-- a warehouse:
--   GLOBAL     -> acts everywhere (Super Admin, Expense Mgr, Transport Mgr, ...)
--   WAREHOUSE  -> must be attached to warehouse(s) via warehouse_user_roles
--                 (Warehouse Admin, Inward, Dispatch, LR, Importer, ...)
-- Note: set_updated_at() is defined once in Phase 1; run 01 before this file.
-- =============================================================================

BEGIN;

-- =============================================================================
-- ROLES
-- =============================================================================
CREATE TABLE IF NOT EXISTS roles (
    id             BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code           TEXT        NOT NULL,
    name           TEXT        NOT NULL,
    description    TEXT,
    scope_type     TEXT        NOT NULL DEFAULT 'GLOBAL',   -- GLOBAL | WAREHOUSE
    is_system_role BOOLEAN     NOT NULL DEFAULT FALSE,
    is_default     BOOLEAN     NOT NULL DEFAULT FALSE,
    priority       INTEGER     NOT NULL DEFAULT 0,

    is_active      BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by     BIGINT,
    updated_by     BIGINT,
    deleted_at     TIMESTAMPTZ,
    deleted_by     BIGINT,

    CONSTRAINT uq_roles_code UNIQUE (code),
    CONSTRAINT uq_roles_name UNIQUE (name),
    CONSTRAINT ck_roles_scope_type CHECK (scope_type IN ('GLOBAL','WAREHOUSE'))
);
COMMENT ON TABLE roles IS 'Named collections of permissions. scope_type = GLOBAL (system-wide) or WAREHOUSE (must be scoped to warehouses via warehouse_user_roles).';


-- =============================================================================
-- USER_ROLES   (user <-> role junction; same role on many users is allowed)
-- =============================================================================
CREATE TABLE IF NOT EXISTS user_roles (
    id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      BIGINT      NOT NULL,
    role_id      BIGINT      NOT NULL,

    assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_by  BIGINT,

    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   BIGINT,
    updated_by   BIGINT,
    deleted_at   TIMESTAMPTZ,
    deleted_by   BIGINT,

    CONSTRAINT fk_user_roles_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role
        FOREIGN KEY (role_id) REFERENCES roles (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role_id)
);
CREATE INDEX IF NOT EXISTS ix_user_roles_user_id ON user_roles (user_id);
CREATE INDEX IF NOT EXISTS ix_user_roles_role_id ON user_roles (role_id);
COMMENT ON TABLE user_roles IS 'Assignment of roles to users (many-to-many). The same role on many users = many rows sharing role_id.';


CREATE OR REPLACE TRIGGER trg_roles_updated_at      BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_user_roles_updated_at BEFORE UPDATE ON user_roles
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- End of Phase 2
-- =============================================================================
