/**
 * problems.js
 * -----------
 * Hardcoded problem definitions with test cases.
 * Each problem has:
 *   - id:          unique slug used in API requests
 *   - title:       human-readable name
 *   - description: problem statement shown to users
 *   - inputFormat: explains how stdin is structured
 *   - examples:    sample inputs/outputs shown in GET /problems
 *   - testCases:   actual judge inputs/outputs (3 per problem)
 */

const problems = [
  {
    id: "two-sum",
    title: "Two Sum",
    description:
      "Given an array of integers and a target integer, find and print the two zero-based indices " +
      "of numbers that add up to the target. Assume exactly one solution exists. " +
      "Print the two indices separated by a space, smaller index first.",
    inputFormat:
      "Line 1: space-separated integers representing the array.\n" +
      "Line 2: target integer.",
    examples: [
      { input: "2 7 11 15\n9", output: "0 1" },
      { input: "3 2 4\n6",     output: "1 2" },
    ],
    testCases: [
      { input: "2 7 11 15\n9", expected: "0 1" },
      { input: "3 2 4\n6",     expected: "1 2" },
      { input: "3 3\n6",       expected: "0 1" },
    ],
  },

  {
    id: "reverse-string",
    title: "Reverse String",
    description:
      "Read a single string from stdin and print it reversed.",
    inputFormat: "A single line containing the string to reverse.",
    examples: [
      { input: "hello", output: "olleh" },
      { input: "world", output: "dlrow" },
    ],
    testCases: [
      { input: "hello",  expected: "olleh" },
      { input: "world",  expected: "dlrow" },
      { input: "abcdef", expected: "fedcba" },
    ],
  },

  {
    id: "fibonacci",
    title: "Fibonacci Number",
    description:
      "Given a non-negative integer N, print the Nth Fibonacci number. " +
      "The sequence is 0-indexed: fib(0) = 0, fib(1) = 1, fib(2) = 1, fib(3) = 2, …",
    inputFormat: "A single line containing the integer N.",
    examples: [
      { input: "5",  output: "5" },
      { input: "10", output: "55" },
    ],
    testCases: [
      { input: "5",  expected: "5"  },
      { input: "10", expected: "55" },
      { input: "0",  expected: "0"  },
    ],
  },
];

/**
 * Returns all problems (metadata only — no testCases exposed).
 */
function getAllProblems() {
  return problems.map(({ id, title, description, inputFormat, examples }) => ({
    id,
    title,
    description,
    inputFormat,
    examples,
  }));
}

/**
 * Looks up a single problem by its slug id.
 * Returns the full object including testCases, or undefined if not found.
 */
function getProblemById(id) {
  return problems.find((p) => p.id === id);
}

module.exports = { getAllProblems, getProblemById };
