import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import {
  AgentWorkflowRunner,
  OmegaRuntime,
  ProviderRegistry,
  agentStep,
  chatCompletionsModel,
  createProviderFromModel,
  defineWorkflow,
  inputStep,
  outputStep,
} from "@future-agi/omega-core";
import { collectEvidence } from "./test-evidence.mjs";

const runs = fileURLToPath(new URL("./runs/", import.meta.url));
const intervalMs = 15 * 60 * 1000;
const overnightChecks = 25; // First at 00:00 and last no earlier than 06:00.

function log(directory, event, details = {}) {
  const entry = { at: new Date().toISOString(), event, ...details };
  appendFileSync(join(directory, "run.jsonl"), JSON.stringify(entry) + "\n");
  console.log(entry.at, event, JSON.stringify(details));
}

function saveText(path, content) {
  writeFileSync(path + ".tmp", content);
  renameSync(path + ".tmp", path);
}

function resolveProvider(model) {
  if (model.startsWith("local:")) {
    return chatCompletionsModel({
      id: model,
      model: model.slice("local:".length),
      baseUrl: process.env.LOCAL_MODEL_BASE_URL || "http://127.0.0.1:9931/v1",
      defaultMaxOutputTokens: 450,
    });
  }

  if (model.startsWith("upb:")) {
    const apiKey = process.env.UPB_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("Set UPB_API_KEY in .env or export it before running the agents.");
    }
    return chatCompletionsModel({
      id: model,
      model: model.slice("upb:".length),
      baseUrl: "https://ai-gateway.uni-paderborn.de/v1",
      apiKey,
      defaultMaxOutputTokens: 450,
    });
  }

  if (model.startsWith("openai:") && !process.env.OPENAI_API_KEY) {
    throw new Error("Set OPENAI_API_KEY in .env before running the agents.");
  }
  return createProviderFromModel(model);
}

async function runCheck(directory, { demo = false, resume = false, check = 1 } = {}) {
  const model = process.env.OMEGA_MODEL || "openai:gpt-4o-mini";
  const checkpointPath = join(directory, `checkpoint-${check}.json`);
  const saved = resume ? JSON.parse(readFileSync(checkpointPath, "utf8")) : undefined;
  if (saved && saved.model !== model) {
    throw new Error(`Resume needs the original OMEGA_MODEL (${saved.model}).`);
  }

  const provider = resolveProvider(model);
  const runtime = new OmegaRuntime({
    providers: new ProviderRegistry().register(provider),
  });

  const reviewer = {
    id: "test-triage",
    name: "Test Triage",
    model: provider.id,
    tools: [],
    instructions:
      "Review the measured results. A flaky test has both passes and failures. A test with " +
      "zero passes is a consistent failure. Use the supplied names, counts, and classifications. " +
      "Distinguish a timed assertion from a cart quantity error. Treat passing tests as evidence, not as problems.",
  };
  const writer = {
    id: "report-writer",
    name: "Report Writer",
    model: provider.id,
    tools: [],
    instructions:
      "Write a short Markdown morning note without code fences. Use the measured results as " +
      "the source of truth. In under 100 words, distinguish intermittent failures from consistent " +
      "failures and give a next step for each observed pattern. Label unverified causes as hypotheses. " +
      "Never claim a passing test failed or that a fix was applied or verified.",
  };

  const workflow = defineWorkflow({
    id: "flaky-test-hunter",
    name: "Flaky Test Hunter",
    steps: [
      inputStep(),
      agentStep("triage", reviewer, {
        input: "Measured test results:\n{{input.evidenceText}}",
      }),
      agentStep("report", writer, {
        input: "Measured test results:\n{{input.evidenceText}}\nTriage notes:\n{{nodes.triage.content}}",
      }),
      outputStep("final", { inputFrom: "nodes.report.content" }),
    ],
  }).workflow;

  const runner = new AgentWorkflowRunner({
    runtime,
    agents: [reviewer, writer],
    onEvent: async (event) => {
      if (event.kind !== "workflow.checkpointed") return;
      const checkpoint = event.checkpoint;
      saveText(checkpointPath, JSON.stringify({ model, checkpoint }, null, 2));
      log(directory, "checkpoint_saved", {
        check,
        phase: checkpoint.phase,
        completed: checkpoint.completedNodeIds,
        next: checkpoint.nextNodeIds,
      });

      if (demo && checkpoint.nextNodeIds.includes("report")) {
        console.log("\nTriage finished. Press Ctrl+C now, then run:");
        console.log(`./local.sh resume "${directory}"\n`);
        await sleep(10 * 60 * 1000);
      }
    },
  });

  log(directory, resume ? "check_resumed" : "check_started", {
    check,
    ...(saved && { next: saved.checkpoint.nextNodeIds }),
  });
  const input = saved?.checkpoint.state.input ?? (() => {
    const evidence = collectEvidence();
    log(directory, "test_batch_completed", { check, ...evidence });
    const testSummaries = evidence.tests.map(({ failedAttempts, ...test }) => ({
      ...test, firstFailure: failedAttempts[0],
    }));
    return { evidence, evidenceText: JSON.stringify({ ...evidence, tests: testSummaries }) };
  })();
  const result = saved
    ? await runner.resume(workflow, { input }, { checkpoint: saved.checkpoint })
    : await runner.run(workflow, { input });

  if (result.status !== "succeeded") {
    const error = result.output?.error;
    throw new Error(`Omega returned ${result.status}${error ? ": " + JSON.stringify(error) : ""}`);
  }
  if (typeof result.output !== "string" || !result.output.trim()) {
    throw new Error("Report Writer returned no Markdown.");
  }
  const timestamp = new Date().toISOString();
  const rows = input.evidence.tests.map((test) =>
    `| ${test.name} | ${test.passed} | ${test.failed} | ${test.classification} |`);
  const failures = input.evidence.tests.flatMap(({ name, failedAttempts: [first] }) => {
    if (!first) return [];
    const timing = first.delayMs === undefined ? "" : ` at a confirmation delay of ${first.delayMs} ms`;
    return [`- **${name}** (attempt ${first.attempt}${timing}): expected ${JSON.stringify(first.expected)}, got ${JSON.stringify(first.actual)}.`];
  });
  const resultTable = ["| Test | Passed | Failed | Result |", "| --- | ---: | ---: | --- |", ...rows].join("\n");
  saveText(join(directory, "morning-report.md"),
    `# Flaky Test Hunter morning report\n\nCheck ${check} · ${timestamp}\n\n` +
    `${input.evidence.fixture} Each test ran ${input.evidence.attempts} times.\n\n## Measured results\n\n${resultTable}\n\n` +
    (failures.length ? `## First failure for each affected test\n\n${failures.join("\n")}\n\n` : "") +
    `## Agent notes\n\n${result.output.trim()}\n`);
  log(directory, "check_succeeded", { check });
}

