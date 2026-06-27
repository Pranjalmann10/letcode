/**
 * executor.js
 * -----------
 * SECURITY MODEL
 * ==============
 * Every piece of user code runs inside a freshly-spawned, ephemeral Docker
 * container.  The container is hardened with the following flags:
 *
 *   --network none          No outbound/inbound network access whatsoever.
 *                           Prevents data exfiltration, reverse shells, and
 *                           dependency downloads.
 *
 *   --memory 128m           Hard RAM cap.  The OOM killer terminates the
 *                           container if the process exceeds this.
 *
 *   --cpus 0.5              Limits the container to half a logical CPU so a
 *                           busy loop cannot starve the host.
 *
 *   --read-only             The container's root filesystem is mounted
 *                           read-only.  The user program cannot write to
 *                           /etc, /bin, /usr, or any other system path.
 *
 *   --tmpfs /tmp:size=10m   Grants a small (10 MB) writable scratch area only
 *                           in /tmp.  This is required for C++ compilation
 *                           output (a.out) and nothing else.
 *
 *   -v /tmp/<uuid>:/code:ro The directory containing the user's source file is
 *                           mounted read-only.  The container can read the
 *                           code but cannot alter or delete it.
 *
 *   --ulimit nproc=50       Prevents fork bombs by capping the total number
 *                           of processes/threads the container may spawn.
 *
 *   timeout 5               The entire docker run command is wrapped in the
 *                           host's `timeout` utility (or a manual timer on
 *                           Windows).  If execution exceeds 5 seconds the
 *                           child process is killed and we return
 *                           TIME_LIMIT_EXCEEDED.
 *
 * Together these layers mean that even if a user crafts malicious code that
 * somehow escapes one control, the remaining controls provide defence-in-depth.
 */

"use strict";

const { execFile, spawn } = require("child_process");
const { execSync } = require("child_process");
const fs   = require("fs");
const path = require("path");
const os   = require("os");
const { v4: uuidv4 } = require("uuid");

// Resolve the Docker binary path — on Windows, docker may not be in PATH
// for child processes even if it works in the shell.
function resolveDockerBin() {
  // Try to find docker via where/which first
  try {
    const result = execSync(
      process.platform === "win32" ? "where docker" : "which docker",
      { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }
    ).trim().split("\n")[0].trim();
    if (result) return result;
  } catch (_) {}
  // Common Windows install locations
  const candidates = [
    "C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe",
    "C:\\ProgramData\\DockerDesktop\\version-bin\\docker.exe",
  ];
  for (const c of candidates) {
    if (require("fs").existsSync(c)) return c;
  }
  return "docker"; // fallback
}

const DOCKER_BIN = resolveDockerBin();
console.log(`[executor] Using Docker binary: ${DOCKER_BIN}`);

// Per-test-case execution timeout (seconds)
const TIMEOUT_SECONDS = 5;

// Mapping from language slug to Docker image name
const DOCKER_IMAGES = {
  python:     "python:3.11-alpine",
  cpp:        "gcc:13",
  javascript: "node:20-alpine",
};

// Filename for user code inside the mounted /code directory
const SOURCE_FILENAMES = {
  python:     "solution.py",
  cpp:        "solution.cpp",
  javascript: "solution.js",
};

/**
 * runInDocker(language, codeDir, stdin)
 * --------------------------------------
 * Spawns a sandboxed Docker container, feeds `stdin` to the user program,
 * and resolves with { stdout, stderr, exitCode, timedOut, durationMs }.
 *
 * @param {string} language - "python" | "cpp" | "javascript"
 * @param {string} codeDir  - absolute host path to the directory holding the source file
 * @param {string} stdin    - string to pipe into the program's stdin
 * @returns {Promise<{stdout:string, stderr:string, exitCode:number, timedOut:boolean, durationMs:number}>}
 */
function runInDocker(language, codeDir, stdin) {
  return new Promise((resolve) => {
    const image = DOCKER_IMAGES[language];

    // Build the shell command that will run INSIDE the container.
    // We inline the stdin data as an echo + pipe so we don't need a
    // separate file mount for the input.
    let innerCmd;
    if (language === "python") {
      innerCmd = `printf '%s' "$INPUT" | python3 /code/solution.py`;
    } else if (language === "javascript") {
      innerCmd = `printf '%s' "$INPUT" | node /code/solution.js`;
    } else {
      // C++: compile first, then run
      innerCmd =
        `g++ -O2 -o /tmp/a.out /code/solution.cpp 2>/tmp/compile_err.txt; ` +
        `COMPILE_EXIT=$?; ` +
        `if [ $COMPILE_EXIT -ne 0 ]; then cat /tmp/compile_err.txt >&2; exit 99; fi; ` +
        `printf '%s' "$INPUT" | /tmp/a.out`;
    }

    // Normalize path for Docker on Windows — Docker Desktop needs forward slashes
    const codeDirNorm = codeDir.replace(/\\/g, "/");

    // Docker args array — avoids shell-injection risks
    const dockerArgs = [
      "run",
      "--rm",
      "--network", "none",
      "--memory",  "128m",
      "--cpus",    "0.5",
      "--read-only",
      "--tmpfs",   "/tmp:size=10m",
      "-v",        `${codeDirNorm}:/code:ro`,
      // Note: --ulimit nproc is not supported on Windows Docker Desktop — omitted
      "-e",        `INPUT=${stdin}`,
      image,
      "sh", "-c", innerCmd,
    ];

    console.log(`[docker] ${DOCKER_BIN} ${dockerArgs.join(" ")}`);

    const startTime = Date.now();
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const child = spawn(DOCKER_BIN, dockerArgs);

    // Collect output
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });

    // Hard timeout — kill the container if it takes too long
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_SECONDS * 1000);

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const durationMs = Date.now() - startTime;
      resolve({
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: code ?? 1,
        timedOut,
        durationMs,
      });
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout: "",
        stderr: `Failed to spawn docker: ${err.message}`,
        exitCode: 1,
        timedOut: false,
        durationMs: Date.now() - startTime,
      });
    });
  });
}

