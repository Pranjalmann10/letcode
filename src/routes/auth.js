/**
 * routes/auth.js
 * POST /auth/register
 * POST /auth/login
 */

"use strict";

const express = require("express");
const { registerUser, loginUser } = require("../auth");

const router = express.Router();

// POST /auth/register
router.post("/register", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ error: "Valid email is required." });
    }
    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const user = await registerUser(email.toLowerCase().trim(), password);
    return res.status(201).json({
      message: "Account created successfully.",
      user: { id: user.id, email: user.email },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
});

// POST /auth/login
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const { token, user } = await loginUser(email.toLowerCase().trim(), password);
    return res.json({ token, user });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
});

module.exports = router;
