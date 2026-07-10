const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// Postgres error codes we want to translate into friendly messages
const PG_ERROR_MESSAGES = {
  '23505': 'A record with these details already exists.', // unique_violation
  '23503': 'This action references a record that does not exist.', // foreign_key_violation
  '23502': 'A required field is missing.', // not_null_violation
  '22P02': 'Invalid input format.', // invalid_text_representation
};

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err.code && PG_ERROR_MESSAGES[err.code]) {
    statusCode = 409;
    message = PG_ERROR_MESSAGES[err.code];
    details = process.env.NODE_ENV === 'development' ? err.detail : undefined;
  }

  if (process.env.NODE_ENV === 'development' && !err.isOperational) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details,
  });
}

module.exports = { notFound, errorHandler };
