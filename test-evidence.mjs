import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const sample = fileURLToPath(new URL("./sample-app/", import.meta.url));
// Virtual-time inputs for the demo. All attempts run the same code and assertions.
const delays = [20, 20, 80, 20, 20, 80, 20, 20, 80, 20];
const expectedTests = [
  "confirmation arrives within a fixed wait",
  "confirmation delivers the expected message",
];

export function collectEvidence() {
  const tests = new Map(expectedTests.map((name) => [name, {
    name, passed: 0, failed: 0, failedAttempts: [],
  }]));

  for (const [index, delayMs] of delays.entries()) {
    const child = spawnSync(process.execPath, [
      "--test", "--test-reporter=./test-reporter.mjs", "confirmation.test.mjs",
    ], {
      cwd: sample,
      encoding: "utf8",
      env: { ...process.env, CONFIRMATION_DELAY_MS: String(delayMs) },
      timeout: 10_000,
    });
    if (child.error) throw child.error;
    if (child.status !== 0 && child.status !== 1) {
      throw new Error(`Sample test subprocess exited unexpectedly: ${child.status ?? child.signal}`);
    }

    const results = child.stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
    const validResults = results.length === tests.size &&
      new Set(results.map(({ name }) => name)).size === tests.size &&
      results.every(({ name, passed }) => tests.has(name) && typeof passed === "boolean") &&
      results.some(({ passed }) => !passed) === (child.status === 1);
    if (!validResults) {
      throw new Error(`Attempt ${index + 1} did not return valid test results: ${child.stderr.trim()}`);
    }
    for (const result of results) {
      const test = tests.get(result.name);
      if (result.passed) {
        test.passed += 1;
      } else {
        test.failed += 1;
        test.failedAttempts.push({
          attempt: index + 1,
          delayMs,
          expected: result.expected,
          actual: result.actual,
        });
      }
    }
  }

  return {
    attempts: delays.length,
    fixture: "Controlled demo: the first test asserts at 50 ms, while the control test waits until delivery. Both exercise 20 ms and 80 ms confirmation delays using virtual time.",
    tests: [...tests.values()].map((test) => ({
      ...test,
      classification: test.failed === 0 ? "always passed" : test.passed === 0 ? "always failed" : "flaky",
    })),
  };
}
