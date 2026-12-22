import { readFileSync } from "node:fs";

function readEvents(file) {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .flatMap((line, index) => {
      if (!line.trim()) return [];
      try {
        return [JSON.parse(line)];
      } catch {
        throw new Error(`Invalid JSON on line ${index + 1} of ${file}.`);
      }
    });
}

function summarize(events) {
  const started = events.find(({ event }) => event === "shift_started");
  const finished = events.findLast(({ event }) => event === "shift_finished");
  const batches = events.filter(({ event }) => event === "test_batch_completed");
  if (batches.length === 0) {
    throw new Error("This log has no recorded test batches yet.");
  }

  const checksPassed = events.filter(({ event }) => event === "check_succeeded").length;
  const checksFailed = events.filter(({ event }) => event === "check_failed");
  const tests = new Map();

  for (const batch of batches) {
    for (const test of batch.tests) {
      const total = tests.get(test.name) ?? { passed: 0, failed: 0 };
      total.passed += test.passed;
      total.failed += test.failed;
      tests.set(test.name, total);
    }
  }

  const lines = [
    "# Flaky Test Hunter run summary",
    "",
    `- Started (UTC): ${started?.at ?? events[0].at}`,
    `- Last log entry (UTC): ${events.at(-1).at}`,
    `- Shift status: ${finished ? "Finished" : "No completion recorded"}`,
    `- Checks: ${checksPassed} succeeded, ${checksFailed.length} failed` +
      (started ? `, ${started.checks} scheduled` : ""),
    `- Test batches measured: ${batches.length}`,
    "",
    "## Test results across all measured attempts",
    "",
  ];

  for (const [name, { passed, failed }] of tests) {
    const classification = failed === 0 ? "always passed" : passed === 0 ? "always failed" : "flaky";
    lines.push(`- **${name}** — ${classification}, ${passed} passed, ${failed} failed.`);
  }

  if (checksFailed.length > 0) {
    lines.push("", "## Checks that did not finish successfully", "");
    for (const { check, message } of checksFailed) {
      lines.push(`- Check ${check}: ${message}`);
    }
  }

  return lines.join("\n");
}

try {
  const logFile = process.argv[2];
  if (!logFile) throw new Error("Usage: npm run summary -- path/to/run.jsonl");
  console.log(summarize(readEvents(logFile)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
