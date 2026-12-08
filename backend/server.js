require('dotenv').config(); // loads .env into process.env - keep this line first

const path = require('path');
const express = require('express');
const cors = require('cors');

const studentRoutes = require('./routes/studentRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { testConnection } = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

/* ------------------------- global middleware ------------------------- */

// Allow requests from other origins (needed when the frontend is served
// separately, e.g. via VS Code Live Server on another port).
app.use(cors());

// Parse JSON request bodies so req.body works.
app.use(express.json());

// Tiny request logger - handy for learning and debugging.
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()}  ${req.method} ${req.originalUrl}`);
  next();
});

// Serve the frontend portal (index.html, style.css, script.js) from this
// same server. The API itself does NOT depend on these files in any way.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

/* ------------------------------ routes ------------------------------- */

// Health-check endpoint: reports that the API is up and whether the
// MySQL database is reachable right now.
app.get('/api/health', async (req, res) => {
  try {
    await testConnection();
    return res.status(200).json({
      success: true,
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      status: 'server-running-database-unreachable',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// All five student CRUD endpoints (plus the optional ?search= filter).
app.use('/api/students', studentRoutes);

/* --------------------------- error handlers -------------------------- */

// 404 for requests that match no route (registered after real routes).
app.use(notFoundHandler);

// Central error handler (always registered last).
app.use(errorHandler);

/* ---------------------------- start server --------------------------- */

app.listen(PORT, () => {
  console.log('======================================================');
  console.log('  Student Management Portal - backend is running');
  console.log(`  Portal URL : http://localhost:${PORT}`);
  console.log(`  API base   : http://localhost:${PORT}/api`);
  console.log(`  Health     : http://localhost:${PORT}/api/health`);
  console.log('======================================================');

  // Verify the database immediately and print a clear, helpful message.
  testConnection()
    .then(() => console.log('Database connection verified: connected to MySQL.'))
    .catch(() => {
      console.log('WARNING: could not connect to MySQL.');
      console.log('  - Check the DB_* values in your .env file.');
      console.log('  - The server still runs, but /api/students will return errors');
      console.log('    until the database is reachable.');
    });
});
