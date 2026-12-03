// ui.js — the HTML side of the screen: which overlay is visible, and the
// numbers in the HUD.
//
// The canvas (renderer.js) draws the board. Everything made of TEXT lives in
// index.html, and this module updates it. Text in HTML is sharper, easier to
// style with CSS, and readable by screen readers (design §5.5, TC-3).
//
// Like renderer.js, this module only DISPLAYS things. It never decides what
// should happen next; main.js tells it what to show.
//
// Design reference: planning/design.md §2, §5.5.
// Requirements: FR-1, FR-9, FR-13, FR-14, FR-16, FR-18.

import { SCREENS } from "./state-machine.js";

// Each screen's overlay <section> in index.html. PLAYING has no overlay:
// while playing, you see just the board.
const OVERLAYS = Object.freeze({
  [SCREENS.START]: document.getElementById("screen-start"),
  [SCREENS.PLAYING]: null,
  [SCREENS.PAUSED]: document.getElementById("screen-paused"),
  [SCREENS.GAME_OVER]: document.getElementById("screen-gameover"),
  [SCREENS.VICTORY]: document.getElementById("screen-victory"),
});

// The HUD's number elements (FR-9).
const hudScore = document.getElementById("hud-score");
const hudBest = document.getElementById("hud-best");
const hudLevel = document.getElementById("hud-level");

// The personal best shown on the Start screen.
const startBest = document.getElementById("start-best");

// The result fields on the Game Over and Victory screens (FR-13, FR-14, FR-16).
// Both screens have the same three parts, so they're handled together.
const RESULT_FIELDS = [
  {
    score: document.getElementById("gameover-score"),
    best: document.getElementById("gameover-best"),
    newBest: document.getElementById("gameover-new-best"),
  },
  {
    score: document.getElementById("victory-score"),
    best: document.getElementById("victory-best"),
    newBest: document.getElementById("victory-new-best"),
  },
];

/**
 * Show the overlay for `screen` and hide all the others.
 *
 * @param {string} screen - One of SCREENS.
 */
export function showScreen(screen) {
  for (const [name, overlay] of Object.entries(OVERLAYS)) {
    if (overlay !== null) {
      // The `hidden` attribute hides an element; styles.css makes sure it
      // always wins. `hidden = true` hides it, `hidden = false` shows it.
      overlay.hidden = name !== screen;
    }
  }
}

/**
 * Put the current numbers into the HUD.
 *
 * @param {{score: number, best: number, level: number}} values
 */
export function updateHud({ score, best, level }) {
  // textContent sets an element's text. (It treats the value as plain text,
  // never as HTML, which is the safe choice.)
  hudScore.textContent = String(score);
  hudBest.textContent = String(best);
  hudLevel.textContent = String(level);
  startBest.textContent = String(best);
}

/**
 * Fill in the end-of-game numbers on the Game Over and Victory screens.
 * (Only one of the two will be visible; filling both keeps this simple.)
 *
 * @param {{score: number, best: number, isNewBest: boolean}} results
 */
export function showResults({ score, best, isNewBest }) {
  for (const fields of RESULT_FIELDS) {
    fields.score.textContent = String(score);
    fields.best.textContent = String(best);
    fields.newBest.hidden = !isNewBest; // "NEW HIGH SCORE!" only when earned (FR-16)
  }
}

/**
 * Show only the "desktop only" message, for phones and tablets (FR-18).
 * It replaces the start screen; the game never starts on these devices.
 */
export function showMobileMessage() {
  showScreen(null); // null matches no screen, so every game overlay is hidden
  document.getElementById("screen-mobile").hidden = false;
}
