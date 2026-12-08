const API_BASE_URL = "/api";

/** Reads the response body as JSON; returns null if it is not JSON
 *  (for example an HTML error page when the backend is not running). */
async function readJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return null;
  }
}

/** Escapes user data before it is placed into HTML (XSS safety). */
function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value);
  return div.innerHTML;
}

/** Shows a success (green) or error (red) message above the form. */
function showAlert(type, message) {
  const box = document.getElementById("alertBox");
  box.className = `alert ${type}`; // "alert success" or "alert error"
  box.textContent = message;
  box.classList.remove("hidden");

  // Success messages hide themselves again after a few seconds.
  if (type === "success") {
    clearTimeout(showAlert._timer);
    showAlert._timer = setTimeout(() => box.classList.add("hidden"), 4000);
  }
}

function hideAlert() {
  document.getElementById("alertBox").classList.add("hidden");
}

/** Formats an ISO timestamp into a readable date, or returns "-" if absent. */
function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/** Shows "-" for missing optional values. */
function orDash(value) {
  return value === null || value === undefined || String(value).trim() === "" ? "-" : value;
}

/* ---------------------------------------------------------------------------
   State + DOM references
--------------------------------------------------------------------------- */

let students = [];    // latest list fetched from the API
let editingId = null; // student ID currently being edited (null = create mode)

const form = document.getElementById("studentForm");
const formTitle = document.getElementById("formTitle");
const submitBtn = document.getElementById("submitBtn");
const cancelBtn = document.getElementById("cancelBtn");
const tableBody = document.getElementById("tableBody");
const countBadge = document.getElementById("countBadge");
const searchInput = document.getElementById("searchInput");
const exportBtn = document.getElementById("exportBtn");
const statusPill = document.getElementById("apiStatus");

const fields = {
  rollNumber: document.getElementById("rollNumber"),
  fullName: document.getElementById("fullName"),
  gender: document.getElementById("gender"),
  dob: document.getElementById("dob"),
  course: document.getElementById("course"),
  department: document.getElementById("department"),
  semester: document.getElementById("semester"),
  email: document.getElementById("email"),
  phone: document.getElementById("phone"),
  address: document.getElementById("address")
};

// Block future dates in the date picker, too.
fields.dob.max = new Date().toISOString().split("T")[0];

/* ---------------------------------------------------------------------------
   Load + render students
--------------------------------------------------------------------------- */

async function loadStudents(searchTerm = "") {
  try {
    const url = searchTerm
      ? `${API_BASE_URL}/students?search=${encodeURIComponent(searchTerm)}`
      : `${API_BASE_URL}/students`;

    const response = await fetch(url);
    const body = await readJson(response);

    if (!response.ok || !body || body.success !== true) {
      throw new Error(body && body.message ? body.message : "Could not load students.");
    }

    students = body.data;
    countBadge.textContent = body.count;
    renderTable();
  } catch (error) {
    countBadge.textContent = "0";
    renderTableError(error.message);
  }
}

