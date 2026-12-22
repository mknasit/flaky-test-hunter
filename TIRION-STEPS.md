# How the fixed-test comparison was developed

The optional fixed mode is already included. The prompts below document its design and verification.

Open Tirion from the Hackathon folder after the model is running. Start recording before you send the first prompt.

## 1. Ask for a plan

> Read sample-app/confirmation.test.mjs, test-evidence.mjs, nightshift.mjs, and README.md. Explain the current timing problem. Plan an optional fixed-test mode controlled by FLAKY_DEMO_FIXED=1. In that mode, the flaky example should wait for the confirmation itself instead of checking after a fixed 50 ms. Keep the existing default behavior so I can show the difference. Preserve the existing Omega workflow and six-hour schedule. Show me the plan first.

## 2. Ask Tirion to build it

> Implement that plan in the sample and update the README with the two commands. First run ./local.sh evidence and confirm 7 passes and 3 failures for the fixed-wait test. Then run FLAKY_DEMO_FIXED=1 ./local.sh evidence and confirm 10 passes and 0 failures for that test. Use the same 20 ms and 80 ms delays in both modes. Keep both test names unchanged. Show which files you edited and the actual results. Do not start the overnight run.

## 3. Verify Omega yourself

Exit Tirion or open another Terminal. Run `./local.sh check` and open the printed morning report. Next run `./local.sh smoke` and confirm both scheduled batches finish. Finally run `./local.sh demo`, stop it when it says **Triage finished**, and paste the printed resume command.

Keep the default demo mode for the overnight case if you want its report to show the intermittent failures. The fixed mode is there for the before-and-after demonstration. Only start `caffeinate -i ./local.sh overnight` after these checks pass.
