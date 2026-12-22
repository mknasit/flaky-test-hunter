# Flaky Test Hunter

Two JavaScript agents use Omega to review repeated test runs and write a morning report. Test Triage examines the measured results. Report Writer turns the findings into a Markdown report. Omega saves progress between the two agents.

The sample is a controlled timing demo. It simulates an order confirmation arriving at 20 ms or 80 ms. A test that checks after 50 ms sometimes fails, while the control test waits for delivery. Tirion added an optional comparison mode that waits for the scheduled confirmation and keeps the original flaky test available for the demo. OpenAI Codex helped prepare the starter and local test setup.

## Set up the project

Install Node.js 22.18 or newer, then run:

```sh
npm ci
cp -n .env.example .env
```

For a local model, start an OpenAI-compatible server and set `LOCAL_MODEL_BASE_URL` to its API base URL. Set `OMEGA_MODEL=local:<model-id>` to the exact model ID it serves. The example configuration uses `qwen3-1.7b` on port 9931. For example, with Ollama running, pull `qwen3:1.7b`, then use `OMEGA_MODEL=local:qwen3:1.7b` and `LOCAL_MODEL_BASE_URL=http://127.0.0.1:11434/v1`. The two evidence commands below work without a model server.

[Omega install guide](https://github.com/future-agi/omega/blob/main/docs/public-docs/get-started/installation.md) · [Ollama OpenAI compatibility guide](https://docs.ollama.com/api/openai-compatibility)

## Verify the test

```sh
npm run evidence
FLAKY_DEMO_FIXED=1 npm run evidence
```

The timing-sensitive test passes 7 of 10 attempts in the default configuration, then passes 10 of 10 with the fix enabled. The control test passes all 10 attempts in both modes. These results come from Node's test runner.

## Run the agents and test recovery

```sh
npm run check
npm run smoke
npm run demo
```

The first command runs both agents and writes a report. The second runs two short scheduled batches. The third pauses after saving the Triage checkpoint. Press Control+C and run the resume command it prints. The log shows `check_resumed` with `report` next, followed by `check_succeeded`.

[Omega crash-resume example](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow)

## Start an overnight run

```sh
npm run overnight
```

On macOS, use `caffeinate -i npm run overnight` to prevent idle sleep. Keep the model server running. The workflow starts one batch immediately and another every 15 minutes, with a final batch at six hours. The printed run folder contains `run.jsonl`, the latest `morning-report.md`, and the saved checkpoints. Run the restart demo separately.
