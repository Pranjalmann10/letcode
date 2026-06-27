# Mini Code Judge

A production-hardened, Docker-sandboxed code execution engine that accepts user-submitted code via a REST API, runs it in an isolated container, and returns a structured verdict — just like LeetCode's judge. Built to demonstrate real-world concerns around **process isolation**, **resource capping**, and **abuse prevention**.

---

## Tech Stack

- **Runtime**: Node.js 18+ with Express
- **Containerization**: Docker (one fresh container spawned per test-case execution)
- **Rate Limiting**: `express-rate-limit` (10 requests / 15 min / IP)
- **ID Generation**: `uuid` (v4) for unique temp directories
- **Supported Languages**: Python 3.11, C++17 (GCC 13), JavaScript (Node.js 20)

---

## Architecture

```
HTTP Client
     │
     ▼
┌──────────────┐
│  Express API  │  ◄── rate limiter (10 req/15 min/IP)
│  server.js    │
└──────┬───────┘
       │  validate → load problem → loop over test cases
       ▼
┌──────────────┐        ┌─────────────────────────────────┐
│  executor.js  │───────►│  Docker container (per test case) │
│               │        │  --network none                   │
│  1. write code│        │  --memory 128m                    │
│     to /tmp/  │        │  --cpus 0.5                       │
│     <uuid>/   │        │  --read-only                      │
│  2. docker run│        │  --tmpfs /tmp:size=10m            │
│  3. compare   │        │  -v /tmp/<uuid>:/code:ro          │
│     output    │        │  --ulimit nproc=50                │
│  4. cleanup   │        │  timeout: 5s                      │
└───────────────┘        └─────────────────────────────────┘
```

Each submission is broken into **per-test-case runs**. The user's source file is written to a unique `/tmp/<uuid>/` directory on the host and mounted read-only into a throwaway container. The container is destroyed after execution (`--rm`).

---

## Prerequisites

| Tool   | Version   | Purpose                           |
|--------|-----------|-----------------------------------|
| Docker | 24+       | Container runtime                 |
| Node.js| 18+       | API server                        |
| npm    | 9+        | Dependency management             |

> **Important**: Docker must be running on the host. The API spawns sibling containers via the host Docker daemon.

---

## Running Locally

### Option A — Native (recommended for development)

```bash
# 1. Clone / enter the project directory
cd code-judge

# 2. Install dependencies
npm install

# 3. Pull the language images (one-time setup, can take a few minutes)
docker pull python:3.11-alpine
docker pull gcc:13-alpine
docker pull node:20-alpine

# 4. Start the API
npm start
# → 🚀  Code Judge API running on http://localhost:3000
```

### Option B — Docker Compose

```bash
# Mounts the Docker socket so the API container can spawn sibling containers
docker compose up --build
```

---

## API Reference

### `GET /health`

Liveness check.

```bash
curl http://localhost:3000/health
```

**Response**:
```json
{ "status": "ok" }
```

---

### `GET /problems`

Returns all available problems with descriptions and examples (test-case inputs/outputs are not exposed).

```bash
curl http://localhost:3000/problems
```

**Response** (truncated):
```json
{
  "problems": [
    {
      "id": "two-sum",
      "title": "Two Sum",
      "description": "Given an array of integers and a target integer, find and print the two zero-based indices...",
      "inputFormat": "Line 1: space-separated integers...\nLine 2: target integer.",
      "examples": [
        { "input": "2 7 11 15\n9", "output": "0 1" }
      ]
    },
    ...
  ]
}
```

---

### `POST /submit`

Submit code for evaluation against all test cases.

**Request body**:
```json
{
  "language": "python",
  "problemId": "two-sum",
  "code": "nums = list(map(int, input().split()))\ntarget = int(input())\nfor i in range(len(nums)):\n    for j in range(i+1, len(nums)):\n        if nums[i] + nums[j] == target:\n            print(i, j)"
}
```

**Response**:
```json
{
  "verdict": "ACCEPTED",
  "passed": 3,
  "total": 3,
  "results": [
    { "testCase": 1, "passed": true, "expected": "0 1", "got": "0 1", "time": "0.21s", "error": null },
    { "testCase": 2, "passed": true, "expected": "1 2", "got": "1 2", "time": "0.19s", "error": null },
    { "testCase": 3, "passed": true, "expected": "0 1", "got": "0 1", "time": "0.20s", "error": null }
  ],
  "error": null
}
```

**Possible verdict values**:

| Verdict               | Meaning                                            |
|-----------------------|----------------------------------------------------|
| `ACCEPTED`            | All test cases passed                              |
| `WRONG_ANSWER`        | Output didn't match expected on ≥1 test case       |
| `TIME_LIMIT_EXCEEDED` | Container ran > 5 seconds                          |
| `RUNTIME_ERROR`       | Non-zero exit code (crash, uncaught exception, …)  |
| `COMPILE_ERROR`       | C++ failed to compile                              |