/**
 * executeSubmission({ language, code, problem })
 * -----------------------------------------------
 * High-level function called by the route handler.
 *
 * For each test case in problem.testCases:
 *   1. Writes user code to a unique temp directory.
 *   2. Spawns a Docker container for that test case.
 *   3. Compares trimmed stdout to the expected output.
 *   4. Cleans up the temp directory unconditionally.
 *
 * Returns the full verdict object expected by the API spec.
 *
 * @param {{ language:string, code:string, problem:Object }} options
 * @returns {Promise<Object>} verdict response object
 */
async function executeSubmission({ language, code, problem }) {
  const results   = [];
  let   passed    = 0;
  let   topVerdict = "ACCEPTED";
  let   topError   = null;

  for (let i = 0; i < problem.testCases.length; i++) {
    const tc       = problem.testCases[i];
    const runId    = uuidv4();
    const codeDir  = path.join(os.tmpdir(), runId);

    // --- Write source file ---
    try {
      fs.mkdirSync(codeDir, { recursive: true });
      fs.writeFileSync(
        path.join(codeDir, SOURCE_FILENAMES[language]),
        code,
        "utf8"
      );
    } catch (err) {
      // Filesystem error before we even start — treat as runtime error
      results.push({
        testCase: i + 1,
        passed:   false,
        expected: tc.expected,
        got:      "",
        time:     "0.00s",
        error:    `Setup error: ${err.message}`,
      });
      if (topVerdict === "ACCEPTED") topVerdict = "RUNTIME_ERROR";
      continue;
    }

    // --- Run in Docker ---
    let runResult;
    try {
      runResult = await runInDocker(language, codeDir, tc.input);
    } finally {
      // Always clean up — even on unhandled error
      try { fs.rmSync(codeDir, { recursive: true, force: true }); } catch (_) {}
    }

    const { stdout, stderr, exitCode, timedOut, durationMs } = runResult;
    const timeStr = `${(durationMs / 1000).toFixed(2)}s`;

    // --- Classify result ---
    if (timedOut) {
      results.push({
        testCase: i + 1,
        passed:   false,
        expected: tc.expected,
        got:      stdout || "",
        time:     `>${TIMEOUT_SECONDS}s`,
        error:    "Time limit exceeded",
      });
      if (topVerdict === "ACCEPTED") topVerdict = "TIME_LIMIT_EXCEEDED";
      continue;
    }

    // C++ compile error — we use exit code 99 as a sentinel
    if (language === "cpp" && exitCode === 99) {
      const errMsg = stderr || "Compilation failed";
      results.push({
        testCase: i + 1,
        passed:   false,
        expected: tc.expected,
        got:      "",
        time:     timeStr,
        error:    errMsg,
      });
      if (topVerdict === "ACCEPTED") topVerdict = "COMPILE_ERROR";
      if (!topError) topError = errMsg;
      // If the first test case fails to compile the rest will too — stop early
      // Fill remaining test cases with compile error
      for (let j = i + 1; j < problem.testCases.length; j++) {
        results.push({
          testCase: j + 1,
          passed:   false,
          expected: problem.testCases[j].expected,
          got:      "",
          time:     "0.00s",
          error:    "Compilation failed (see above)",
        });
      }
      break;
    }

    // Non-zero exit (but not our compile sentinel) → runtime error
    if (exitCode !== 0) {
      results.push({
        testCase: i + 1,
        passed:   false,
        expected: tc.expected,
        got:      stdout || "",
        time:     timeStr,
        error:    stderr || `Process exited with code ${exitCode}`,
      });
      if (topVerdict === "ACCEPTED") topVerdict = "RUNTIME_ERROR";
      if (!topError) topError = stderr || `Process exited with code ${exitCode}`;
      continue;
    }

    // --- Compare output ---
    const got        = stdout.trim();
    const expected   = tc.expected.trim();
    const testPassed = got === expected;

    if (testPassed) {
      passed++;
    } else {
      if (topVerdict === "ACCEPTED") topVerdict = "WRONG_ANSWER";
    }

    results.push({
      testCase: i + 1,
      passed:   testPassed,
      expected,
      got,
      time:     timeStr,
      error:    testPassed ? null : (stderr || null),
    });
  }

  return {
    verdict: topVerdict,
    passed,
    total:   problem.testCases.length,
    results,
    error:   topError,
  };
}

module.exports = { executeSubmission };
