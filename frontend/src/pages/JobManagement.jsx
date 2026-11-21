
import React, { useEffect, useState } from "react";

const JOBS_API = "http://localhost:5000/api/jobs";
const COMPANIES_API = "http://localhost:5000/api/companies";

const emptyForm = {
  company: "",
  role: "",
  package: "",
  location: "",
  cgpa: "",
  skills: "",
};

function JobManagement({ onBack }) {
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch companies and jobs from database
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [jobsResponse, companiesResponse] = await Promise.all([
        fetch(JOBS_API),
        fetch(COMPANIES_API),
      ]);

      const jobsData = await jobsResponse.json();
      const companiesData = await companiesResponse.json();

      if (!jobsResponse.ok || !jobsData.success) {
        throw new Error(jobsData.message || "Jobs load nahi hui.");
      }

      if (!companiesResponse.ok || !companiesData.success) {
        throw new Error(
          companiesData.message || "Companies load nahi hui."
        );
      }

      setJobs(jobsData.jobs || []);
      setCompanies(companiesData.companies || []);
    } catch (err) {
      setError(err.message || "Server connection error.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Reset form
  const resetForm = () => {
    setFormData(emptyForm);
    setEditingId(null);
    setShowForm(false);
  };

  // Add or Update Job
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const url = editingId
        ? `${JOBS_API}/${editingId}`
        : JOBS_API;

      const method = editingId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Job save nahi hui.");
      }

      resetForm();
      await fetchData();
    } catch (err) {
      setError(err.message || "Job save karte samay error aaya.");
    }
  };

  // Start Edit
  const handleEditJob = (job) => {
    setFormData({
      company: job.company_name,
      role: job.job_role,
      package: String(job.package_lpa),
      location: job.job_location,
      cgpa: String(job.minimum_cgpa),
      skills: job.required_skills,
    });

    setEditingId(job.job_id);
    setShowForm(true);
    setError("");
  };

  // Delete Job
  const handleDeleteJob = async (jobId) => {
    const confirmDelete = window.confirm(
      "Kya aap is job ko delete karna chahte hain?"
    );

    if (!confirmDelete) return;

    setError("");

    try {
      const response = await fetch(`${JOBS_API}/${jobId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Job delete nahi hui.");
      }

      await fetchData();
    } catch (err) {
      setError(err.message || "Job delete karte samay error aaya.");
    }
  };

  return (
    <div className="job-management-page">

      <div className="job-header">
        <div>
          <h1>Job Management</h1>
          <p>Create and manage campus placement job opportunities</p>
        </div>

        <button className="back-button" onClick={onBack}>
          ← Dashboard
        </button>
      </div>

      <div className="job-action-bar">
        <div>
          <h2>Placement Jobs</h2>
          <p>
            Total Jobs: <strong>{jobs.length}</strong>
          </p>
        </div>

        <button
          className="add-job-button"
          onClick={() => {
            setEditingId(null);
            setFormData(emptyForm);
            setError("");
            setShowForm(true);
          }}
        >
          + Add New Job
        </button>
      </div>

      {error && (
        <p style={{ color: "red", margin: "15px auto", maxWidth: "1100px" }}>
          {error}
        </p>
      )}

      {showForm && (
        <div className="job-form-card">
          <h2>{editingId ? "Edit Job" : "Add New Job"}</h2>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">

              <div className="form-group">
                <label>Company Name</label>

                <select
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Company</option>

                  {companies.map((company) => (
                    <option
                      key={company.company_id}
                      value={company.company_name}
                    >
                      {company.company_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Job Role</label>
                <input
                  type="text"
                  name="role"
                  placeholder="Example: Software Engineer"
                  value={formData.role}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Package (LPA)</label>
                <input
                  type="number"
                  name="package"
                  placeholder="Example: 8"
                  step="0.1"
                  min="0.1"
                  value={formData.package}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Location</label>
                <input
                  type="text"
                  name="location"
                  placeholder="Example: Pune"
                  value={formData.location}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Minimum CGPA</label>
                <input
                  type="number"
                  name="cgpa"
                  placeholder="Example: 6.5"
                  step="0.1"
                  min="0"
                  max="10"
                  value={formData.cgpa}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label>Required Skills</label>
                <input
                  type="text"
                  name="skills"
                  placeholder="Example: Java, SQL, DSA"
                  value={formData.skills}
                  onChange={handleChange}
                  required
                />
              </div>

            </div>

            <div className="form-buttons">
              <button
                type="submit"
                className="save-job-button"
                disabled={companies.length === 0}
              >
                {editingId ? "Update Job" : "Add Job"}
              </button>

              <button
                type="button"
                className="cancel-job-button"
                onClick={resetForm}
              >
                Cancel
              </button>
            </div>

            {companies.length === 0 && (
              <p style={{ color: "red" }}>
                Pehle Company Management mein company add karein.
              </p>
            )}
          </form>
        </div>
      )}

      <div className="jobs-grid">

        {loading ? (
          <p>Loading jobs...</p>
        ) : jobs.length === 0 ? (
          <div className="empty-jobs">
            <h2>No Jobs Available</h2>
            <p>Click "Add New Job" to create a placement opportunity.</p>
          </div>
        ) : (
          jobs.map((job) => (
            <div className="job-card" key={job.job_id}>

              <div className="job-card-top">
                <div className="company-logo">
                  {job.company_name?.charAt(0).toUpperCase()}
                </div>

                <div>
                  <h2>{job.company_name}</h2>
                  <p>{job.job_role}</p>
                </div>
              </div>

              <div className="job-details">

                <div className="detail-item">
                  <span>💰 Package</span>
                  <strong>₹{job.package_lpa} LPA</strong>
                </div>

                <div className="detail-item">
                  <span>📍 Location</span>
                  <strong>{job.job_location}</strong>
                </div>

                <div className="detail-item">
                  <span>🎓 Minimum CGPA</span>
                  <strong>{job.minimum_cgpa}</strong>
                </div>

                <div className="detail-item">
                  <span>💻 Required Skills</span>
                  <strong>{job.required_skills}</strong>
                </div>

              </div>

              <div className="job-buttons">
                <button
                  className="edit-button"
                  onClick={() => handleEditJob(job)}
                >
                  ✏️ Edit
                </button>

                <button
                  className="delete-button"
                  onClick={() => handleDeleteJob(job.job_id)}
                >
                  🗑️ Delete
                </button>
              </div>

            </div>
          ))
        )}

      </div>

      <style>{`
        * {
          box-sizing: border-box;
        }

        .job-management-page {
          min-height: 100vh;
          padding: 40px;
          background: #f5f7fb;
        }

        .job-header {
          max-width: 1100px;
          margin: 0 auto 30px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .job-header h1 {
          margin: 0;
          font-size: 30px;
          color: #111827;
        }

        .job-header p {
          margin-top: 8px;
          color: #6b7280;
        }

        .back-button {
          border: none;
          background: #111827;
          color: white;
          padding: 11px 18px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 14px;
        }

        .job-action-bar {
          max-width: 1100px;
          margin: 0 auto 25px;
          background: white;
          padding: 20px 25px;
          border-radius: 14px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          box-shadow: 0 5px 20px rgba(0, 0, 0, 0.06);
        }

        .job-action-bar h2 {
          margin: 0;
          color: #111827;
        }

        .job-action-bar p {
          margin: 6px 0 0;
          color: #6b7280;
        }

        .add-job-button {
          border: none;
          background: #2563eb;
          color: white;
          padding: 12px 20px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
        }

        .job-form-card {
          max-width: 1100px;
          margin: 0 auto 30px;
          background: white;
          padding: 30px;
          border-radius: 16px;
          box-shadow: 0 8px 25px rgba(0, 0, 0, 0.08);
        }

        .job-form-card h2 {
          margin-top: 0;
          margin-bottom: 25px;
          color: #111827;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
        }

        .form-group label {
          margin-bottom: 7px;
          font-weight: 600;
          color: #374151;
          font-size: 14px;
        }

        .form-group input,
        .form-group select {
          padding: 12px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          font-size: 14px;
          outline: none;
          background: white;
        }

        .form-group input:focus,
        .form-group select:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
        }

        .form-buttons {
          display: flex;
          gap: 12px;
          margin-top: 25px;
        }

        .save-job-button,
        .cancel-job-button {
          border: none;
          padding: 11px 20px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .save-job-button {
          background: #16a34a;
          color: white;
        }

        .cancel-job-button {
          background: #e5e7eb;
          color: #374151;
        }

        .jobs-grid {
          max-width: 1100px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
        }

        .job-card {
          background: white;
          padding: 25px;
          border-radius: 16px;
          box-shadow: 0 8px 25px rgba(0, 0, 0, 0.08);
        }

        .job-card-top {
          display: flex;
          align-items: center;
          gap: 15px;
          padding-bottom: 20px;
          border-bottom: 1px solid #eee;
        }

        .company-logo {
          width: 55px;
          height: 55px;
          border-radius: 12px;
          background: #2563eb;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          font-weight: bold;
        }

        .job-card h2 {
          margin: 0 0 5px;
          color: #111827;
        }

        .job-card-top p {
          margin: 0;
          color: #6b7280;
        }

        .job-details {
          padding: 20px 0;
        }

        .detail-item {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          padding: 10px 0;
          border-bottom: 1px solid #f1f1f1;
        }

        .detail-item:last-child {
          border-bottom: none;
        }

        .detail-item span {
          color: #6b7280;
          font-size: 14px;
        }

        .detail-item strong {
          color: #111827;
          text-align: right;
          font-size: 14px;
        }

        .job-buttons {
          display: flex;
          gap: 10px;
          padding-top: 5px;
        }

        .edit-button,
        .delete-button {
          border: none;
          padding: 10px 16px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
        }

        .edit-button {
          background: #e8f0ff;
          color: #2563eb;
        }

        .delete-button {
          background: #feecec;
          color: #dc2626;
        }

        .empty-jobs {
          max-width: 1100px;
          margin: 30px auto;
          background: white;
          padding: 50px;
          text-align: center;
          border-radius: 16px;
          box-shadow: 0 5px 20px rgba(0, 0, 0, 0.06);
        }

        .empty-jobs p {
          color: #6b7280;
        }

        @media (max-width: 750px) {
          .job-management-page {
            padding: 20px;
          }

          .job-header {
            align-items: flex-start;
            gap: 15px;
          }

          .job-action-bar {
            flex-direction: column;
            align-items: flex-start;
            gap: 15px;
          }

          .form-grid {
            grid-template-columns: 1fr;
          }

          .jobs-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

    </div>
  );
}

export default JobManagement;