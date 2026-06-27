/**
 * validator.js
 * ------------
 * Validates all fields of an incoming POST /submit request body.
 *
 * Checks performed (in order):
 *   1. language must be one of the supported values
 *   2. code must be a non-empty string
 *   3. code must not exceed 10 000 characters
 *   4. problemId must map to a known problem
 *   5. code must not contain any dangerous patterns
 *
 * Returns { valid: true } on success, or
 *         { valid: false, error: "<human-readable reason>" } on failure.
 */

const { getProblemById } = require("../problems/problems");

// Languages we know how to execute inside Docker
const SUPPORTED_LANGUAGES = new Set(["python", "cpp", "javascript"]);

// Max code length (characters)
const MAX_CODE_LENGTH = 10_000;

/**
 * Dangerous substrings that could be used to escape the sandbox or
 * perform filesystem / network / process operations even inside the
 * container.  This is a defence-in-depth layer — Docker flags already
 * isolate the container, but blocking these at the API layer prevents
 * obvious attack attempts from being submitted at all.
 */
const DANGEROUS_PATTERNS = [
  "import os",
  "import subprocess",
  "require('child_process')",
  'require("child_process")',
  "require('fs')",
  'require("fs")',
  "system(",
  "exec(",
  "fork(",
  "__import__",
];

/**
 * validateSubmission(body)
 * Validates a raw request body object.
 *
 * @param {Object} body - The parsed JSON request body
 * @returns {{ valid: boolean, error?: string }}
 */
function validateSubmission(body) {
  const { language, code, problemId } = body;

  // --- 1. Language check ---
  if (!language || !SUPPORTED_LANGUAGES.has(language)) {
    return {
      valid: false,
      error: `Unsupported language "${language}". Must be one of: python, cpp, javascript.`,
    };
  }

  // --- 2. Code presence check ---
  if (!code || typeof code !== "string" || code.trim().length === 0) {
    return {
      valid: false,
      error: "Code is required and must be a non-empty string.",
    };
  }

  // --- 3. Code length check ---
  if (code.length > MAX_CODE_LENGTH) {
    return {
      valid: false,
      error: `Code exceeds the maximum allowed length of ${MAX_CODE_LENGTH} characters.`,
    };
  }

  // --- 4. Problem existence check ---
  if (!problemId || !getProblemById(problemId)) {
    return {
      valid: false,
      error: `Unknown problem "${problemId}". Use GET /problems to see available problems.`,
    };
  }

  // --- 5. Dangerous pattern check ---
  for (const pattern of DANGEROUS_PATTERNS) {
    if (code.includes(pattern)) {
      return {
        valid: false,
        error: `Code contains a forbidden pattern: "${pattern}".`,
      };
    }
  }

  return { valid: true };
}

module.exports = { validateSubmission };
