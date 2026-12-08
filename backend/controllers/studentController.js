/**
 * controllers/studentController.js
 * --------------------------------
 * All business logic for the student REST API endpoints.
 *
 * Rules followed here:
 *  - Every SQL query uses PARAMETERIZED placeholders (?) so SQL
 *    injection is impossible.
 *  - Every response uses the same JSON shape:
 *      success : true/false
 *      message : human-readable text
 *      data    : the student row(s), when available
 *  - Appropriate HTTP status codes are used:
 *      200 OK, 201 Created, 400 Bad Request,
 *      404 Not Found, 409 Conflict, 5xx Server Error
 *
 * Student fields:
 *   Required : roll_number (unique), full_name, email (unique), gender
 *   Optional : date_of_birth, phone, course, department, semester, address
 */

const { pool } = require('../config/db');

/* ==================== validation helpers ==================== */

const VALID_GENDERS = ['Male', 'Female', 'Other'];

/** Simple email format check: some text @ some text . some text */
function isValidEmail(email) {
  return /^\S+@\S+\.\S+$/.test(email);
}

/** Phone: 6-20 chars, digits/spaces/plus/minus/brackets only. */
function isValidPhone(phone) {
  return /^[0-9+\-\s()]{6,20}$/.test(phone);
}

/** Date of birth: must be YYYY-MM-DD, a real date, and not in the future. */
function isValidDateOfBirth(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() <= Date.now();
}

/** Normalises an optional date field: empty -> null, else the YYYY-MM-DD string. */
function normalizeDate(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Validates a request body against our field rules.
 * isPartial = false -> for POST  : required fields must all be present.
 * isPartial = true  -> for PUT   : only the provided fields are checked,
 *                                  but at least one field must be present.
 * Returns an array of error messages (empty array = valid).
 */
function validateStudentData(body, isPartial = false) {
  const errors = [];

  // --- roll_number (required, unique index is in the database) ---
  if (body.roll_number === undefined) {
    if (!isPartial) errors.push('roll_number is required.');
  } else if (typeof body.roll_number !== 'string' || body.roll_number.trim().length === 0) {
    errors.push('roll_number must be a non-empty string.');
  } else if (body.roll_number.trim().length > 20) {
    errors.push('roll_number must be 20 characters or less.');
  }

  // --- full_name ---
  if (body.full_name === undefined) {
    if (!isPartial) errors.push('full_name is required.');
  } else if (typeof body.full_name !== 'string' || body.full_name.trim().length === 0) {
    errors.push('full_name must be a non-empty string.');
  } else if (body.full_name.trim().length > 100) {
    errors.push('full_name must be 100 characters or less.');
  }

  // --- gender ---
  if (body.gender === undefined) {
    if (!isPartial) errors.push('gender is required (Male, Female or Other).');
  } else if (body.gender !== null) {
    if (typeof body.gender !== 'string' || !VALID_GENDERS.includes(body.gender.trim())) {
      errors.push('gender must be one of: Male, Female, Other.');
    }
  }

  // --- email ---
  if (body.email === undefined) {
    if (!isPartial) errors.push('email is required.');
  } else if (typeof body.email !== 'string' || body.email.trim().length === 0) {
    errors.push('email must be a non-empty string.');
  } else if (body.email.trim().length > 100) {
    errors.push('email must be 100 characters or less.');
  } else if (!isValidEmail(body.email.trim())) {
    errors.push('email must be a valid email address, e.g. student@example.com.');
  }

  // --- date_of_birth (optional) ---
  if (body.date_of_birth !== undefined && body.date_of_birth !== null) {
    const value = String(body.date_of_birth).trim();
    if (value !== '' && !isValidDateOfBirth(value)) {
      errors.push('date_of_birth must be a valid date (YYYY-MM-DD) and not in the future.');
    }
  }

  // --- phone (optional) ---
  if (body.phone !== undefined && body.phone !== null && String(body.phone).trim() !== '') {
    if (!isValidPhone(String(body.phone).trim())) {
      errors.push('phone must be 6-20 characters. Only digits, spaces and + - ( ) are allowed.');
    }
  }

  // --- course (optional) ---
  if (body.course !== undefined && body.course !== null && String(body.course).trim() !== '') {
    if (String(body.course).trim().length > 100) {
      errors.push('course must be 100 characters or less.');
    }
  }

  // --- department (optional) ---
  if (body.department !== undefined && body.department !== null && String(body.department).trim() !== '') {
    if (String(body.department).trim().length > 100) {
      errors.push('department must be 100 characters or less.');
    }
  }

  // --- semester (optional) ---
  if (body.semester !== undefined && body.semester !== null) {
    const raw = String(body.semester).trim();
    if (raw !== '') {
      const semester = Number(raw);
      if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        errors.push('semester must be a whole number between 1 and 8.');
      }
    }
  }

  // --- address (optional) ---
  if (body.address !== undefined && body.address !== null && String(body.address).trim() !== '') {
    if (String(body.address).trim().length > 500) {
      errors.push('address must be 500 characters or less.');
    }
  }

  // For PUT, make sure at least one known field was sent.
  if (isPartial) {
    const knownFields = ['roll_number', 'full_name', 'email', 'gender', 'date_of_birth',
      'phone', 'course', 'department', 'semester', 'address'];
    const provided = knownFields.filter((field) => body[field] !== undefined);
    if (provided.length === 0) {
      errors.push('Provide at least one field to update.');
    }
  }

  return errors;
}

/** Converts a raw URL parameter into a positive integer, or null. */
function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

/**
 * Turns a MySQL duplicate-key error into a friendly message.
 * The raw message looks like:  Duplicate entry 'CS001' for key 'students.roll_number'
 */
