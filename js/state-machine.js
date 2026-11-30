// state-machine.js — which screen the app is on, and how it moves between them.
//
// The app is always on exactly ONE screen. Only specific events can move it to
// another screen; every other event is ignored. Writing this as a table makes
// every allowed move visible in one place (design §4).
//
// This module is PURE: it doesn't show screens, read keys, or start games.
// It only answers: "on screen X, event Y happened — what's next?"
// main.js does the actual work, guided by the `action` this module returns.
//
// Requirements: FR-2, FR-10 to FR-14.

// The five screens (design §3.2).
export const SCREENS = Object.freeze({
  START: "start",
  PLAYING: "playing",
  PAUSED: "paused",
  GAME_OVER: "gameOver",
  VICTORY: "victory",
});

// Everything that can change the screen. Some come from the keyboard (enter,
// space), one from the browser (focusLost), and two from the game rules
// (died, won: when step() returns status "dead" or "won").
export const EVENTS = Object.freeze({
  ENTER: "enter",
  SPACE: "space",
  FOCUS_LOST: "focusLost",
  DIED: "died",
  WON: "won",
});

// Jobs main.js must do when a transition happens (design §4, "Side effect").
export const ACTIONS = Object.freeze({
  NEW_GAME: "newGame", //       create a fresh game
  SAVE_BEST: "saveBest", //     the game ended: save the personal best
  RESET_TIMER: "resetTimer", // resuming: restart the loop clock so the snake
  //                             doesn't make several moves at once
});

// The transition table (design §4). Read each line as:
//   on THIS screen → when THIS event happens → go to THAT screen (and do THIS)
// Anything not listed here is ignored.
const TRANSITIONS = Object.freeze({
  [SCREENS.START]: {
    [EVENTS.ENTER]: { screen: SCREENS.PLAYING, action: ACTIONS.NEW_GAME }, //      FR-2
  },
  [SCREENS.PLAYING]: {
    [EVENTS.SPACE]: { screen: SCREENS.PAUSED, action: null }, //                   FR-11
    [EVENTS.FOCUS_LOST]: { screen: SCREENS.PAUSED, action: null }, //              FR-12
    [EVENTS.DIED]: { screen: SCREENS.GAME_OVER, action: ACTIONS.SAVE_BEST }, //    FR-10, FR-13
    [EVENTS.WON]: { screen: SCREENS.VICTORY, action: ACTIONS.SAVE_BEST }, //       FR-14
  },
  [SCREENS.PAUSED]: {
    [EVENTS.SPACE]: { screen: SCREENS.PLAYING, action: ACTIONS.RESET_TIMER }, //   FR-11, FR-12
  },
  [SCREENS.GAME_OVER]: {
    [EVENTS.ENTER]: { screen: SCREENS.PLAYING, action: ACTIONS.NEW_GAME }, //      FR-13
  },
  [SCREENS.VICTORY]: {
    [EVENTS.ENTER]: { screen: SCREENS.PLAYING, action: ACTIONS.NEW_GAME }, //      FR-14
  },
});

/**
 * Decide the next screen for an event (design §4).
 *
 * @param {string} screen - The current screen, one of SCREENS.
 * @param {string} event - What happened, one of EVENTS.
 * @returns {{screen: string, action: string | null}} The next screen and any
 *   job main.js must do. If the event isn't allowed on this screen, the
 *   screen stays the same and the action is null.
 */
export function transition(screen, event) {
  // `?.` (optional chaining) stops safely if a step is missing: if there's no
  // entry for this screen, the result is `undefined` instead of an error.
  const next = TRANSITIONS[screen]?.[event];

  if (next === undefined) {
    return { screen, action: null }; // not allowed here: ignore the event
  }

  // Return a fresh copy, so callers can't accidentally change the table.
  return { screen: next.screen, action: next.action };
}