function renderTable() {
  tableBody.innerHTML = "";

  if (students.length === 0) {
    tableBody.innerHTML =
      '<tr><td colspan="9" class="empty-row">No students found. Register one using the form.</td></tr>';
    return;
  }

  for (const student of students) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${student.id}</td>
      <td>${escapeHtml(student.roll_number || "-")}</td>
      <td>${escapeHtml(student.full_name)}</td>
      <td>${escapeHtml(student.email)}</td>
      <td>${escapeHtml(student.phone || "-")}</td>
      <td>${escapeHtml(student.course || "-")}</td>
      <td>${escapeHtml(student.department || "-")}</td>
      <td>${escapeHtml(student.semester || "-")}</td>
      <td class="actions-cell">
        <button class="btn btn-small btn-view" data-id="${student.id}">View</button>
        <button class="btn btn-small btn-edit" data-id="${student.id}">Edit</button>
        <button class="btn btn-small btn-delete" data-id="${student.id}">Delete</button>
      </td>`;
    tableBody.appendChild(row);
  }
}

function renderTableError(message) {
  tableBody.innerHTML =
    `<tr><td colspan="9" class="empty-row error-text">` +
    `Could not load students: ${escapeHtml(message)}<br>Check the API configuration (API_BASE_URL in script.js) ` +
    `and make sure the backend is running.</td></tr>`;
}

/* ---------------------------------------------------------------------------
   Register (POST) and update (PUT)
--------------------------------------------------------------------------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAlert();

  // Collect the form data exactly in the shape the API expects.
  const payload = {
    roll_number: fields.rollNumber.value.trim(),
    full_name: fields.fullName.value.trim(),
    gender: fields.gender.value,
    date_of_birth: fields.dob.value, // "" when not chosen -> stored as NULL
    course: fields.course.value.trim(),
    department: fields.department.value.trim(),
    semester: fields.semester.value, // "" when not chosen -> stored as NULL
    email: fields.email.value.trim(),
    phone: fields.phone.value.trim(),
    address: fields.address.value.trim()
  };

  // Decide between "create" (POST) and "update" (PUT).
  const isEditing = editingId !== null;
  const url = isEditing ? `${API_BASE_URL}/students/${editingId}` : `${API_BASE_URL}/students`;
  const method = isEditing ? "PUT" : "POST";

  submitBtn.disabled = true;
  submitBtn.textContent = "Saving...";

  try {
    const response = await fetch(url, {
      method: method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const body = await readJson(response);

    if (!response.ok || !body || body.success !== true) {
      // Show the API's validation or error message(s).
      let message = body && body.message ? body.message : "Request failed.";
      if (body && Array.isArray(body.errors) && body.errors.length > 0) {
        message += " " + body.errors.join(" ");
      }
      throw new Error(message);
    }

    showAlert("success", body.message);
    resetForm();
    await loadStudents(searchInput.value.trim());
    loadStats();
  } catch (error) {
    showAlert("error", error.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editingId !== null ? "Save Changes" : "Register Student";
  }
});

/* ---------------------------------------------------------------------------
   Table actions: view (modal), edit (fills the form), delete (confirm)
--------------------------------------------------------------------------- */

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.classList.contains("btn-view")) viewStudent(id);
  if (button.classList.contains("btn-edit")) startEdit(id);
  if (button.classList.contains("btn-delete")) deleteStudent(id);
});

/* ------------------------------ details modal ---------------------------- */

const modalOverlay = document.getElementById("studentModal");
const modalBody = document.getElementById("modalBody");
const modalTitle = document.getElementById("modalTitle");

function viewStudent(id) {
  const student = students.find((s) => s.id === id);
  if (!student) return;

  modalTitle.textContent = `Student Details - ${student.full_name}`;

  const rows = [
    ["Roll Number", student.roll_number],
    ["Full Name", student.full_name],
    ["Gender", student.gender],
    ["Email", student.email],
    ["Date of Birth", formatDate(student.date_of_birth)],
    ["Phone", orDash(student.phone)],
    ["Course", orDash(student.course)],
    ["Department", orDash(student.department)],
    ["Semester", orDash(student.semester)],
    ["Address", orDash(student.address)],
    ["Registered On", formatDate(student.created_at)]
  ];

  modalBody.innerHTML = rows
    .map(([label, value]) =>
      `<div class="detail-row"><span class="detail-label">${label}</span>` +
      `<span class="detail-value">${escapeHtml(value)}</span></div>`)
    .join("");

  modalOverlay.classList.remove("hidden");
}

function closeModal() {
  modalOverlay.classList.add("hidden");
}

document.getElementById("modalClose").addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (event) => {
  if (event.target === modalOverlay) closeModal(); // click on the dark backdrop
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalOverlay.classList.contains("hidden")) closeModal();
});

/* --------------------------------- edit ---------------------------------- */

function startEdit(id) {
  const student = students.find((s) => s.id === id);
  if (!student) return;

  editingId = id;
  fields.rollNumber.value = student.roll_number || "";
  fields.fullName.value = student.full_name;
  fields.gender.value = student.gender || "";
  fields.dob.value = student.date_of_birth || "";
  fields.course.value = student.course || "";
  fields.department.value = student.department || "";
  fields.semester.value = student.semester === null || student.semester === undefined
    ? "" : String(student.semester);
  fields.email.value = student.email;
  fields.phone.value = student.phone || "";
  fields.address.value = student.address || "";

  formTitle.textContent = `Edit Student (ID: ${id})`;
  submitBtn.textContent = "Save Changes";
  cancelBtn.classList.remove("hidden");
  hideAlert();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  fields.fullName.focus();
}

function resetForm() {
  editingId = null;
  form.reset();
  formTitle.textContent = "Register a Student";
  submitBtn.textContent = "Register Student";
  cancelBtn.classList.add("hidden");
  hideAlert();
}

/* --------------------------------- delete -------------------------------- */

async function deleteStudent(id) {
  const student = students.find((s) => s.id === id);
  const name = student ? student.full_name : `ID ${id}`;

  // Ask for confirmation before deleting (requirement no. 4).
  const confirmed = window.confirm(
    `Delete student "${name}" (ID: ${id})?\nThis action cannot be undone.`
  );
  if (!confirmed) return;

  try {
    const response = await fetch(`${API_BASE_URL}/students/${id}`, { method: "DELETE" });
    const body = await readJson(response);

    if (!response.ok || !body || body.success !== true) {
      throw new Error(body && body.message ? body.message : "Delete failed.");
    }

    showAlert("success", body.message);
    if (editingId === id) resetForm(); // the edited student was just deleted
    await loadStudents(searchInput.value.trim());
    loadStats();
  } catch (error) {
    showAlert("error", error.message);
  }
}

/* ---------------------------------------------------------------------------
   Search (server-side, filtered inside MySQL via ?search=)
--------------------------------------------------------------------------- */

let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    loadStudents(searchInput.value.trim());
  }, 300); // small debounce so the API is not called on every keystroke
});

/* ---------------------------------------------------------------------------
   Statistics cards (GET /api/students/stats)
--------------------------------------------------------------------------- */

async function loadStats() {
  const total = document.getElementById("statTotal");
  const courses = document.getElementById("statCourses");
  const departments = document.getElementById("statDepartments");
  const latest = document.getElementById("statLatest");

  try {
    const response = await fetch(`${API_BASE_URL}/students/stats`);
    const body = await readJson(response);

    if (!response.ok || !body || body.success !== true) throw new Error("stats unavailable");

    total.textContent = body.data.total_students;
    courses.textContent = body.data.unique_courses;
    departments.textContent = body.data.unique_departments;
    latest.textContent = body.data.latest_registration
      ? formatDate(body.data.latest_registration) : "-";
  } catch (error) {
    total.textContent = "-";
    courses.textContent = "-";
    departments.textContent = "-";
    latest.textContent = "-";
  }
}

/* ---------------------------------------------------------------------------
   Export CSV (downloads exactly the list you currently see)
--------------------------------------------------------------------------- */

exportBtn.addEventListener("click", () => {
  if (students.length === 0) {
    showAlert("error", "There are no students to export. Register one first.");
    return;
  }

  const headers = ["ID", "Roll Number", "Full Name", "Gender", "Email", "Date of Birth",
    "Phone", "Course", "Department", "Semester", "Address", "Registered On"];

  const records = students.map((s) => [
    s.id, s.roll_number, s.full_name, s.gender, s.email,
    s.date_of_birth || "", s.phone || "", s.course || "",
    s.department || "", s.semester ?? "", s.address || "", s.created_at || ""
  ]);

  // Wrap values in quotes and double any inner quotes (proper CSV escaping).
  const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [headers, ...records]
    .map((record) => record.map(cell).join(","))
    .join("\r\n");

  // \uFEFF (BOM) makes Excel open the file with the correct encoding.
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `students-export-${new Date().toISOString().split("T")[0]}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);

  showAlert("success", `Exported ${students.length} student(s) to CSV.`);
});

/* ---------------------------------------------------------------------------
   API status pill + initial load
--------------------------------------------------------------------------- */

async function checkApiStatus() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const body = await readJson(response);

    if (response.ok && body && body.database === "connected") {
      statusPill.textContent = "API + MySQL connected";
      statusPill.className = "api-status online";
      return;
    }
    throw new Error("database not connected");
  } catch (error) {
    statusPill.textContent = "API offline - start the backend";
    statusPill.className = "api-status offline";
  }
}

checkApiStatus();
loadStudents();
loadStats();
