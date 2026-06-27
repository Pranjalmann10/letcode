import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle, XCircle, Clock, AlertTriangle, Cpu, ExternalLink } from "lucide-react";
import api from "../api";

const VERDICT_ICONS = {
  ACCEPTED:            <CheckCircle  size={14} color="var(--green)" />,
  WRONG_ANSWER:        <XCircle      size={14} color="var(--red)" />,
  TIME_LIMIT_EXCEEDED: <Clock        size={14} color="var(--orange)" />,
  RUNTIME_ERROR:       <AlertTriangle size={14} color="var(--red)" />,
  COMPILE_ERROR:       <Cpu          size={14} color="var(--orange)" />,
};

const VERDICT_BADGE = {
  ACCEPTED:            "badge-green",
  WRONG_ANSWER:        "badge-red",
  TIME_LIMIT_EXCEEDED: "badge-orange",
  RUNTIME_ERROR:       "badge-red",
  COMPILE_ERROR:       "badge-orange",
};

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function Submissions() {
  const [submissions, setSubmissions] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [page,        setPage]        = useState(1);
  const [pagination,  setPagination]  = useState({});

  useEffect(() => {
    setLoading(true);
    api.get(`/submissions?page=${page}&limit=20`)
      .then((r) => {
        setSubmissions(r.data.submissions);
        setPagination(r.data.pagination);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="page">
      <div className="container">
        <div className="page-header">
          <h1>Submission History</h1>
          <p className="text-muted text-sm mt-1">Your past submissions across all problems</p>
        </div>

        <div className="card">
          {loading ? (
            <div className="loading-page"><div className="spinner" /> Loading…</div>
          ) : submissions.length === 0 ? (
            <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
              No submissions yet. <Link to="/">Solve a problem!</Link>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Problem</th>
                    <th>Language</th>
                    <th>Verdict</th>
                    <th>Score</th>
                    <th>Submitted</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link to={`/problems/${s.problem_id}`} style={{ fontWeight: 500 }}>
                          {s.problem_id}
                        </Link>
                      </td>
                      <td>
                        <span className="badge badge-blue" style={{ fontSize: "0.7rem" }}>
                          {s.language}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${VERDICT_BADGE[s.verdict] || "badge-blue"}`} style={{ gap: "0.3rem" }}>
                          {VERDICT_ICONS[s.verdict]}
                          {s.verdict.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td style={{ color: s.passed === s.total ? "var(--green)" : "var(--red)" }}>
                        {s.passed} / {s.total}
                      </td>
                      <td style={{ fontSize: "0.8rem" }}>{formatDate(s.created_at)}</td>
                      <td>
                        <Link to={`/problems/${s.problem_id}`} className="btn btn-ghost btn-sm">
                          <ExternalLink size={12} /> Retry
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1.5rem" }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}>
                    ← Prev
                  </button>
                  <span style={{ color: "var(--text-muted)", fontSize: "0.875rem", alignSelf: "center" }}>
                    Page {page} of {pagination.pages}
                  </span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => p + 1)} disabled={page === pagination.pages}>
                    Next →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
