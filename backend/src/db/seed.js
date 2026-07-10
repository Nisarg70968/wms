/**
 * Seeds the three user_types this schema expects, plus one admin employee
 * account so you have something to log in with immediately.
 *
 * Usage: npm run seed
 * Default admin login: admin@wms.local / Admin@12345 (CHANGE THIS after first login)
 */
const { pool, withTransaction } = require('./pool');
const { hashPassword } = require('../utils/password');

const USER_TYPES = [
  { name: 'Employee', description: 'Internal staff member' },
  { name: 'Importer', description: 'External importer organisation' },
  { name: 'Marketing Agent', description: 'Agent working on behalf of an importer' },
];

async function seedUserTypes() {
  for (const t of USER_TYPES) {
    await pool.query(
      `INSERT INTO user_types (name, description)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [t.name, t.description]
    );
  }
  console.log('user_types seeded');
}

async function seedAdminEmployee() {
  const email = 'admin@wms.local';
  const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing[0]) {
    console.log('Admin employee already exists, skipping.');
    return;
  }

  await withTransaction(async (client) => {
    const { rows: typeRows } = await client.query(
      `SELECT id FROM user_types WHERE name = 'Employee' LIMIT 1`
    );
    const passwordHash = await hashPassword('Admin@12345');

    const { rows: userRows } = await client.query(
      `INSERT INTO users (user_type_id, email, password_hash, must_change_password, is_email_verified)
       VALUES ($1, $2, $3, TRUE, TRUE) RETURNING id`,
      [typeRows[0].id, email, passwordHash]
    );

    await client.query(
      `INSERT INTO employees (user_id, employee_code, first_name, last_name, email, designation, department)
       VALUES ($1, 'EMP-0001', 'System', 'Administrator', $2, 'Administrator', 'Management')`,
      [userRows[0].id, email]
    );
  });

  console.log(`Admin employee created: ${email} / Admin@12345 (change this after first login)`);
}

const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Admin', description: 'Full system access', scope_type: 'GLOBAL', is_system_role: true, priority: 100 },
  { code: 'WAREHOUSE_ADMIN', name: 'Warehouse Admin', description: 'Manages a warehouse end-to-end', scope_type: 'WAREHOUSE', priority: 50 },
  { code: 'INWARD', name: 'Inward', description: 'Handles inbound stock at a warehouse', scope_type: 'WAREHOUSE', priority: 30 },
  { code: 'DISPATCH', name: 'Dispatch', description: 'Handles outbound stock at a warehouse', scope_type: 'WAREHOUSE', priority: 30 },
  { code: 'TRANSPORT_MANAGER', name: 'Transport Manager', description: 'Manages transporters and vehicles', scope_type: 'GLOBAL', priority: 40 },
];

async function seedRoles() {
  for (const r of ROLES) {
    await pool.query(
      `INSERT INTO roles (code, name, description, scope_type, is_system_role, priority)
       VALUES ($1, $2, $3, $4, COALESCE($5, FALSE), $6)
       ON CONFLICT (code) DO NOTHING`,
      [r.code, r.name, r.description, r.scope_type, r.is_system_role, r.priority]
    );
  }
  console.log('roles seeded');
}

const MODULES = [
  { name: 'Roles & Permissions', description: 'Access control administration', route: '/roles', sort_order: 1 },
  { name: 'Warehouses', description: 'Warehouse master data', route: '/warehouses', sort_order: 2 },
  { name: 'Transporters', description: 'Carrier and vehicle directory', route: '/transporters', sort_order: 3 },
];

const ACTIONS = [
  { name: 'VIEW', description: 'Read access', sort_order: 1 },
  { name: 'CREATE', description: 'Create new records', sort_order: 2 },
  { name: 'UPDATE', description: 'Modify existing records', sort_order: 3 },
  { name: 'DELETE', description: 'Remove records', sort_order: 4 },
];

// modules/permission_actions have no unique constraint on `name`, so ON
// CONFLICT DO NOTHING can't be used here — check existence explicitly to
// stay idempotent across repeat seed runs.
async function seedModulesAndActions() {
  for (const m of MODULES) {
    const { rows } = await pool.query('SELECT id FROM modules WHERE name = $1', [m.name]);
    if (rows[0]) continue;
    await pool.query(
      `INSERT INTO modules (name, description, route, sort_order) VALUES ($1, $2, $3, $4)`,
      [m.name, m.description, m.route, m.sort_order]
    );
  }
  console.log('modules seeded');

  for (const a of ACTIONS) {
    const { rows } = await pool.query('SELECT id FROM permission_actions WHERE name = $1', [a.name]);
    if (rows[0]) continue;
    await pool.query(
      `INSERT INTO permission_actions (name, description, sort_order) VALUES ($1, $2, $3)`,
      [a.name, a.description, a.sort_order]
    );
  }
  console.log('permission_actions seeded');
}

async function run() {
  await seedUserTypes();
  await seedAdminEmployee();
  await seedRoles();
  await seedModulesAndActions();
  await pool.end();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
