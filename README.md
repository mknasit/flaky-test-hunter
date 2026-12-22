# Flaky Test Hunter

A Night Shift hackathon project that reruns tests and shows which ones sometimes pass and sometimes fail. Omega runs two JavaScript agents: **Test Triage** reads the measured results, and **Report Writer** writes a morning report. A saved checkpoint lets Omega resume at the report step after a restart.

The sample simulates an order confirmation arriving in 20 ms or 80 ms. A test that checks after 50 ms fails on the slower attempts. The control test waits for delivery and passes at both delays. The delays are controlled so anyone can reproduce the same results. Tirion added the optional fix for the timing-sensitive test. OpenAI Codex helped prepare the starter, local test setup, and log summary.

## 1. Try it without an AI model

Prerequisites: Git and Node.js 22.18 or newer. From a terminal:

```sh
git clone https://github.com/mknasit/flaky-test-hunter.git
cd flaky-test-hunter
node --version
npm ci
npm run evidence
FLAKY_DEMO_FIXED=1 npm run evidence
```

| Test | Default mode | Fixed mode |
| --- | --- | --- |
| Confirmation arrives within a fixed wait | 7 passed, 3 failed | 10 passed, 0 failed |
| Confirmation delivers the expected message | 10 passed, 0 failed | 10 passed, 0 failed |

A failed assertion is evidence the hunter uses to classify a test. A failed **check** means the test runner or workflow could not finish its work.

## 2. Run the two agents once

Start an OpenAI-compatible model server. For Ollama, start it, then run `ollama pull qwen3:1.7b`. Copy the example settings:

```sh
cp -n .env.example .env
```

If you use Ollama on its default port, set these two lines in `.env`:

```dotenv
OMEGA_MODEL=local:qwen3:1.7b
LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434/v1
```

For another server, use its API base URL and exact model ID. The supplied `.env.example` defaults to the development team's local llama.cpp setup on port 9931.

```sh
npm run check
```

Open `morning-report.md` in the run folder printed by the command. **Measured results** come from Node's test runner. **Agent notes** can suggest places to investigate.

[Omega installation](https://github.com/future-agi/omega/blob/main/docs/public-docs/get-started/installation.md) · [Ollama OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)

## 3. Test the schedule and restart

1. Run `npm run smoke`. It should finish two batches and print `shift_finished`.
2. Run `npm run demo`. When it says **Triage finished**, press **Control+C**.
3. Paste the resume command it printed. The log should show `check_resumed` with `report` next, then `check_succeeded`. The test batch should appear only once in the log.

[Omega crash-resume example](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow)

## 4. Run overnight and read the log

```sh
npm run overnight
```

On macOS, use `caffeinate -i npm run overnight` to prevent idle sleep. Keep the model server running. The workflow runs a batch immediately, then every 15 minutes, with a final batch at six hours. Leave this run uninterrupted and do the restart drill separately.

The run folder contains `run.jsonl`, the latest `morning-report.md`, and checkpoints. To summarize all completed batches, replace the path below with the path printed for your run:

```sh
npm run summary -- runs/overnight-EXAMPLE/run.jsonl
```

The summary reads the log directly, so it works without an AI model. It shows the start and latest log times, whether completion was recorded, check failures, and total passes and failures per test. For hackathon evidence, keep the original timestamped `run.jsonl`. API keys in `.env` and checkpoint files belong on your local machine.
