# Flaky Test Hunter

A WeMakeDevs Night Shift hackathon project that reruns tests and turns their results into a morning report. It tells a developer which tests are intermittent, which fail consistently, and which pass every time. The checkout app is a controlled sample so the results are reproducible.

## What runs overnight

| Part | What it does | What it leaves behind |
| --- | --- | --- |
| Node.js test runner | Runs the same five tests in each of ten attempts. It records what actually passed and failed. | Measured counts and failed assertions in `run.jsonl`. |
| Test Triage agent | Reads the measured results and identifies which failure patterns need attention. | Triage findings saved in an Omega checkpoint. |
| Report Writer agent | Turns those findings into a report with a results table and suggested next steps. | `morning-report.md`. |
| Omega | Starts each batch, hands the results between the agents, and saves their progress for a restart. | Timestamps, check outcomes, and checkpoints. |
| Tirion | Helped develop the optional timing fix used in the before-and-after demo. | The change that enables `FLAKY_DEMO_FIXED=1`. |
| SonarQube Cloud | Scans the JavaScript project pushed to GitHub. | A quality-gate result for the `main` branch. |

The agents use a configured model to explain the evidence. Node.js supplies the counts. OpenAI Codex helped with the starter, local setup, additional sample tests, and log-summary tool.

## 1. Try it without an AI model

Install Git and Node.js 22.18 or newer, then run:

```sh
git clone https://github.com/mknasit/flaky-test-hunter.git
cd flaky-test-hunter
node --version
npm ci
npm run evidence
FLAKY_DEMO_FIXED=1 npm run evidence
```

| Test | What it checks | Default mode | Fixed mode |
| --- | --- | --- | --- |
| Confirmation arrives within a fixed wait | A 50 ms check sees confirmations that arrive in 20 ms, but misses the ones that arrive in 80 ms. | **Flaky** · 7 pass, 3 fail | **Always passed** · 10 pass, 0 fail |
| Confirmation delivers the expected message | The message is correct once the confirmation arrives. | **Always passed** · 10 pass, 0 fail | **Always passed** · 10 pass, 0 fail |
| Empty cart totals zero | A cart with no items costs zero cents. | **Always passed** · 10 pass, 0 fail | **Always passed** · 10 pass, 0 fail |
| Cart totals one unit at its listed price | One unit priced at 500 cents costs 500 cents. | **Always passed** · 10 pass, 0 fail | **Always passed** · 10 pass, 0 fail |
| Cart totals all units of the same item | Three units priced at 500 cents should cost 1,500 cents. The sample cart counts only one unit. | **Always failed** · 0 pass, 10 fail | **Always failed** · 0 pass, 10 fail |

| Result | What it means |
| --- | --- |
| **Pass** | An assertion got the expected result in one attempt. |
| **Fail** | The actual result differed from the expected result in one attempt. |
| **Flaky** | The same test both passed and failed across the measured attempts. |
| **Always failed** | The test failed on every attempt. In this example the reproducible cause is the cart's quantity bug. |
| **Check succeeded** | Omega processed the test evidence and wrote a report. A successful check can include tests that failed. |
| **Check failed** | The test runner or workflow could not complete its work, for example because the model server stopped responding. |

The optional fixed mode waits for the confirmation before asserting. It changes the timing-sensitive test only. The cart regression remains so the report can still distinguish a reproducible bug from a flaky test.

## 2. Connect a model and run the agents

Copy the settings template with `cp -n .env.example .env` and choose a model setup below.

### Local model

| Model setup | `LOCAL_MODEL_BASE_URL` | `OMEGA_MODEL` |
| --- | --- | --- |
| This team's local llama.cpp setup | `http://127.0.0.1:9931/v1` | `local:qwen3-1.7b` |
| Ollama on its default port, after running `ollama pull qwen3:1.7b` | `http://127.0.0.1:11434/v1` | `local:qwen3:1.7b` |
| Another OpenAI-compatible local server | Its API base address, generally ending in `/v1` | `local:` followed by the exact model ID it serves |

`127.0.0.1` means the model is running on the same computer as Omega. Use the port your server listens on. If Ollama isn't running, start it with `ollama serve` in a separate terminal. Keep the model server open while the agents run.

### University of Paderborn gateway

If you have access to the university's gateway, replace `OMEGA_MODEL` in `.env` with:

```dotenv
OMEGA_MODEL=upb:kiconnect.mistralai-mistral-small-4-119b-2603
```

Export your gateway key as `UPB_API_KEY` in the terminal running Omega, or set it in your local `.env` file. Keep the key and `.env` private. Omega sends its model requests to the university gateway at `https://ai-gateway.uni-paderborn.de/v1`. The `LOCAL_MODEL_BASE_URL` setting applies only to local models.

### Run a check

```sh
npm run check
```

Open `morning-report.md` in the printed run folder. Its measured-results table comes from the test runner. The agent notes explain possible causes and next steps.

[Omega installation](https://github.com/future-agi/omega/blob/main/docs/public-docs/get-started/installation.md) · [Ollama OpenAI compatibility](https://docs.ollama.com/api/openai-compatibility)

## 3. Test the schedule and restart

1. Run `npm run smoke`. It should finish two batches and print `shift_finished`.
2. Run `npm run demo`. When it says **Triage finished**, press **Control+C**.
3. Paste the resume command it printed using the same `OMEGA_MODEL` and credentials. The log should show `check_resumed` with `report` next, then `check_succeeded`. The test batch should appear only once in the log.

[Omega crash-resume example](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow)

## 4. Run overnight and summarize the log

```sh
npm run overnight
```

On macOS, use `caffeinate -i npm run overnight` to prevent idle sleep. If you use a local model, keep its server running. Omega starts a batch immediately, then starts another every 15 minutes, with a final batch at six hours. Leave this run uninterrupted and do the restart drill separately.

The run folder contains `run.jsonl`, the latest `morning-report.md`, and checkpoints. To summarize all completed batches, replace `overnight-EXAMPLE` with the folder name printed for your run:

```sh
npm run summary -- overnight-EXAMPLE
```

The command reads `runs/overnight-EXAMPLE/run.jsonl` from this checkout and works without a model server. To summarize a run from another checkout, copy its `run.jsonl` into a named folder under this project's `runs/` directory. For your hackathon submission, keep the original timestamped log. Leave your `.env` and checkpoint files private.
