/**
 * routes/submissions.js
 * GET /submissions       — paginated list for the logged-in user
 * GET /submissions/:id   — single submission detail
 */

"use strict";

const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../auth");

const router = express.Router();

// All submission routes require auth
router.use(authenticate);

// GET /submissions?page=1&limit=20&problemId=two-sum
router.get("/", async (req, res, next) => {
  try {
    const page      = Math.max(1, parseInt(req.query.page)  || 1);
    const limit     = Math.min(50, parseInt(req.query.limit) || 20);
    const offset    = (page - 1) * limit;
    const problemId = req.query.problemId || null;

    let sql = `
      SELECT id, problem_id, language, verdict, passed, total, created_at, error
      FROM submissions
      WHERE user_id = $1
    `;
    const params = [req.user.id];

    if (problemId) {
      params.push(problemId);
      sql += ` AND problem_id = $${params.length}`;
    }

    sql += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await query(sql, params);

    // Also get total count for pagination
    let countSql = "SELECT COUNT(*) FROM submissions WHERE user_id = $1";
    const countParams = [req.user.id];
    if (problemId) {
      countParams.push(problemId);
      countSql += ` AND problem_id = $2`;
    }
    const countResult = await query(countSql, countParams);
    const total = parseInt(countResult.rows[0].count);

    return res.json({
      submissions: result.rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// GET /submissions/:id
router.get("/:id", async (req, res, next) => {
  try {
    const result = await query(
      "SELECT * FROM submissions WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Submission not found." });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
