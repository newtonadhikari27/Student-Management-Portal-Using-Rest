/**
 * routes/studentRoutes.js
 * -----------------------
 * Maps URL paths to controller functions. Keeps server.js clean.
 *
 *   POST   /api/students        -> createStudent   (register a student)
 *   GET    /api/students        -> getAllStudents  (supports ?search=)
 *   GET    /api/students/stats  -> getStudentStats (dashboard summary)
 *   GET    /api/students/:id    -> getStudentById
 *   PUT    /api/students/:id    -> updateStudent
 *   DELETE /api/students/:id    -> deleteStudent
 */

const express = require('express');
const studentController = require('../controllers/studentController');

const router = express.Router();

// Same URL, different HTTP methods.
router.route('/')
  .post(studentController.createStudent)
  .get(studentController.getAllStudents);

// MUST be registered before "/:id", otherwise "stats" would be read as an ID.
router.get('/stats', studentController.getStudentStats);

// :id is a URL parameter, e.g. /api/students/3
router.route('/:id')
  .get(studentController.getStudentById)
  .put(studentController.updateStudent)
  .delete(studentController.deleteStudent);

module.exports = router;