---

#### Example — Python (Two Sum)

```bash
curl -X POST http://localhost:3000/submit \
  -H "Content-Type: application/json" \
  -d '{
    "language": "python",
    "problemId": "two-sum",
    "code": "nums = list(map(int, input().split()))\ntarget = int(input())\nfor i in range(len(nums)):\n    for j in range(i+1, len(nums)):\n        if nums[i] + nums[j] == target:\n            print(i, j)"
  }'
```

#### Example — JavaScript (Reverse String)

```bash
curl -X POST http://localhost:3000/submit \
  -H "Content-Type: application/json" \
  -d '{
    "language": "javascript",
    "problemId": "reverse-string",
    "code": "const lines = require(\"readline\").createInterface({ input: process.stdin });\nlines.on(\"line\", l => { console.log(l.split(\"\").reverse().join(\"\")) });"
  }'
```

#### Example — C++ (Fibonacci)

```bash
curl -X POST http://localhost:3000/submit \
  -H "Content-Type: application/json" \
  -d '{
    "language": "cpp",
    "problemId": "fibonacci",
    "code": "#include<iostream>\nusing namespace std;\nint main(){\n  int n; cin>>n;\n  long long a=0,b=1;\n  for(int i=0;i<n;i++){long long c=a+b;a=b;b=c;}\n  cout<<a<<endl;\n}"
  }'
```

---

## Security Measures

The executor applies multiple independent layers of isolation — defence-in-depth means that bypassing one control does not expose the host.

### 1 · Network Isolation (`--network none`)
The container has **zero network access** — no outbound connections, no DNS, no loopback to the host. This prevents:
- Downloading malware or exfiltrating data
- Reverse shells
- Accessing internal services (SSRF)

### 2 · Memory & CPU Caps (`--memory 128m`, `--cpus 0.5`)
- The OOM killer terminates any process that exceeds 128 MB of RAM.
- The container is pinned to 0.5 logical CPUs, so a tight loop cannot monopolise the host.

### 3 · Read-Only Filesystem (`--read-only`)
The container's root filesystem is mounted immutable. The user program cannot write to `/etc`, `/bin`, `/usr`, or any system path. Only `/tmp` (via `--tmpfs`) is writable.

### 4 · Process Limits (`--ulimit nproc=50`)
Fork bombs are defeated by hard-capping the total number of processes and threads the container may spawn to 50.

### 5 · Execution Timeout (5 seconds)
Each `docker run` invocation is monitored by a Node.js timer. If the child process does not exit within 5 seconds it is killed with `SIGKILL`, and the verdict `TIME_LIMIT_EXCEEDED` is returned. This guards against infinite loops and sleep-based stalling.

### 6 · Read-Only Code Mount (`-v /tmp/<uuid>:/code:ro`)
The directory containing the user's source file is mounted **read-only**. Even if execution escapes the read-only root, it cannot modify its own source or inject code into subsequent test cases.

### 7 · Code-Level Pattern Blocking (`validator.js`)
As a first line of defence, the API rejects submissions containing known-dangerous patterns (`import os`, `import subprocess`, `require('child_process')`, `system(`, `exec(`, `fork(`, `__import__`, etc.) before a container is even spawned.

---

## Rate Limiting

`POST /submit` is protected by `express-rate-limit`:

| Setting        | Value                    |
|----------------|--------------------------|
| Window         | 15 minutes               |
| Max requests   | 10 per IP per window     |
| Response (429) | `{ "error": "Too many submissions. Try again in 15 minutes." }` |

Standard `RateLimit-*` HTTP headers are included in every response so clients can check their remaining quota without hitting the limit.

---

## Adding a New Problem

1. Open [`problems/problems.js`](problems/problems.js).
2. Append a new entry to the `problems` array following the existing schema:

```js
{
  id: "my-new-problem",           // used in API requests
  title: "My New Problem",
  description: "...",
  inputFormat: "...",
  examples: [
    { input: "...", output: "..." },
  ],
  testCases: [                     // hidden from GET /problems
    { input: "...", expected: "..." },
    { input: "...", expected: "..." },
    { input: "...", expected: "..." },
  ],
},
```

3. Restart the API. No other changes needed.

**Tips**:
- Keep `input` / `expected` values trim-compatible (the judge trims both sides before comparing).
- Test your expected output manually with each supported language before committing.

---

## Keywords

Docker · sandboxing · process isolation · rate limiting · REST API · Node.js · Express · code execution · online judge · container security · defence-in-depth · ulimit · read-only filesystem · network isolation
