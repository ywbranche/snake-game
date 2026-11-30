// input.test.js — tests for js/input.js.
//
// input.js answers: "on this screen, what does this key press mean?"
// It's pure: it receives the key's NAME (text such as "ArrowUp"), never a real
// keyboard event, so it can be tested without a browser.
//
// Key names are the browser's standard `KeyboardEvent.key` values:
//   "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", and " " (Space).
//
// Design reference: planning/design.md §5.4. Requirements: FR-2, FR-3, FR-11.

import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { keyToAction } from "../js/input.js";
import { SCREENS } from "../js/state-machine.js";

const ALL_SCREENS = Object.values(SCREENS);
const NOT_PLAYING = ALL_SCREENS.filter((screen) => screen !== SCREENS.PLAYING);

// ── Arrow keys: turn the snake, only while playing (FR-3) ───────────────────

describe("arrow keys", () => {
  const ARROWS = [
    ["ArrowUp", "up"],
    ["ArrowDown", "down"],
    ["ArrowLeft", "left"],
    ["ArrowRight", "right"],
  ];

  for (const [key, direction] of ARROWS) {
    test(`${key} while playing → turn ${direction}`, () => {
      assert.deepEqual(keyToAction(key, SCREENS.PLAYING), { type: "turn", direction });
    });
  }

  test("arrow keys do nothing on every other screen", () => {
    for (const screen of NOT_PLAYING) {
      for (const [key] of ARROWS) {
        assert.equal(keyToAction(key, screen), null, `${key} on ${screen}`);
      }
    }
  });

  test("holding an arrow key (auto-repeat) still counts as a turn request", () => {
    // Harmless: repeated requests for the current direction are ignored by
    // queueTurn() in game.js.
    assert.deepEqual(keyToAction("ArrowUp", SCREENS.PLAYING, true), {
      type: "turn",
      direction: "up",
    });
  });
});

// ── Enter and Space: become state-machine events (FR-2, FR-11, FR-13, FR-14) ─
// input.js doesn't decide whether Enter or Space is ALLOWED on a screen. That's
// the state machine's job (it ignores events that don't apply). Keeping that
// rule in one place avoids two modules disagreeing.

describe("Enter and Space", () => {
  test("Enter becomes the 'enter' event on every screen", () => {
    for (const screen of ALL_SCREENS) {
      assert.deepEqual(keyToAction("Enter", screen), { type: "event", event: "enter" }, screen);
    }
  });

  test("Space becomes the 'space' event on every screen", () => {
    for (const screen of ALL_SCREENS) {
      assert.deepEqual(keyToAction(" ", screen), { type: "event", event: "space" }, screen);
    }
  });

  test("holding Enter or Space (auto-repeat) is ignored", () => {
    // Otherwise holding Space would flicker between Paused and Playing
    // (design §5.4).
    assert.equal(keyToAction("Enter", SCREENS.START, true), null);
    assert.equal(keyToAction(" ", SCREENS.PLAYING, true), null);
    assert.equal(keyToAction(" ", SCREENS.PAUSED, true), null);
  });
});

// ── Everything else ─────────────────────────────────────────────────────────

describe("other keys", () => {
  test("keys the game doesn't use do nothing", () => {
    for (const key of ["a", "w", "Escape", "Tab", "Shift", "p", "1"]) {
      assert.equal(keyToAction(key, SCREENS.PLAYING), null, key);
    }
  });
});
