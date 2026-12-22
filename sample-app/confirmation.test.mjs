import assert from "node:assert/strict";
import { test } from "node:test";
import { sendConfirmation } from "./confirmation.mjs";

const delayMs = Number(process.env.CONFIRMATION_DELAY_MS ?? "20");

test("confirmation arrives within a fixed wait", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let message = "Still waiting";
  sendConfirmation(delayMs, (value) => { message = value; });
  if (process.env.FLAKY_DEMO_FIXED === "1") {
    context.mock.timers.runAll();
  } else {
    context.mock.timers.tick(50);
  }
  assert.equal(message, "Order confirmed");
});

test("confirmation delivers the expected message", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let message;
  sendConfirmation(delayMs, (value) => { message = value; });
  context.mock.timers.tick(delayMs);
  assert.equal(message, "Order confirmed");
});
