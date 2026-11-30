// input.js — what a key press means on the current screen.
//
// This module is PURE: it never listens to the keyboard itself. main.js
// listens for key presses, then passes in plain values (the key's name and
// whether it's an auto-repeat), and this module answers with one of:
//
//   { type: "turn", direction: "up" }   → steer the snake (call queueTurn)
//   { type: "event", event: "enter" }   → tell the state machine (call transition)
//   null                                → ignore this key
//
// Design reference: planning/design.md §5.4. Requirements: FR-2, FR-3, FR-11.

import { SCREENS, EVENTS } from "./state-machine.js";

// Arrow keys → snake directions (FR-3). Key names are the browser's standard
// `KeyboardEvent.key` values.
const ARROW_DIRECTIONS = Object.freeze({
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
});

// Keys that become state-machine events. Note that the Space bar's key name
// is a single space character, " ".
const KEY_EVENTS = Object.freeze({
  Enter: EVENTS.ENTER, //  FR-2, FR-13, FR-14
  " ": EVENTS.SPACE, //    FR-11
});

/**
 * Translate a key press into something the game understands.
 *
 * @param {string} key - The browser's name for the key, e.g. "ArrowUp", "Enter", " ".
 * @param {string} screen - The current screen, one of SCREENS.
 * @param {boolean} [isRepeat=false] - True if the key is being held down and
 *   the operating system is repeating it.
 * @returns {{type: "turn", direction: string} | {type: "event", event: string} | null}
 */
export function keyToAction(key, screen, isRepeat = false) {
  // Arrow keys steer the snake, but only during play.
  const direction = ARROW_DIRECTIONS[key];
  if (direction !== undefined) {
    if (screen !== SCREENS.PLAYING) {
      return null;
    }
    // Repeats are fine here: asking again for the current direction is
    // ignored by queueTurn() in game.js.
    return { type: "turn", direction };
  }

  // Enter and Space become events. Whether an event is allowed on this
  // screen is decided by the state machine, not here (one rule, one place).
  const event = KEY_EVENTS[key];
  if (event !== undefined) {
    if (isRepeat) {
      return null; // holding the key shouldn't flicker between screens
    }
    return { type: "event", event };
  }

  return null; // a key the game doesn't use
}
