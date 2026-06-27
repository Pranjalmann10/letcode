import { useEffect, useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import Editor from "@monaco-editor/react";
import toast from "react-hot-toast";
import { ArrowLeft, Play, RotateCcw } from "lucide-react";
import api from "../api";
import VerdictPanel from "../components/VerdictPanel";

const STARTER = {
  python: `# Read input from stdin
import sys
input_data = sys.stdin.read().split()

# Write your solution here

`,
  cpp: `#include <iostream>
#include <vector>
#include <sstream>
using namespace std;

int main() {
    // Read input from stdin
    
    return 0;
}
`,
  javascript: `const lines = [];
process.stdin.resume();
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => lines.push(...d.split('\\n')));
process.stdin.on('end', () => {
  // Parse lines[] and write your solution here
  
});
`,
};

export default function Problem() {
  const { id }           = useParams();
  const [problem,   setProblem]   = useState(null);
  const [language,  setLanguage]  = useState("python");
  const [code,      setCode]      = useState(STARTER.python);
  const [verdict,   setVerdict]   = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [fetching,  setFetching]  = useState(true);
  const editorRef = useRef(null);

  // Load problem metadata
  useEffect(() => {
    api.get("/problems")
      .then((r) => {
        const p = r.data.problems.find((x) => x.id === id);
        if (!p) toast.error("Problem not found");
        else setProblem(p);
      })
      .catch(() => toast.error("Failed to load problem"))
      .finally(() => setFetching(false));
  }, [id]);

  function handleLanguageChange(lang) {
    setLanguage(lang);
    setCode(STARTER[lang]);
    setVerdict(null);
  }

  async function handleSubmit() {
    if (!code.trim()) { toast.error("Code is empty"); return; }
    setLoading(true);
    setVerdict(null);
    try {
      const { data } = await api.post("/submit", { language, code, problemId: id });
      setVerdict(data);
      if (data.verdict === "ACCEPTED") toast.success("All test cases passed! 🎉");
      else toast.error(data.verdict.replace(/_/g, " "));
    } catch (err) {
      const msg = err.response?.data?.error || "Submission failed";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  if (fetching) return <div className="loading-page"><div className="spinner" /> Loading…</div>;
  if (!problem) return <div className="page"><div className="container"><p>Problem not found. <Link to="/">Go back</Link></p></div></div>;

  return (
    <div style={{ padding: "0.75rem 1rem", height: "calc(100vh - 56px)", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
        <Link to="/" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Back</Link>
        <h1 style={{ fontSize: "1rem", fontWeight: 600 }}>{problem.title}</h1>
      </div>

      {/* Main layout */}
      <div className="solve-layout" style={{ flex: 1 }}>
        {/* LEFT: Problem description */}
        <div className="solve-panel">
          <div className="panel-header">
            <h2>Description</h2>
            <span className="badge badge-blue">3 test cases</span>
          </div>
          <div className="panel-body problem-desc">
            <p>{problem.description}</p>

            <strong style={{ fontSize: "0.78rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Input Format
            </strong>
            <pre style={{ marginTop: "0.4rem" }}>{problem.inputFormat}</pre>

            <strong style={{ fontSize: "0.78rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginTop: "1rem", marginBottom: "0.5rem" }}>
              Examples
            </strong>
            {problem.examples.map((ex, i) => (
              <div key={i} className="example-block">
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>Example {i + 1}</div>
                <pre>Input:  {ex.input}{"\n"}Output: {ex.output}</pre>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Editor + Verdict */}
        <div className="solve-panel">
          {/* Toolbar */}
          <div className="editor-toolbar">
            <select
              className="input"
              style={{ width: "auto", minWidth: 140 }}
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              <option value="python">Python 3.11</option>
              <option value="cpp">C++ (GCC 13)</option>
              <option value="javascript">JavaScript (Node 20)</option>
            </select>

            <button
              onClick={() => { setCode(STARTER[language]); setVerdict(null); }}
              className="btn btn-ghost btn-sm"
              title="Reset to starter code"
            >
              <RotateCcw size={13} />
            </button>

            <button
              onClick={handleSubmit}
              disabled={loading}
              className="btn btn-primary"
              style={{ marginLeft: "auto" }}
            >
              {loading ? <><div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Running…</> : <><Play size={14} /> Submit</>}
            </button>
          </div>

          {/* Monaco Editor */}
          <div className="editor-wrapper">
            <Editor
              height="100%"
              language={language === "cpp" ? "cpp" : language}
              value={code}
              onChange={(v) => setCode(v || "")}
              onMount={(editor) => { editorRef.current = editor; }}
              theme="vs-dark"
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                lineNumbers: "on",
                tabSize: language === "python" ? 4 : 2,
                fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                fontLigatures: true,
                smoothScrolling: true,
                cursorBlinking: "smooth",
                renderLineHighlight: "all",
                padding: { top: 12, bottom: 12 },
              }}
            />
          </div>

          {/* Verdict */}
          {verdict && <VerdictPanel verdict={verdict} />}
        </div>
      </div>
    </div>
  );
}
