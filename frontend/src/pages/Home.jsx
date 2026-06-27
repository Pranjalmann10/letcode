import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Code2, Zap, Shield } from "lucide-react";
import api from "../api";

export default function Home() {
  const [problems, setProblems] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    api.get("/problems")
      .then((r) => setProblems(r.data.problems))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      {/* Hero */}
      <div style={{
        background: "linear-gradient(180deg, rgba(88,166,255,0.05) 0%, transparent 100%)",
        borderBottom: "1px solid var(--border)", padding: "3.5rem 0 2.5rem",
        textAlign: "center",
      }}>
        <div className="container">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <Code2 size={28} color="var(--accent)" />
            <h1 style={{ fontSize: "2.25rem", fontWeight: 700 }}>
              Mini Code Judge
            </h1>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: "1.05rem", maxWidth: 520, margin: "0 auto 2rem" }}>
            Write, run, and judge code in Python, C++, and JavaScript — inside a Docker sandbox.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "1.5rem", flexWrap: "wrap" }}>
            {[
              { icon: Zap,    text: "5s execution timeout" },
              { icon: Shield, text: "Network-isolated containers" },
              { icon: Code2,  text: "Python · C++ · JavaScript" },
            ].map(({ icon: Icon, text }) => (
              <span key={text} style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                <Icon size={14} color="var(--accent)" /> {text}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Problem list */}
      <div className="page">
        <div className="container">
          <div className="page-header">
            <h2 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Problems</h2>
            <p className="text-muted text-sm mt-1">Pick a problem and start coding</p>
          </div>

          {loading ? (
            <div className="loading-page"><div className="spinner" /> Loading…</div>
          ) : (
            <div className="problem-grid">
              {problems.map((p, i) => (
                <Link key={p.id} to={`/problems/${p.id}`} className="problem-card fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" }}>
                    <h3>{p.title}</h3>
                    <ArrowRight size={16} color="var(--text-muted)" />
                  </div>
                  <p>{p.description}</p>
                  <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.4rem" }}>
                    <span className="badge badge-blue" style={{ fontSize: "0.7rem" }}>3 test cases</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
