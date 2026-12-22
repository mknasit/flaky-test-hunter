import assert from "node:assert/strict";
import { test } from "node:test";
import { totalCartCents } from "./cart.mjs";

test("empty cart totals zero", () => {
  assert.equal(totalCartCents([]), 0);
});

test("cart totals one unit at its listed price", () => {
  assert.equal(totalCartCents([{ unitPriceCents: 500, quantity: 1 }]), 500);
});

test("cart totals all units of the same item", () => {
  assert.equal(totalCartCents([{ unitPriceCents: 500, quantity: 3 }]), 1_500);
});
