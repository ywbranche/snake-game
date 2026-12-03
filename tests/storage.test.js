// storage.test.js — tests for js/storage.js (the personal best, FR-15).
//
// The real browser storage (`localStorage`) doesn't exist in Node.js. So
// storage.js receives the storage object as a parameter (dependency
// injection, design §5.6), and these tests pass in FAKE storage objects:
//
//   - fakeStorage(): behaves like localStorage, but keeps data in a Map
//     (a simple key → value store) that disappears when the test ends.
//   - brokenStorage(): every read and write throws an error, like a browser
//     whose storage is blocked by privacy settings.
//
// A fake that stands in for a real dependency during testing is often
// called a "test double".
//
// Design reference: planning/design.md §5.6, §7.1. Requirement: FR-15.

import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { loadBest, saveBest } from "../js/storage.js";
import { STORAGE_KEY } from "../js/config.js";

// ── Test doubles ────────────────────────────────────────────────────────────

// Just the two methods storage.js uses, with the same behaviour as the real
// localStorage: getItem returns null for a missing key, and values are
// always stored as text.
function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

function brokenStorage() {
  return {
    getItem: () => {
      throw new Error("storage is blocked");
    },
    setItem: () => {
      throw new Error("storage is blocked");
    },
  };
}

// ── Loading ─────────────────────────────────────────────────────────────────

describe("loadBest", () => {
  test("no saved value yet → 0 (first visit)", () => {
    assert.equal(loadBest(fakeStorage()), 0);
  });

  test("a saved whole number is returned as a number", () => {
    assert.equal(loadBest(fakeStorage({ [STORAGE_KEY]: "120" })), 120);
  });

  test("an invalid saved value → 0", () => {
    // Someone could edit storage in DevTools, or an old version could have
    // saved something odd. The game should shrug and start from 0.
    for (const bad of ["abc", "", "-5", "3.5", "NaN", "Infinity"]) {
      assert.equal(loadBest(fakeStorage({ [STORAGE_KEY]: bad })), 0, `value ${JSON.stringify(bad)}`);
    }
  });
});

// ── Saving ──────────────────────────────────────────────────────────────────

describe("saveBest", () => {
  test("a saved best can be loaded again (round trip)", () => {
    const storage = fakeStorage();
    saveBest(storage, 250);
    assert.equal(loadBest(storage), 250);
  });

  test("it's stored as text under the key from config.js", () => {
    const storage = fakeStorage();
    saveBest(storage, 40);
    assert.equal(storage.getItem(STORAGE_KEY), "40");
  });

  test("returns true when the value was saved", () => {
    assert.equal(saveBest(fakeStorage(), 10), true);
  });
});

// ── Blocked or missing storage: the game must keep working (FR-15) ──────────

describe("when storage is unavailable", () => {
  test("blocked storage: loading gives 0 instead of crashing", () => {
    assert.equal(loadBest(brokenStorage()), 0);
  });

  test("blocked storage: saving returns false instead of crashing", () => {
    assert.equal(saveBest(brokenStorage(), 100), false);
  });

  test("no storage at all (null): loading gives 0, saving returns false", () => {
    // In some browsers, just ASKING for window.localStorage throws when it's
    // blocked. main.js then passes null, meaning "there is no storage".
    assert.equal(loadBest(null), 0);
    assert.equal(saveBest(null, 100), false);
  });
});
