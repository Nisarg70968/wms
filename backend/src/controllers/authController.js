const db = require('../db/pool');
const { hashPassword, comparePassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// Maps a user_types.name to the profile table that holds the "login as" details.
const PROFILE_TABLE_BY_TYPE = {
  Employee: 'employees',
  Importer: 'importers',
  'Marketing Agent': 'marketing_agents',
};

async function loadProfile(userTypeName, userId) {
  const table = PROFILE_TABLE_BY_TYPE[userTypeName];
  if (!table) return null;
  const { rows } = await db.query(
    `SELECT * FROM ${table} WHERE user_id = $1 AND deleted_at IS NULL`,
    [userId]
  );
  return rows[0] || null;
}

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  const { rows } = await db.query(
    `SELECT u.id, u.email, u.password_hash, u.is_active, u.must_change_password,
            ut.id AS user_type_id, ut.name AS user_type_name
     FROM users u
     JOIN user_types ut ON ut.id = u.user_type_id
     WHERE u.email = $1 AND u.deleted_at IS NULL`,
    [email.toLowerCase().trim()]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.is_active) {
    throw new AppError('This account has been deactivated', 403);
  }

  const validPassword = await comparePassword(password, user.password_hash);
  if (!validPassword) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    userTypeId: user.user_type_id,
    userTypeName: user.user_type_name,
  });

  const profile = await loadProfile(user.user_type_name, user.id);

  res.json({
    success: true,
    data: {
      token,
      mustChangePassword: user.must_change_password,
      user: {
        id: user.id,
        email: user.email,
        userType: user.user_type_name,
      },
      profile,
    },
  });
});

const me = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT u.id, u.email, u.phone, u.is_email_verified, u.is_phone_verified,
            u.must_change_password, ut.name AS user_type_name
     FROM users u
     JOIN user_types ut ON ut.id = u.user_type_id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [req.user.id]
  );
  const user = rows[0];
  if (!user) throw new AppError('User not found', 404);

  const profile = await loadProfile(user.user_type_name, user.id);

  res.json({ success: true, data: { user, profile } });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw new AppError('Current and new password are required', 400);
  }
  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters', 400);
  }

  const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (!user) throw new AppError('User not found', 404);

  const valid = await comparePassword(currentPassword, user.password_hash);
  if (!valid) throw new AppError('Current password is incorrect', 401);

  const newHash = await hashPassword(newPassword);
  await db.query(
    `UPDATE users
     SET password_hash = $1, password_changed_at = now(), must_change_password = FALSE
     WHERE id = $2`,
    [newHash, req.user.id]
  );

  res.json({ success: true, message: 'Password updated successfully' });
});

module.exports = { login, me, changePassword, loadProfile, PROFILE_TABLE_BY_TYPE };
