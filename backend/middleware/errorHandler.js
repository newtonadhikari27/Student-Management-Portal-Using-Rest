/**
 * middleware/errorHandler.js
 * --------------------------
 * Central error handling, so EVERY error - from any route - is
 * returned in the same JSON shape:
 *
 *   { "success": false, "message": "..." }
 */

/**
 * Runs when a request does not match any route.
 * Must be registered AFTER all real routes in server.js.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/**
 * Express error-handling middleware.
 * Express recognises this 4-parameter signature and sends every
 * error that reaches a controller's catch-block (via next(error))
 * into this function.
 */
function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  // Log the error on the server for debugging.
  console.error(`[ERROR] ${error.code || ''} ${error.message}`);

  // Friendly messages for the most common database problems.
  switch (error.code) {
    case 'ER_DUP_ENTRY':
      return res.status(409).json({
        success: false,
        message: 'A record with the same unique value already exists (duplicate email).'
      });

    case 'ER_ACCESS_DENIED_ERROR':
      return res.status(500).json({
        success: false,
        message: 'Database access denied. Check DB_USER and DB_PASSWORD in your .env file.'
      });

    case 'ER_BAD_DB_ERROR':
      return res.status(500).json({
        success: false,
        message: 'The database does not exist. Check DB_NAME in your .env file.'
      });

    case 'ER_NO_SUCH_TABLE':
      return res.status(500).json({
        success: false,
        message: 'The students table is missing. Run the database/schema.sql script first.'
      });

    case 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED':
      return res.status(500).json({
        success: false,
        message: 'MySQL requires a secure authentication handshake. Check the DB_SSL setting and your DB_* values in .env.'
      });

    case 'ECONNREFUSED':
    case 'ETIMEDOUT':
    case 'ENOTFOUND':
      return res.status(503).json({
        success: false,
        message: 'Cannot reach the MySQL database. Check DB_HOST / DB_PORT in .env and your internet connection.'
      });

    default:
      break;
  }

  // The request body contained invalid JSON.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in the request body.'
    });
  }

  // Anything else: generic server error.
  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
    detail: error.message // helpful while developing; harmless for this assignment
  });
}

module.exports = { notFoundHandler, errorHandler };