async function main() {
  const [mode = "check", resumeDirectory] = process.argv.slice(2);
  if (mode === "evidence") {
    console.log(JSON.stringify(collectEvidence(), null, 2));
    return;
  }
  if (mode === "resume") {
    if (!resumeDirectory || !existsSync(join(resumeDirectory, "checkpoint-1.json"))) {
      throw new Error("Run ./local.sh demo first, then use the exact resume command it prints.");
    }
    if (existsSync(join(resumeDirectory, "morning-report.md"))) {
      throw new Error("This run already has a finished report.");
    }
    await runCheck(resumeDirectory, { resume: true });
    console.log(`Report: ${join(resumeDirectory, "morning-report.md")}`);
    return;
  }
  if (!["check", "demo", "smoke", "overnight"].includes(mode)) {
    throw new Error("Choose evidence, check, demo, resume, smoke, or overnight.");
  }

  mkdirSync(runs, { recursive: true });
  const directory = mkdtempSync(join(runs, `${mode}-`));
  console.log(`Run folder: ${directory}`);
  if (mode === "check" || mode === "demo") {
    await runCheck(directory, { demo: mode === "demo" });
    console.log(`Report: ${join(directory, "morning-report.md")}`);
    return;
  }

  const checks = mode === "smoke" ? 2 : overnightChecks;
  const spacing = mode === "smoke" ? 2_000 : intervalMs;
  log(directory, "shift_started", { checks, intervalSeconds: spacing / 1000 });
  const start = performance.now();
  let succeeded = 0;
  for (let check = 1; check <= checks; check += 1) {
    const remaining = start + (check - 1) * spacing - performance.now();
    if (remaining > 0) await sleep(Math.ceil(remaining));
    try {
      await runCheck(directory, { check });
      succeeded += 1;
    } catch (error) {
      log(directory, "check_failed", { check, message: error.message });
      if (check === 1) throw error;
    }
  }
  log(directory, "shift_finished", {
    elapsedMinutes: Math.round((performance.now() - start) / 60_000),
    succeeded,
    failed: checks - succeeded,
  });
  if (succeeded !== checks) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
