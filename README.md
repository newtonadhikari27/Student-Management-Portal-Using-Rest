# Student Management Portal

A complete, beginner-friendly **Student Management Portal** built with **HTML/CSS/JavaScript** on the frontend and **Node.js + Express.js + MySQL** on the backend, developed as the **Week 3 assignment of the Codomax Full Stack Web Development Internship**.

Register students with an extended form (roll number, gender, date of birth, department, semester and more), browse them in a responsive table, search across name, email, roll number, course and department, view full details in a modal, export to CSV, edit and delete records - every operation goes through a real REST API and is stored in a cloud-hosted **MySQL database (FreeDB.tech)**. No mock data anywhere.

---

## Features

### Portal (frontend)
- Extended registration form in three sections:
  - **Personal Details:** Roll Number (unique), Full Name, Gender, Date of Birth
  - **Academic Details:** Course, Department (with suggestions), Semester (1-8)
  - **Contact Details:** Email, Phone Number, Address
- Dashboard statistics cards: total students, unique courses, departments, latest registration
- Responsive students table: ID, roll no, name, email, phone, course, department, semester
- **View** button opening a details modal with every field (including address and registration date)
- **Export CSV** button downloading exactly the list you currently see
- Edit any student directly in the form
- Delete with a confirmation dialog
- Live search across name, email, roll number, course and department (filtered inside MySQL)
- Success and error messages for every action
- API status indicator in the top bar
- Clean blue-and-white design, responsive on mobile

