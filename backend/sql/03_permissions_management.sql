
-- =============================================================================
-- Warehouse Management System (WMS)
-- Phase 3 : Permissions Management
-- Target   : PostgreSQL 14+
-- Depends  : 02_roles_management.sql (roles), 01 (set_updated_at())
-- =============================================================================
-- Tables introduced in this phase (4) :
--   modules, permission_actions, permissions, role_permissions
--
--   1 module            -> M permissions
--   1 permission_action -> M permissions
--   M roles <-> M permissions   (resolved by role_permissions)
-- Note: set_updated_at() is defined once in Phase 1; run 01 before this file.
-- =============================================================================

BEGIN;

-- =============================================================================
-- MODULES   (functional areas; self-referencing tree for sub-modules)
-- =============================================================================
CREATE TABLE IF NOT EXISTS modules (
    id                BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    parent_module_id  BIGINT,
    name              TEXT        NOT NULL,
    description       TEXT,
    route             TEXT,
    icon              TEXT,
    sort_order        INTEGER     NOT NULL DEFAULT 0,

    is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by        BIGINT,
    updated_by        BIGINT,
    deleted_at        TIMESTAMPTZ,
    deleted_by        BIGINT,

    CONSTRAINT fk_modules_parent
        FOREIGN KEY (parent_module_id) REFERENCES modules (id)
        ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_modules_parent_id ON modules (parent_module_id);
COMMENT ON TABLE modules IS 'Functional areas that permissions apply to; may be nested via parent_module_id.';


-- =============================================================================
-- PERMISSION_ACTIONS   (CREATE, READ, UPDATE, DELETE, EXPORT, APPROVE, ...)
-- =============================================================================
CREATE TABLE IF NOT EXISTS permission_actions (
    id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         TEXT        NOT NULL,
    description  TEXT,
    sort_order   INTEGER     NOT NULL DEFAULT 0,

    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   BIGINT,
    updated_by   BIGINT,
    deleted_at   TIMESTAMPTZ,
    deleted_by   BIGINT
);
COMMENT ON TABLE permission_actions IS 'The set of actions a permission can grant.';


-- =============================================================================
-- PERMISSIONS   (one action on one module)
-- =============================================================================
CREATE TABLE IF NOT EXISTS permissions (
    id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    module_id    BIGINT      NOT NULL,
    action_id    BIGINT      NOT NULL,
    name         TEXT        NOT NULL,
    description  TEXT,

    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   BIGINT,
    updated_by   BIGINT,
    deleted_at   TIMESTAMPTZ,
    deleted_by   BIGINT,

    CONSTRAINT fk_permissions_module
        FOREIGN KEY (module_id) REFERENCES modules (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_permissions_action
        FOREIGN KEY (action_id) REFERENCES permission_actions (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_permissions_module_action UNIQUE (module_id, action_id)
);
CREATE INDEX IF NOT EXISTS ix_permissions_module_id ON permissions (module_id);
CREATE INDEX IF NOT EXISTS ix_permissions_action_id ON permissions (action_id);
COMMENT ON TABLE permissions IS 'A single action applied to a single module; the atomic unit of access control.';


-- =============================================================================
-- ROLE_PERMISSIONS   (role <-> permission junction)
-- =============================================================================
CREATE TABLE IF NOT EXISTS role_permissions (
    id            BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_id       BIGINT      NOT NULL,
    permission_id BIGINT      NOT NULL,
    is_allowed    BOOLEAN     NOT NULL DEFAULT TRUE,
    granted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    granted_by    BIGINT,

    is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by    BIGINT,
    updated_by    BIGINT,
    deleted_at    TIMESTAMPTZ,
    deleted_by    BIGINT,

    CONSTRAINT fk_role_permissions_role
        FOREIGN KEY (role_id)       REFERENCES roles (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission
        FOREIGN KEY (permission_id) REFERENCES permissions (id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT uq_role_permissions UNIQUE (role_id, permission_id)
);
CREATE INDEX IF NOT EXISTS ix_role_permissions_role_id       ON role_permissions (role_id);
CREATE INDEX IF NOT EXISTS ix_role_permissions_permission_id ON role_permissions (permission_id);
COMMENT ON TABLE role_permissions IS 'Grants (or explicit denials) of permissions to roles.';


CREATE OR REPLACE TRIGGER trg_modules_updated_at            BEFORE UPDATE ON modules
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_permission_actions_updated_at BEFORE UPDATE ON permission_actions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_permissions_updated_at        BEFORE UPDATE ON permissions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE TRIGGER trg_role_permissions_updated_at   BEFORE UPDATE ON role_permissions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- End of Phase 3
-- =============================================================================
