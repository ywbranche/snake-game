// state-machine.test.js — tests for js/state-machine.js.
//
// The state machine answers one question: "we're on screen X and event Y
// happened. Which screen next, and is there anything main.js must do?"
// It's pure: no page, no keyboard, no timers. Just a lookup.
//
// Design reference: planning/design.md §4 (transition table).
// Requirements: FR-2, FR-11, FR-12, FR-13, FR-14.

import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { transition, SCREENS, EVENTS } from "../js/state-machine.js";

// ── The approved transition table (design §4), written out as the spec ──────
// Each row: [current screen, event, expected next screen, expected action].
// An "action" is a job for main.js that goes with the move:
//   "newGame"   — create a fresh game
//   "saveBest"  — the game ended; save the personal best
//   "resetTimer"— resuming; restart the loop clock so the snake doesn't jump
//   null        — nothing extra to do
const TABLE = [
  ["start", "enter", "playing", "newGame"], //       FR-2
  ["playing", "space", "paused", null], //           FR-11
  ["playing", "focusLost", "paused", null], //       FR-12
  ["playing", "died", "gameOver", "saveBest"], //    FR-10, FR-13
  ["playing", "won", "victory", "saveBest"], //      FR-14
  ["paused", "space", "playing", "resetTimer"], //   FR-11, FR-12
  ["gameOver", "enter", "playing", "newGame"], //    FR-13
  ["victory", "enter", "playing", "newGame"], //     FR-14
];

describe("state machine: allowed transitions", () => {
  for (const [from, event, to, action] of TABLE) {
    test(`${from} + ${event} → ${to}${action ? ` (${action})` : ""}`, () => {
      assert.deepEqual(transition(from, event), { screen: to, action });
    });
  }
});

describe("state machine: everything else is ignored", () => {
  test("every screen/event pair NOT in the table leaves the screen unchanged", () => {
    // Try all 5 screens × 5 events = 25 combinations. The 8 in the table are
    // checked above; the other 17 must change nothing.
    let checked = 0;

    for (const screen of Object.values(SCREENS)) {
      for (const event of Object.values(EVENTS)) {
        const inTable = TABLE.some(([from, ev]) => from === screen && ev === event);
        if (inTable) continue; // `continue` skips to the next loop round

        assert.deepEqual(
          transition(screen, event),
          { screen, action: null },
          `${screen} + ${event} should be ignored`,
        );
        checked++;
      }
    }

    assert.equal(checked, 17); // proves the loop really covered every case
  });

  test("specific examples players might try", () => {
    // Space on the start screen doesn't start the game (Enter does, FR-2).
    assert.deepEqual(transition("start", "space"), { screen: "start", action: null });
    // Enter while paused doesn't restart; only Space resumes (FR-11).
    assert.deepEqual(transition("paused", "enter"), { screen: "paused", action: null });
    // Switching tabs while already paused stays paused (FR-12).
    assert.deepEqual(transition("paused", "focusLost"), { screen: "paused", action: null });
  });
});

describe("state machine: names", () => {
  test("defines exactly the five screens and five events from the design", () => {
    assert.deepEqual(Object.values(SCREENS).sort(), [
      "gameOver",
      "paused",
      "playing",
      "start",
      "victory",
    ]);
    assert.deepEqual(Object.values(EVENTS).sort(), [
      "died",
      "enter",
      "focusLost",
      "space",
      "won",
    ]);
  });
});
