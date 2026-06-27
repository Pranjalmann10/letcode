import { CheckCircle, XCircle, Clock, AlertTriangle, Cpu } from "lucide-react";

const VERDICT_META = {
  ACCEPTED:             { icon: CheckCircle,   label: "Accepted",              cls: "badge-green",  titleCls: "verdict-ACCEPTED" },
  WRONG_ANSWER:         { icon: XCircle,       label: "Wrong Answer",          cls: "badge-red",    titleCls: "verdict-WRONG_ANSWER" },
  TIME_LIMIT_EXCEEDED:  { icon: Clock,         label: "Time Limit Exceeded",   cls: "badge-orange", titleCls: "verdict-TIME_LIMIT_EXCEEDED" },
  RUNTIME_ERROR:        { icon: AlertTriangle, label: "Runtime Error",         cls: "badge-red",    titleCls: "verdict-RUNTIME_ERROR" },
  COMPILE_ERROR:        { icon: Cpu,           label: "Compile Error",         cls: "badge-orange", titleCls: "verdict-COMPILE_ERROR" },
};

export default function VerdictPanel({ verdict }) {
  if (!verdict) return null;

  const meta = VERDICT_META[verdict.verdict] || { label: verdict.verdict, cls: "badge-blue", titleCls: "" };
  const Icon = meta.icon || CheckCircle;

  return (
    <div className="verdict-panel fade-in">
      <div className="verdict-header">
        <span className={`badge ${meta.cls}`} style={{ fontSize: "0.9rem", padding: "0.3rem 0.75rem" }}>
          <Icon size={15} />
          {meta.label}
        </span>
        <span style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
          {verdict.passed} / {verdict.total} test cases passed
        </span>
      </div>

      {/* Error detail */}
      {verdict.error && (
        <pre style={{
          background: "rgba(248,81,73,0.07)", border: "1px solid rgba(248,81,73,0.2)",
          borderRadius: "6px", padding: "0.75rem", fontSize: "0.78rem",
          color: "var(--red)", overflowX: "auto", marginBottom: "0.75rem"
        }}>
          {verdict.error}
        </pre>
      )}

      {/* Per-test-case breakdown */}
      <div className="test-results">
        {verdict.results.map((r) => (
          <div key={r.testCase} className={`test-case ${r.passed ? "pass" : "fail"}`}>
            <div>
              <span style={{ fontWeight: 600, color: r.passed ? "var(--green)" : "var(--red)" }}>
                {r.passed ? "✓" : "✗"} Test {r.testCase}
              </span>
              {!r.passed && (
                <div className="test-detail">
                  Expected: <code>{r.expected}</code> &nbsp;·&nbsp; Got: <code>{r.got || "(empty)"}</code>
                </div>
              )}
              {r.error && !r.passed && (
                <div className="test-detail" style={{ color: "var(--red)" }}>{r.error}</div>
              )}
            </div>
            <span style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>{r.time}</span>
          </div>
        ))}
      </div>

      {verdict.submissionId && (
        <p style={{ marginTop: "0.75rem", fontSize: "0.78rem", color: "var(--text-muted)" }}>
          Saved · ID: <code>{verdict.submissionId}</code>
        </p>
      )}
    </div>
  );
}
