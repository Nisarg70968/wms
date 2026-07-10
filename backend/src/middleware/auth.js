const { verifyToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');

/**
 * Verifies the Bearer token and attaches { id, userTypeId, userTypeName, email }
 * to req.user. Does not hit the database - the payload is trusted from the
 * token issued at login.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('Authentication required', 401));
  }

  try {
    const payload = verifyToken(token);
    req.user = payload;
    return next();
  } catch (err) {
    return next(new AppError('Invalid or expired token', 401));
  }
}

/**
 * Restricts a route to one or more user_types.name values, e.g.
 * requireRole('Employee') or requireRole('Employee', 'Importer').
 * Must run after requireAuth.
 */
function requireRole(...allowedTypeNames) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedTypeNames.includes(req.user.userTypeName)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