### REST API (backend)
- Full CRUD: create, read, update, delete
- Extra statistics endpoint: `GET /api/students/stats`
- Input validation with clear, field-level error messages (all 10 fields)
- Duplicate prevention for BOTH email and roll number (UNIQUE constraints + HTTP 409 responses)
- Optional `?search=` filter on the list endpoint (name, email, roll number, course, department)
- Parameterized SQL queries everywhere (SQL injection impossible)
- Consistent JSON responses and correct HTTP status codes
- Central error-handling middleware with beginner-friendly messages
- Health-check endpoint reporting API + MySQL status
- Secure credentials via `.env` (never committed)

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript (vanilla, `fetch()`) |
| Backend | Node.js (v18+), Express.js |
| Database | MySQL 8.0, cloud-hosted on [FreeDB.tech](https://freedb.tech) |
| Database driver | mysql2 (with connection pool) |
| Config | dotenv (environment variables) |
| Cross-origin | cors |
| API testing | Postman |
| Version control | Git & GitHub |

## Project Structure

```
student-management-portal/
├── frontend/
│   ├── index.html              # Portal page: form + table
│   ├── style.css               # Blue-and-white responsive styling
│   └── script.js               # All fetch() calls to the REST API
├── backend/
│   ├── config/
│   │   └── db.js               # MySQL connection pool + connection test
│   ├── controllers/
│   │   └── studentController.js # All CRUD logic and validation
│   ├── middleware/
│   │   └── errorHandler.js     # 404 handler + central error handler
│   ├── routes/
│   │   └── studentRoutes.js    # Maps URLs to controller functions
│   ├── server.js               # Express server: API + serves the portal
│   ├── .env                    # Your real credentials (NEVER committed)
│   ├── .env.example            # Template with placeholder values
│   └── package.json
├── database/
│   └── schema.sql              # Creates the database and students table
├── postman_collection.json     # Import into Postman - all requests ready
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js 18 or newer** - check with `node -v`
- **A FreeDB.tech account** - free, no credit card required
- **Postman** - for API testing (optional but recommended)
- **Git** - for GitHub submission

## Step 1 - Create a free MySQL database on FreeDB.tech

1. Go to <https://freedb.tech> and click **Start Free**.
2. Sign up and confirm your email (no credit card needed).
3. In the dashboard, create a new database (Free plan, pick a location). It runs **MySQL 8.0 on port 3306**.
4. Note the details shown in your dashboard:

   | Detail | Example value |
   | --- | --- |
   | Host | `sql.freedb.tech` |
   | Port | `3306` |
   | Username | `freedb_your_username` |
   | Password | *(shown in your dashboard)* |
   | Database name | `freedb_your_database_name` |

5. Remote connections are **allowed by default from any IP** - no firewall setup needed.
6. The dashboard also gives you **phpMyAdmin**, which you will use to create the table and verify records.

> The FreeDB free tier provides temporary databases (100 MB) that expire after about 30 days. If yours expires, create a new one and update your `.env`.

## Step 2 - Create the `students` table

1. In your FreeDB dashboard, open **phpMyAdmin** and select your database.
2. Open the **SQL** tab, paste the contents of [`database/schema.sql`](database/schema.sql) and press **Go**.
   - If the `CREATE DATABASE` line gives an error on FreeDB, that is expected: your database already exists. Remove the first two statements (`CREATE DATABASE` and `USE`) and run only the `CREATE TABLE` part.
3. You should now see a `students` table with the columns `id, roll_number, full_name, gender, email, date_of_birth, phone, course, department, semester, address, created_at`.

> **Already created the table earlier (with only the original 7 columns)?** Run only the **MIGRATION** block at the bottom of `schema.sql` - five `ALTER TABLE ... ADD COLUMN` statements that add `roll_number`, `gender`, `date_of_birth`, `department` and `semester` to the existing table without touching your data.

## Step 3 - Set up and run the backend

```bash
# 1. Go into the backend folder
cd backend

# 2. Install dependencies
npm install

# 3. Create your .env file from the template
#    (Windows: copy .env.example .env)
cp .env.example .env

# 4. Open .env and fill in YOUR FreeDB credentials from Step 1

# 5. Start the server
npm start        # or: npm run dev (auto-restart with nodemon)
```

Expected output:

```
======================================================
  Student Management Portal - backend is running
  Portal URL : http://localhost:3000
  API base   : http://localhost:3000/api
  Health     : http://localhost:3000/api/health
======================================================
Database connection verified: connected to MySQL.
```

## Step 4 - Open the portal (frontend)

**Option A - the easy way (recommended):** the backend already serves the portal. Just open

```
http://localhost:3000
```

You will see the registration form and the students table. Nothing else to configure - the frontend calls the API on the same origin (`/api`).

**Option B - running the frontend separately (as required by the assignment):**

1. Serve the `frontend/` folder with any static server, for example:
   - VS Code **Live Server** extension: right-click `frontend/index.html` -> "Open with Live Server" (usually port 5500), or
   - `npx serve frontend` (serves on port 3000 by default - use `npx serve frontend -l 5500` to avoid clashing with the backend).
2. Open `frontend/script.js` and change one line:

   ```js
   const API_BASE_URL = "http://localhost:3000/api";
   ```

3. Reload the page. The backend has **CORS enabled**, so the cross-origin calls are allowed.

The backend REST API works **independently of the frontend** - you can use it purely through Postman (see below), and the frontend keeps working no matter where it is hosted (just point `API_BASE_URL` at the API address).

## Environment Variables

All credentials live in `backend/.env` (never in the code, never on GitHub):

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Port the backend listens on | `3000` |
| `DB_HOST` | MySQL host from FreeDB | `sql.freedb.tech` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL username | `freedb_your_username` |
| `DB_PASSWORD` | MySQL password | *(your password)* |
| `DB_NAME` | Database name | `freedb_your_database_name` |
| `DB_SSL` | Optional TLS for the DB connection | `false` |

---

## REST API Documentation

Base URL: `http://localhost:3000/api`

| Method | Endpoint | Function | Success status |
| --- | --- | --- | --- |
| POST | `/api/students` | Register a student | 201 Created |
| GET | `/api/students` | Retrieve all students (`?search=term` optional) | 200 OK |
| GET | `/api/students/stats` | Statistics summary (totals, unique courses/departments, latest registration) | 200 OK |
| GET | `/api/students/:id` | Retrieve a student by ID | 200 OK |
| PUT | `/api/students/:id` | Update student details | 200 OK |
| DELETE | `/api/students/:id` | Delete a student | 200 OK |
| GET | `/api/health` | API + MySQL health check | 200 OK |

Every response uses the same JSON shape:

```json
{ "success": true,  "message": "Student registered successfully.", "data": { "...student..." } }
{ "success": false, "message": "What went wrong.", "errors": ["field-level details"] }
```

Status codes: `200` OK, `201` Created, `400` Bad Request (validation / invalid ID / malformed JSON), `404` Not Found, `409` Conflict (duplicate email or roll number), `500` server error, `503` database unreachable.

### Field rules

| Field | Required | Rules |
| --- | --- | --- |
| `roll_number` | Yes | 1-20 characters, must be unique, stored uppercase |
| `full_name` | Yes | 1-100 characters |
| `gender` | Yes | Exactly `Male`, `Female` or `Other` |
| `email` | Yes | Valid email, max 100 characters, must be unique (stored lowercase) |
| `date_of_birth` | No | Format `YYYY-MM-DD`, must not be in the future |
| `phone` | No | 6-20 characters: digits, spaces and `+ - ( )` |
| `course` | No | Max 100 characters |
| `department` | No | Max 100 characters |
| `semester` | No | Whole number between 1 and 8 |
| `address` | No | Max 500 characters |

---

## Postman API Testing

Import [`postman_collection.json`](postman_collection.json) into Postman (Import -> File) and set the `base_url` variable if your port differs. Or create the requests manually:

### 1. Register a student (POST)

- **Method/URL:** `POST http://localhost:3000/api/students`
- **Headers:** `Content-Type: application/json`
- **Body (raw JSON):**

```json
{
  "roll_number": "CS2024-001",
  "full_name": "Aarav Sharma",
  "gender": "Male",
  "email": "aarav.sharma@example.com",
  "date_of_birth": "2004-05-14",
  "phone": "+91 98765 43210",
  "course": "Full Stack Web Development",
  "department": "Computer Science",
  "semester": 4,
  "address": "Mumbai, India"
}
```

- **Expected:** `201 Created` with the saved record (including `id` and `created_at`).
- Send the same **email** again -> `409 Conflict`; send the same **roll number** again (different email) -> `409 Conflict`.
- Omit optional fields or send only `{ "phone": "..." }` -> `400` with an `errors` array listing every missing required field.

### 2. Retrieve all students (GET)

- **Method/URL:** `GET http://localhost:3000/api/students`
- **Expected:** `200 OK` with `count` and a `data` array, newest first.
- **Search variant:** `GET http://localhost:3000/api/students?search=aarav` - returns only matching rows. The search matches **name, email, roll number, course and department** (case-insensitive).

### 3. Statistics (GET)

- **Method/URL:** `GET http://localhost:3000/api/students/stats`
- **Expected:** `200 OK` with `{ "total_students", "unique_courses", "unique_departments", "latest_registration" }` - this powers the dashboard cards in the portal.

### 4. Retrieve a student by ID (GET)

- **Method/URL:** `GET http://localhost:3000/api/students/1`
- **Expected:** `200 OK` with that student in `data`.
- Try `GET /api/students/999999` -> `404`, and `GET /api/students/abc` -> `400`.

### 5. Update student details (PUT)

- **Method/URL:** `PUT http://localhost:3000/api/students/1`
- **Headers:** `Content-Type: application/json`
- **Body (send only the fields to change, at least one):**

```json
{
  "course": "Backend Development with Node.js",
  "phone": "+91 91234 56780",
  "semester": 5
}
```

- **Expected:** `200 OK` with the complete updated student.
- Update an email or roll number that belongs to another student -> `409 Conflict`.

### 6. Delete a student (DELETE)

- **Method/URL:** `DELETE http://localhost:3000/api/students/1`
- **Expected:** `200 OK` with `Student with ID 1 was deleted successfully.`
- Deleting the same ID again -> `404 Not Found`.

### Verify the operations really hit the FreeDB MySQL database

There is no mock data - the portal writes into your actual cloud database:

1. Open your FreeDB dashboard -> **phpMyAdmin** -> select your database.
2. Browse the `students` table, or run:

```sql
SELECT * FROM students ORDER BY id DESC;
```

3. Register a student in the portal or Postman, refresh phpMyAdmin - the row appears. Delete it, refresh - the row is gone.

---

## GitHub Submission

`.gitignore` already excludes `backend/.env` and `node_modules/`. Before pushing, verify:

```bash
git ls-files | grep "\.env$"
# must print nothing!
```

Then:

```bash
git init
git add .
git commit -m "feat: student management portal with Express REST API and MySQL"
git branch -M main
git remote add origin https://github.com/<your-username>/student-management-portal.git
git push -u origin main
```

On GitHub, confirm that `backend/.env` is **not** visible while `backend/.env.example` **is**. Anyone can then run the project by creating their own FreeDB database, copying `.env.example` to `.env`, filling in their own credentials, and running `npm install && npm start` inside `backend/`.

---

## Troubleshooting

| Problem | Cause | Fix |
| --- | --- | --- |
| Top bar shows "API offline" | Backend not running, or wrong `API_BASE_URL` | Start the backend (`npm start` in `backend/`); if serving the frontend separately, set `API_BASE_URL = "http://localhost:3000/api"` in `script.js` |
| `Database access denied` | Wrong `DB_USER` / `DB_PASSWORD` | Copy the exact values from the FreeDB dashboard into `backend/.env` |
| `Cannot reach the MySQL database` | Wrong host/port, no internet, or expired database | Host `sql.freedb.tech`, port `3306`; check internet; re-create the DB if it expired |
| `The database does not exist` | Wrong `DB_NAME` | Use the full name from the dashboard, e.g. `freedb_your_database_name` |
| `The students table is missing` | `schema.sql` was not run | Run the CREATE TABLE part in phpMyAdmin (Step 2) |
| "A student with this email already exists" / "...this roll number..." | Duplicate registration | Intended behaviour (HTTP 409) - use another email / roll number or edit the existing student |
| Port already in use | Another program uses 3000 | Set `PORT=4000` in `backend/.env`, restart, and update `API_BASE_URL` if serving the frontend separately |

---

## License

Released under the MIT License. Created as part of the Codomax Full Stack Web Development Internship (Week 3).
