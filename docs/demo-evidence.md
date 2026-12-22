# Short demo evidence

Captured from a local run of commit `5f68edb`. This is a separate restart drill.

## Measured results


| Test | Passed | Failed | Result |
| --- | ---: | ---: | --- |
| confirmation arrives within a fixed wait | 7 | 3 | flaky |
| confirmation delivers the expected message | 10 | 0 | always passed |
| empty cart totals zero | 10 | 0 | always passed |
| cart totals one unit at its listed price | 10 | 0 | always passed |
| cart totals all units of the same item | 0 | 10 | always failed |

## First failure for each affected test

- **confirmation arrives within a fixed wait** (attempt 3 at a confirmation delay of 80 ms): expected "Order confirmed", got "Still waiting".
- **cart totals all units of the same item** (attempt 1): expected 1500, got 500.

## Stop and resume

The process was interrupted after Test Triage saved its checkpoint. On restart, Omega ran Report Writer. The complete log contained exactly one `test_batch_completed` event.

```jsonl
{"at":"2026-12-22T22:10:17.073Z","event":"checkpoint_saved","check":1,"phase":"after_superstep","completed":["input","triage"],"next":["report"]}
{"at":"2026-12-22T22:10:18.742Z","event":"check_resumed","check":1,"next":["report"]}
{"at":"2026-12-22T22:10:30.028Z","event":"check_succeeded","check":1}
```
