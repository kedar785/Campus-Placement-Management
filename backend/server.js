
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ================= JWT AUTHENTICATION =================

function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Login required. Token not found."
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired token."
      });
    }

    req.user = user;
    next();
  });
}

function authorizeRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({
        success: false,
        message: "Access denied."
      });
    }

    next();
  };
}

// ======================================================

// =====================================
// 1. HOME ROUTE
// =====================================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Campus Placement Management Backend is running!",
  });
});

// =====================================
// 2. HEALTH CHECK
// =====================================
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Backend is working properly.",
  });
});

// =====================================
// 3. DATABASE CONNECTION TEST
// =====================================
app.get("/api/db-test", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT DATABASE() AS databaseName"
    );

    res.json({
      success: true,
      message: "MySQL connected successfully!",
      database: rows[0].databaseName,
    });
  } catch (error) {
    console.error("Database error:", error.message);

    res.status(500).json({
      success: false,
      message: "MySQL connection failed.",
    });
  }
});

// =====================================
// 4. STUDENT REGISTRATION

// =====================================
app.post("/api/students/register", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      branch,
      cgpa,
    } = req.body;

    // Check required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required.",
      });
    }

    // Check password length
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check whether email already exists
    const [existingStudents] = await db.execute(
      "SELECT student_id FROM students WHERE email = ?",
      [normalizedEmail]
    );

    if (existingStudents.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    // Securely hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Save student in MySQL
    const [result] = await db.execute(
      `INSERT INTO students
       (name, email, password, phone, branch, cgpa)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        normalizedEmail,
        hashedPassword,
        phone || null,
        branch || null,
        cgpa === "" || cgpa === undefined || cgpa === null
          ? null
          : Number(cgpa),
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Student registered successfully!",
      student: {
        student_id: result.insertId,
        name: name.trim(),
        email: normalizedEmail,
      },
    });
  } catch (error) {
    console.error("Registration error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again.",
    });
  }
});


// =====================================
// 5. STUDENT LOGIN
// =====================================
app.post("/api/students/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find student by email
    const [students] = await db.execute(
      `SELECT student_id, name, email, password,
              phone, branch, cgpa
       FROM students
       WHERE email = ?`,
      [normalizedEmail]
    );

    // Check whether student exists
    if (students.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const student = students[0];

    // Verify password
    const passwordMatches = await bcrypt.compare(
      password,
      student.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Login successful
    return res.status(200).json({
      success: true,
      message: "Login successful!",
      student: {
        student_id: student.student_id,
        name: student.name,
        email: student.email,
        phone: student.phone,
        branch: student.branch,
        cgpa: student.cgpa,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again.",
    });
  }
});
// =====================================
// 6. APPLY FOR A JOB
// =====================================
app.post("/api/applications", async (req, res) => {
  try {
    const { student_id, job_id } = req.body;

    // Validate required fields
    if (!student_id || !job_id) {
      return res.status(400).json({
        success: false,
        message: "Student ID and Job ID are required.",
      });
    }

    // Check whether student exists
    const [students] = await db.execute(
      "SELECT student_id FROM students WHERE student_id = ?",
      [student_id]
    );

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Student not found.",
      });
    }

    // Check whether student has already applied
    const [existingApplications] = await db.execute(
      `SELECT application_id
       FROM applications
       WHERE student_id = ? AND job_id = ?`,
      [student_id, job_id]
    );

    if (existingApplications.length > 0) {
      return res.status(409).json({
        success: false,
        message: "You have already applied for this job.",
      });
    }

    // Save application in MySQL
    const [result] = await db.execute(
      `INSERT INTO applications
       (student_id, job_id, application_status)
       VALUES (?, ?, 'Pending')`,
      [student_id, job_id]
    );

    return res.status(201).json({
      success: true,
      message: "Application submitted successfully!",
      application: {
        application_id: result.insertId,
        student_id,
        job_id,
        application_status: "Pending",
      },
    });
  } catch (error) {
    console.error("Application error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "You have already applied for this job.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to submit application.",
    });
  }
});



// =====================================
// 7. GET STUDENT APPLICATIONS
// =====================================
app.get("/api/applications/student/:studentId", async (req, res) => {
  try {
    const studentId = Number(req.params.studentId);

    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid student ID is required.",
      });
    }

    const [applications] = await db.execute(
      `SELECT
         a.application_id,
         a.student_id,
         a.job_id,
         a.application_status,
         a.applied_at,
         j.job_role,
         j.package_lpa,
         j.job_location,
         c.company_name
       FROM applications a
       JOIN jobs j
         ON a.job_id = j.job_id
       JOIN companies c
         ON j.company_id = c.company_id
       WHERE a.student_id = ?
       ORDER BY a.applied_at DESC`,
      [studentId]
    );

    return res.json({
      success: true,
      applications,
    });
  } catch (error) {
    console.error("Fetch applications error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch applications.",
    });
  }
});

 // GET ALL JOBS FOR STUDENTS
app.get("/api/jobs", async (req, res) => {
  try {
    const [jobs] = await db.execute(`
      SELECT
        j.job_id,
        c.company_name,
        j.job_role,
        j.package_lpa,
        j.minimum_cgpa,
        j.job_location,
        j.required_skills
      FROM jobs j
      JOIN companies c
        ON j.company_id = c.company_id
      ORDER BY j.job_id DESC
    `);

    res.json({
      success: true,
      jobs
    });
  } catch (error) {
    console.error("Fetch jobs error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch jobs."
    });
  }
});
// =====================================
// 8. GET ALL APPLICATIONS (ADMIN)
// =====================================
app.get("/api/applications", async (req, res) => {
  try {
    const [applications] = await db.execute(
      `SELECT
         a.application_id,
         a.student_id,
         s.name AS student_name,
         s.email AS student_email,
         a.job_id,
         j.job_role,
         c.company_name,
         j.package_lpa,
         j.job_location,
         a.application_status,
         a.applied_at
       FROM applications a
       JOIN students s
         ON a.student_id = s.student_id
       JOIN jobs j
         ON a.job_id = j.job_id
       JOIN companies c
         ON j.company_id = c.company_id
       ORDER BY a.applied_at DESC`
    );

    return res.json({
      success: true,
      applications,
    });
  } catch (error) {
    console.error("Fetch all applications error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch applications.",
    });
  }
});


// =====================================
// 9. UPDATE APPLICATION STATUS (ADMIN)
// =====================================
app.put("/api/applications/:applicationId/status", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    const { status } = req.body;

    const allowedStatuses = [
      "Pending",
      "Shortlisted",
      "Selected",
      "Rejected",
    ];

    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid application ID is required.",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application status.",
      });
    }

    const [result] = await db.execute(
      `UPDATE applications
       SET application_status = ?
       WHERE application_id = ?`,
      [status, applicationId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    return res.json({
      success: true,
      message: "Application status updated successfully.",
    });
  } catch (error) {
    console.error("Update application status error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update application status.",
    });
  }
});




// Create Admin account
app.post("/api/admin/register", async (req, res) => {
try {
const { name, email, password } = req.body;


if (!name || !email || !password) {
  return res.status(400).json({
    success: false,
    message: "Name, email and password are required.",
  });
}

const [existing] = await db.execute(
  "SELECT admin_id FROM admins WHERE email = ?",
  [email.trim()]
);

if (existing.length > 0) {
  return res.status(409).json({
    success: false,
    message: "Admin email already exists.",
  });
}

const hashedPassword = await bcrypt.hash(password, 10);

await db.execute(
  "INSERT INTO admins (name, email, password) VALUES (?, ?, ?)",
  [name.trim(), email.trim(), hashedPassword]
);

return res.status(201).json({
  success: true,
  message: "Admin account created successfully.",
});


} catch (error) {
console.error("Admin registration error:", error.message);
return res.status(500).json({
success: false,
message: "Failed to create Admin account.",
});
}
});

// Admin Login
app.post("/api/admin/login", async (req, res) => {
try {
const { email, password } = req.body;


if (!email || !password) {
  return res.status(400).json({
    success: false,
    message: "Email and password are required.",
  });
}

const [admins] = await db.execute(
  "SELECT admin_id, name, email, password FROM admins WHERE email = ?",
  [email.trim()]
);

if (
  admins.length === 0 ||
  !(await bcrypt.compare(password, admins[0].password))
) {
  return res.status(401).json({
    success: false,
    message: "Invalid Admin email or password.",
  });
}
const token = jwt.sign(
  {
    id: admins[0].admin_id,
    role: "admin",
  },
  process.env.JWT_SECRET,
  { expiresIn: "1d" }
);

return res.json({
  success: true,
  message: "Admin login successful.",
  token,
  admin: {
    admin_id: admins[0].admin_id,
    name: admins[0].name,
    email: admins[0].email,
  },
});


} catch (error) {
console.error("Admin login error:", error.message);
return res.status(500).json({
success: false,
message: "Admin login failed.",
});
}
});


// =====================================
// 10. ADD JOB (ADMIN)
// =====================================
app.post("/api/jobs", async (req, res) => {
  try {
    const { company, role, package: packageLpa, location, cgpa, skills } = req.body;
    const packageValue = Number(String(packageLpa ?? "").replace(/[^0-9.]/g, ""));
    const cgpaValue = Number(cgpa);
    if (!company?.trim() || !role?.trim() || !location?.trim() || !Number.isFinite(packageValue) || packageValue <= 0 || !Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
      return res.status(400).json({ success: false, message: "Please enter valid company, role, package, location and CGPA." });
    }
    const [companies] = await db.execute("SELECT company_id FROM companies WHERE LOWER(company_name) = LOWER(?)", [company.trim()]);
    if (!companies.length) return res.status(404).json({ success: false, message: "Company not found. Add this company in Company Management first." });
    const [result] = await db.execute(
      `INSERT INTO jobs (company_id, job_role, package_lpa, minimum_cgpa, job_location, required_skills) VALUES (?, ?, ?, ?, ?, ?)`,
      [companies[0].company_id, role.trim(), packageValue, cgpaValue, location.trim(), (skills || "").trim()]
    );
    return res.status(201).json({ success: true, message: "Job added successfully!", job_id: result.insertId });
  } catch (error) {
    console.error("Add job error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to add job." });
  }
});

// =====================================
// 11. UPDATE JOB (ADMIN)
// =====================================
app.put("/api/jobs/:id", async (req, res) => {
  try {
    const jobId = Number(req.params.id);
    const { company, role, package: packageLpa, location, cgpa, skills } = req.body;
    const packageValue = Number(String(packageLpa ?? "").replace(/[^0-9.]/g, ""));
    const cgpaValue = Number(cgpa);
    if (!Number.isInteger(jobId) || jobId <= 0) return res.status(400).json({ success: false, message: "Invalid job ID." });
    if (!company?.trim() || !role?.trim() || !location?.trim() || !Number.isFinite(packageValue) || packageValue <= 0 || !Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
      return res.status(400).json({ success: false, message: "Please enter valid job details." });
    }
    const [companies] = await db.execute("SELECT company_id FROM companies WHERE LOWER(company_name) = LOWER(?)", [company.trim()]);
    if (!companies.length) return res.status(404).json({ success: false, message: "Company not found. Add it in Company Management first." });
    const [result] = await db.execute(
      `UPDATE jobs SET company_id = ?, job_role = ?, package_lpa = ?, minimum_cgpa = ?, job_location = ?, required_skills = ? WHERE job_id = ?`,
      [companies[0].company_id, role.trim(), packageValue, cgpaValue, location.trim(), (skills || "").trim(), jobId]
    );
    if (!result.affectedRows) {
      const [existing] = await db.execute("SELECT job_id FROM jobs WHERE job_id = ?", [jobId]);
      if (!existing.length) return res.status(404).json({ success: false, message: "Job not found." });
    }
    return res.json({ success: true, message: "Job updated successfully!" });
  } catch (error) {
    console.error("Update job error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to update job." });
  }
});

// =====================================
// 12. DELETE JOB (ADMIN)
// =====================================
app.delete("/api/jobs/:id", async (req, res) => {
  try {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) return res.status(400).json({ success: false, message: "Invalid job ID." });
    const [applications] = await db.execute("SELECT application_id FROM applications WHERE job_id = ? LIMIT 1", [jobId]);
    if (applications.length) return res.status(409).json({ success: false, message: "This job has applications, so it cannot be deleted." });
    const [result] = await db.execute("DELETE FROM jobs WHERE job_id = ?", [jobId]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: "Job not found." });
    return res.json({ success: true, message: "Job deleted successfully!" });
  } catch (error) {
    console.error("Delete job error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to delete job." });
  }
});


// =====================================
// 13. COMPANY MANAGEMENT APIs
// =====================================

// GET ALL COMPANIES
app.get("/api/companies", async (req, res) => {
  try {
    const [companies] = await db.execute(
      `SELECT company_id, company_name, location, website
       FROM companies
       ORDER BY company_id DESC`
    );

    return res.json({
      success: true,
      companies,
    });
  } catch (error) {
    console.error("Fetch companies error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch companies.",
    });
  }
});

// ADD COMPANY
app.post("/api/companies", async (req, res) => {
  try {
    const { name, location, website } = req.body;

    if (!name?.trim() || !location?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Company name and location are required.",
      });
    }

    const [existing] = await db.execute(
      "SELECT company_id FROM companies WHERE LOWER(company_name) = LOWER(?)",
      [name.trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Company already exists.",
      });
    }

    const [result] = await db.execute(
      `INSERT INTO companies (company_name, location, website)
       VALUES (?, ?, ?)`,
      [name.trim(), location.trim(), website?.trim() || null]
    );

    return res.status(201).json({
      success: true,
      message: "Company added successfully.",
      company_id: result.insertId,
    });
  } catch (error) {
    console.error("Add company error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to add company.",
    });
  }
});

// UPDATE COMPANY
app.put("/api/companies/:id", async (req, res) => {
  try {
    const companyId = Number(req.params.id);
    const { name, location, website } = req.body;

    if (!Number.isInteger(companyId) || companyId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid company ID.",
      });
    }

    if (!name?.trim() || !location?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Company name and location are required.",
      });
    }

    const [existing] = await db.execute(
      `SELECT company_id FROM companies
       WHERE LOWER(company_name) = LOWER(?) AND company_id != ?`,
      [name.trim(), companyId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Another company with this name already exists.",
      });
    }

    const [result] = await db.execute(
      `UPDATE companies
       SET company_name = ?, location = ?, website = ?
       WHERE company_id = ?`,
      [name.trim(), location.trim(), website?.trim() || null, companyId]
    );

    if (result.affectedRows === 0) {
      const [check] = await db.execute(
        "SELECT company_id FROM companies WHERE company_id = ?",
        [companyId]
      );

      if (check.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Company not found.",
        });
      }
    }

    return res.json({
      success: true,
      message: "Company updated successfully.",
    });
  } catch (error) {
    console.error("Update company error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update company.",
    });
  }
});

// DELETE COMPANY
app.delete("/api/companies/:id", async (req, res) => {
  try {
    const companyId = Number(req.params.id);

    if (!Number.isInteger(companyId) || companyId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid company ID.",
      });
    }

    const [jobs] = await db.execute(
      "SELECT job_id FROM jobs WHERE company_id = ? LIMIT 1",
      [companyId]
    );

    if (jobs.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This company has jobs and cannot be deleted.",
      });
    }

    const [result] = await db.execute(
      "DELETE FROM companies WHERE company_id = ?",
      [companyId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Company not found.",
      });
    }

    return res.json({
      success: true,
      message: "Company deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete company.",
    });
  }
});
// =====================================
// 6. START SERVER
// =====================================
app.listen(PORT, () => {
  console.log(
    `Backend server running at http://localhost:${PORT}`
  );
});
