/**
 * server.js
 * ---------
 * Express application — production-ready version with:
 *   - Helmet (security headers)
 *   - CORS (locked to FRONTEND_URL)
 *   - Morgan (HTTP logging)
 *   - JWT auth routes
 *   - Submission history routes
 *   - Graceful shutdown
 */

"use strict";

require("dotenv").config();

const express   = require("express");
const helmet    = require("helmet");
const cors      = require("cors");
const morgan    = require("morgan");

const { submitLimiter }          = require("./rateLimiter");
const { validateSubmission }     = require("./validator");
const { executeSubmission }      = require("./executor");
const { optionalAuthenticate }   = require("./auth");
const { query }                  = require("./db");
const authRoutes                 = require("./routes/auth");
const submissionRoutes           = require("./routes/submissions");
const { getAllProblems, getProblemById } = require("../problems/problems");

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Security & Logging Middleware ────────────────────────────────────────────

app.set("trust proxy", 1); // needed for rate-limit behind Render's proxy

app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));

app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "50kb" }));

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/problems", (_req, res) => {
  res.json({ problems: getAllProblems() });
});

// Auth routes: POST /auth/register, POST /auth/login
app.use("/auth", authRoutes);

// Submission history: GET /submissions, GET /submissions/:id  (requires JWT)
app.use("/submissions", submissionRoutes);

/**
 * POST /submit
 * Rate-limited, optionally authenticated.
 * If a valid JWT is provided, the submission is saved to the DB.
 */
app.post("/submit", submitLimiter, optionalAuthenticate, async (req, res, next) => {
  try {
    // 1. Validate input
    const validation = validateSubmission(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { language, code, problemId } = req.body;
    const problem = getProblemById(problemId);

    // 2. Execute in Docker sandbox
    const verdict = await executeSubmission({ language, code, problem });

    // 3. Persist to DB if user is logged in
    if (req.user) {
      try {
        const saved = await query(
          `INSERT INTO submissions
             (user_id, problem_id, language, code, verdict, passed, total, results, error)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [
            req.user.id,
            problemId,
            language,
            code,
            verdict.verdict,
            verdict.passed,
            verdict.total,
            JSON.stringify(verdict.results),
            verdict.error || null,
          ]
        );
        verdict.submissionId = saved.rows[0].id;
      } catch (dbErr) {
        // DB save failing should NOT break the verdict response
        console.error("[submit] DB save failed:", dbErr.message);
      }
    }

    return res.json(verdict);

  } catch (err) {
    console.error("[submit] ERROR:", err);
    next(err);
  }
});

// ─── 404 & Error handlers ─────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error("[error]", err.message || err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    error: status < 500 ? err.message : "Internal server error.",
  });
});

// ─── Start + Graceful Shutdown ────────────────────────────────────────────────

const server = app.listen(PORT, () => {
  console.log(`\n🚀  Code Judge API — ${process.env.NODE_ENV || "development"}`);
  console.log(`    http://localhost:${PORT}\n`);
});

function shutdown(signal) {
  console.log(`\n[server] ${signal} received — shutting down gracefully`);
  server.close(() => {
    console.log("[server] HTTP server closed.");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000); // force quit after 10s
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT",  () => shutdown("SIGINT"));

module.exports = app;
