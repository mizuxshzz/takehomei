import test from "node:test";
import assert from "node:assert/strict";
import { loadState, saveState } from "../js/state.js";

test("state storage mengabaikan JSON rusak dan nilai non-object", () => {
  const original = globalThis.localStorage;
  let value = "not-json";
  globalThis.localStorage = { getItem: () => value, setItem: (_key, next) => { value = next; } };
  assert.deepEqual(loadState(), {});
  value = "null";
  assert.deepEqual(loadState(), {});
  value = "[1,2,3]";
  assert.deepEqual(loadState(), {});
  value = '{"salary":"10000000"}';
  assert.deepEqual(loadState(), { salary: "10000000" });
  globalThis.localStorage = original;
});

test("state hanya menyimpan object biasa dan tahan storage disabled", () => {
  const original = globalThis.localStorage;
  let stored = null;
  globalThis.localStorage = { setItem: (_key, value) => { stored = value; }, getItem: () => stored };
  assert.equal(saveState({ salary: "10000000" }), true);
  assert.deepEqual(loadState(), { salary: "10000000" });
  assert.equal(saveState(null), false);
  globalThis.localStorage = { setItem: () => { throw new Error("quota"); }, getItem: () => null };
  assert.equal(saveState({ salary: "1" }), false);
  globalThis.localStorage = original;
});
