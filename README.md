# Flaky Test Hunter

**Find out which failing tests are flaky and which fail every time.** Flaky Test Hunter reruns the same Node.js tests, keeps the pass/fail evidence, and writes a report so you know what to investigate without rerunning tests by hand.

[Verified demo results and restart log](docs/demo-evidence.md) · [SonarQube quality gate](https://sonarcloud.io/project/overview?id=mknasit_flaky-test-hunter)

## What it finds

The included checkout demo uses controlled timings so anyone can reproduce the results.

| Finding | Original test | With the timing fix |
| --- | --- | --- |
| The confirmation test checks after 50 ms, before some confirmations arrive. | **7 passed, 3 failed** | **10 passed, 0 failed** |
| The cart charges for one unit when the customer orders three. | **0 passed, 10 failed** | **0 passed, 10 failed** |

The first result is **flaky** because the same test both passes and fails. The second is a **repeatable bug**. Three control tests pass every time.

## How it works

| Agent | Job |
| --- | --- |
| **Test Failure Analyst** (`triage`) | Reads measured test counts and assertions. Separates intermittent failures from repeatable ones. |
| **Morning Reporter** (`report`) | Writes `morning-report.md` with the results, failure evidence, and what to check next. |

Node.js measures pass and fail counts. Omega saves a checkpoint between the agents so the report can finish after a restart. In the logs, `check_succeeded` means the workflow collected results and wrote the report, even when individual tests failed. Tirion implemented the optional timing fix. OpenAI Codex helped with the starter, test fixtures, and summary tool.

## Try it locally

With Node.js **22.18+**, run these commands to see the before-and-after results without a model or API key:

```sh
git clone https://github.com/mknasit/flaky-test-hunter.git
cd flaky-test-hunter
npm ci
npm run evidence
FLAKY_DEMO_FIXED=1 npm run evidence
```

To run the agents, copy `.env.example` to `.env` and start a local model. For Ollama, run `ollama pull qwen3:1.7b` and set:

```dotenv
OMEGA_MODEL=local:qwen3:1.7b
LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434/v1
```

Use the address and model ID from your own server if they differ. The example file uses port `9931` for the development setup. Run `npm run check` once and open the `morning-report.md` path it prints.

## Restart or run overnight

- **Restart test:** Run `npm run demo`. When it says **Triage finished**, press **Control+C**, then paste the resume command it prints. Look for `check_resumed` with `report` next.
- **Overnight run:** Run `npm run overnight`. On macOS, use `caffeinate -i npm run overnight` to keep the machine awake. Omega runs a batch every 15 minutes until the six-hour mark.
- **Summarize:** Run `npm run summary -- overnight-EXAMPLE`, replacing `overnight-EXAMPLE` with your run folder name. The original `run.jsonl` contains the timestamped evidence.