function duplicateMessage(error) {
  const raw = String(error.message || '');
  if (raw.includes('roll_number')) {
    return 'A student with this roll number already exists. Roll number must be unique.';
  }
  return 'A student with this email already exists. Email must be unique.';
}

/* ==================== controller functions ==================== */

/**
 * POST /api/students
 * Registers a new student. Duplicate emails AND duplicate roll numbers
 * are blocked by UNIQUE constraints in MySQL (ER_DUP_ENTRY) and answered
 * here with HTTP 409 Conflict.
 */
async function createStudent(req, res, next) {
  try {
    const errors = validateStudentData(req.body || {}, false);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed.', errors });
    }

    // Normalise the incoming values before they touch the database.
    const rollNumber = req.body.roll_number.trim().toUpperCase(); // stored uppercase for reliable uniqueness
    const fullName = req.body.full_name.trim();
    const gender = req.body.gender.trim();
    const email = req.body.email.trim().toLowerCase(); // stored lowercase so duplicates are caught reliably
    const dateOfBirth = normalizeDate(req.body.date_of_birth);
    const phone = req.body.phone ? String(req.body.phone).trim() : null;
    const course = req.body.course ? String(req.body.course).trim() : null;
    const department = req.body.department ? String(req.body.department).trim() : null;
    const semesterRaw = req.body.semester !== undefined && req.body.semester !== null
      ? String(req.body.semester).trim() : '';
    const semester = semesterRaw === '' ? null : Number(semesterRaw);
    const address = req.body.address ? String(req.body.address).trim() : null;

    // Parameterized INSERT - the ? placeholders receive the values safely.
    const sql = `
      INSERT INTO students
        (roll_number, full_name, gender, email, date_of_birth, phone, course, department, semester, address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(sql, [
      rollNumber, fullName, gender, email, dateOfBirth, phone, course, department, semester, address
    ]);

    // Read the freshly created row so the response includes id and created_at.
    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Student registered successfully.',
      data: rows[0]
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: duplicateMessage(error) });
    }
    next(error); // any other error goes to the central error handler
  }
}

/**
 * GET /api/students
 * Returns all registered students, newest first.
 * Optional query parameter: ?search=term filters by full_name, email,
 * roll_number, course OR department (case-insensitive partial match,
 * always through parameterized queries).
 */
async function getAllStudents(req, res, next) {
  try {
    let sql = 'SELECT * FROM students';
    const params = [];

    // Optional search filter from the portal's search box.
    const search = (req.query.search || '').toString().trim().slice(0, 100);
    if (search !== '') {
      sql += ` WHERE full_name LIKE ?
               OR email LIKE ?
               OR roll_number LIKE ?
               OR course LIKE ?
               OR department LIKE ?`;
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }

    sql += ' ORDER BY created_at DESC, id DESC';

    const [rows] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      message: `Fetched ${rows.length} student(s) successfully.`,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/students/stats
 * Small statistics summary for the portal dashboard cards.
 * NOTE: this route must be registered before GET /:id, otherwise
 * "stats" would be treated as an ID.
 */
async function getStudentStats(req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        COUNT(*)                    AS total_students,
        COUNT(DISTINCT course)      AS unique_courses,
        COUNT(DISTINCT department)  AS unique_departments,
        MAX(created_at)             AS latest_registration
      FROM students
    `);

    return res.status(200).json({
      success: true,
      message: 'Statistics fetched successfully.',
      data: rows[0]
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/students/:id
 * Returns one student. 404 if the ID does not exist.
 */
async function getStudentById(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID. The ID must be a positive whole number.'
      });
    }

    const [rows] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Student with ID ${id} was not found.`
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Student fetched successfully.',
      data: rows[0]
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/students/:id
 * Updates a student. The portal sends the complete form, but this
 * endpoint also accepts partial updates: only the provided fields are
 * changed, omitted fields keep their current values.
 * Returns the complete updated student.
 */
async function updateStudent(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID. The ID must be a positive whole number.'
      });
    }

    const errors = validateStudentData(req.body || {}, true);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed.', errors });
    }

    // Build the UPDATE statement dynamically, but ONLY from the known
    // fields present in the body. Values always go through ? placeholders.
    const allowedFields = ['roll_number', 'full_name', 'email', 'gender', 'date_of_birth',
      'phone', 'course', 'department', 'semester', 'address'];
    const setParts = [];
    const values = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        let value = req.body[field];
        if (typeof value === 'string') value = value.trim();
        if (value === '') value = null; // empty string means "clear this field"
        if (field === 'email' && value !== null) value = String(value).toLowerCase();
        if (field === 'roll_number' && value !== null) value = String(value).toUpperCase();
        if (field === 'semester' && value !== null) value = Number(value);
        setParts.push(`${field} = ?`);
        values.push(value);
      }
    }

    values.push(id); // one more ? placeholder for the WHERE clause

    const sql = `UPDATE students SET ${setParts.join(', ')} WHERE id = ?`;
    const [result] = await pool.query(sql, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: `Student with ID ${id} was not found.`
      });
    }

    // Return the complete, updated student record.
    const [rows] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [id]);

    return res.status(200).json({
      success: true,
      message: 'Student updated successfully.',
      data: rows[0]
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: duplicateMessage(error) });
    }
    next(error);
  }
}

/**
 * DELETE /api/students/:id
 * Deletes one student. 404 if the ID does not exist.
 */
async function deleteStudent(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student ID. The ID must be a positive whole number.'
      });
    }

    const [result] = await pool.query('DELETE FROM students WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: `Student with ID ${id} was not found.`
      });
    }

    return res.status(200).json({
      success: true,
      message: `Student with ID ${id} was deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createStudent,
  getAllStudents,
  getStudentStats,
  getStudentById,
  updateStudent,
  deleteStudent
};
