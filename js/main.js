// main.js — the "conductor": the only module that knows about all the others.
//
// The other modules each do one job and know nothing about the page around
// them. main.js connects them to the browser:
//
//   key press ──► input.js ──► "turn"  ──► game.js (queueTurn)
//                          └─► "event" ──► state-machine.js ──► next screen + action
//
//   game loop (every frame) ──► game.js (step, on its own timer)
//                           └─► renderer.js (draw the board)
//
//   whenever something changes ──► ui.js (overlay, HUD, results)
//
// Design reference: planning/design.md §1, §3.2, §4, §5.1.
//
// Built in sub-steps:
//   5a: keys, screens, and a fresh snake drawn.
//   5b: the game loop: moving, eating, dying, winning.
//   5c: auto-pause when the window loses focus (FR-12).
//   6c: personal best loaded from and saved to localStorage (FR-15).
//   7a: board sized to the window, sharp on high-resolution screens.
//   7b: glow and food pulse; pulse off with reduced motion (NFR-6).
//   7c: "desktop only" message on phones and tablets (FR-18).

import { MAX_FRAME_GAP_MS } from "./config.js";
import { createGame, queueTurn, step, stepInterval } from "./game.js";
import { SCREENS, EVENTS, ACTIONS, transition } from "./state-machine.js";
import { keyToAction } from "./input.js";
import { drawGame, fitCellSize, sizeCanvas } from "./renderer.js";
import { showScreen, updateHud, showResults, showMobileMessage } from "./ui.js";
import { getBrowserStorage, loadBest, saveBest } from "./storage.js";

// ── Canvas ──────────────────────────────────────────────────────────────────

const canvas = document.getElementById("board");
const context = canvas.getContext("2d");

const hud = document.querySelector(".hud");

// Room around the board that it must not use, in CSS pixels: the page's
// padding (16 px on each side), the gap between HUD and board (16 px), the
// board's border (2 px on each side), plus a little breathing room.
const PAGE_SPACE = 64;

// Size of one cell in CSS pixels. Set by resizeBoard(), which runs at start
// and whenever the window changes size (FR-17).
let cellSize = 0;

// Make the board as large as the window allows, and sharp on high-resolution
// screens (NFR-9). Browser zoom and moving the window to another monitor
// also fire "resize", so those are handled too.
function resizeBoard() {
  const availableWidth = window.innerWidth - PAGE_SPACE;
  const availableHeight = window.innerHeight - hud.offsetHeight - PAGE_SPACE;
  cellSize = fitCellSize(availableWidth, availableHeight);
  sizeCanvas(canvas, context, cellSize, window.devicePixelRatio);
}

// ── App state (design §3.2) ─────────────────────────────────────────────────
// Everything about the app AROUND the game. It's the one place main.js keeps
// changing values; every change goes through the functions below.

// The browser's localStorage, or null if it's blocked (FR-15). Asked for
// once, here; storage.js receives it as a parameter.
const storage = getBrowserStorage();

// The operating system's "reduce motion" accessibility setting (NFR-6).
// matchMedia asks the browser the same question a CSS @media rule asks, but
// from JavaScript. styles.css handles the HTML animations; this handles the
// canvas (the food pulse).
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const app = {
  screen: SCREENS.START,
  game: null, // no game until the player presses Enter
  personalBest: loadBest(storage), // saved from a previous visit, or 0
  bestAtGameStart: 0, // to decide whether to show "NEW HIGH SCORE!" (FR-16)
  storageAvailable: storage !== null, // false → the game plays without saving
  reducedMotion: reducedMotionQuery.matches, // true → no food pulse
};

// If the player changes the setting while the game is open, follow it.
reducedMotionQuery.addEventListener("change", () => {
  app.reducedMotion = reducedMotionQuery.matches;
});

// ── Game loop timing (design §5.1) ──────────────────────────────────────────
// The browser redraws the screen about 60 times a second, but the snake moves
// at its own pace (one cell every stepInterval(level) ms). The ACCUMULATOR
// collects elapsed time; each time it holds a full step's worth, the snake
// moves once. This is called a "fixed timestep".

let accumulator = 0; // milliseconds collected but not yet spent on steps
let lastFrameTime = null; // timestamp of the previous frame, or null

// ── Keyboard ────────────────────────────────────────────────────────────────

// The browser calls this for every key press, passing a KeyboardEvent.
// We only pass its plain values (key name, auto-repeat flag) to input.js,
// which is pure and doesn't know about browser events.
function handleKeyDown(keyboardEvent) {
  const action = keyToAction(keyboardEvent.key, app.screen, keyboardEvent.repeat);
  if (action === null) {
    return; // not a key the game uses: let the browser handle it normally
  }

  // The key is ours. Stop the browser's default behaviour for it: arrow keys
  // and Space would otherwise scroll the page.
  keyboardEvent.preventDefault();

  if (action.type === "turn") {
    app.game = queueTurn(app.game, action.direction);
  } else {
    sendEvent(action.event);
  }
}

// ── Screens ─────────────────────────────────────────────────────────────────

// Ask the state machine what this event means on the current screen, move
// to the screen it names, and carry out the action it names (if any).
function sendEvent(eventName) {
  const result = transition(app.screen, eventName);
  app.screen = result.screen;
  performAction(result.action);
  updateUi();
}

// The state machine only NAMES side effects; main.js performs them.
function performAction(action) {
  if (action === ACTIONS.NEW_GAME) {
    app.game = createGame();
    app.bestAtGameStart = app.personalBest;
    resetTimer();
  } else if (action === ACTIONS.SAVE_BEST) {
    // The best is already saved as soon as it's beaten (see advanceGame);
    // saving once more at the end of a game is a cheap safety net.
    storeBest();
    showResults({
      score: app.game.score,
      best: app.personalBest,
      isNewBest: app.game.score > app.bestAtGameStart,
    });
  } else if (action === ACTIONS.RESET_TIMER) {
    resetTimer();
  }
}

// Start counting time from zero. Used for a new game and when resuming from
// pause, so time spent on another screen is never "caught up" all at once.
function resetTimer() {
  accumulator = 0;
  lastFrameTime = null;
}

// ── The game loop ───────────────────────────────────────────────────────────

// requestAnimationFrame(frame) asks the browser: "call frame() just before
// you next redraw the screen." frame() asks again at the end, so it runs
// once per screen refresh for as long as the page is open.
// `now` is a timestamp in milliseconds, provided by the browser.
function frame(now) {
  if (app.screen === SCREENS.PLAYING) {
    // 1. How much time passed since the last frame? Capped, so a long gap
    //    (e.g. the computer slept) can't make the snake jump many cells.
    const elapsed = lastFrameTime === null ? 0 : now - lastFrameTime;
    accumulator += Math.min(elapsed, MAX_FRAME_GAP_MS);

    // 2. Spend the collected time on whole steps. Usually 0 or 1 step per
    //    frame. Stop early if the game ended during this frame.
    while (app.screen === SCREENS.PLAYING && accumulator >= stepInterval(app.game.level)) {
      accumulator -= stepInterval(app.game.level);
      advanceGame();
    }
  }
  lastFrameTime = now;

  // 3. Draw the board every frame, whatever the screen. It stays visible
  //    (dimmed) behind the Paused, Game Over, and Victory overlays.
  if (app.game !== null) {
    drawGame(context, app.game, cellSize, { time: now, reducedMotion: app.reducedMotion });
  }

  requestAnimationFrame(frame);
}

// Move the snake one cell and react to what happened.
function advanceGame() {
  app.game = step(app.game);

  // FR-16: the personal best updates live as soon as it's beaten.
  // It's saved right away too (design §5.6), so it survives even if the
  // tab is closed in the middle of a game. That's at most once per food.
  if (app.game.score > app.personalBest) {
    app.personalBest = app.game.score;
    storeBest();
  }

  if (app.game.status === "dead") {
    sendEvent(EVENTS.DIED); // → Game Over screen (FR-10, FR-13)
  } else if (app.game.status === "won") {
    sendEvent(EVENTS.WON); // → Victory screen (FR-14)
  } else {
    updateUi(); // score or level may have changed
  }
}

// Write the personal best to storage (FR-15). If storage stops working,
// remember that and stop trying; the game carries on without saving.
function storeBest() {
  if (app.storageAvailable) {
    app.storageAvailable = saveBest(storage, app.personalBest);
  }
}

// ── Text on the page ────────────────────────────────────────────────────────

// Make the overlay and HUD match the app state. Called only when something
// changes (not every frame), since the text changes far less often.
function updateUi() {
  showScreen(app.screen);
  updateHud({
    score: app.game?.score ?? 0,
    best: app.personalBest,
    level: app.game?.level ?? 1,
  });
}

// ── Auto-pause (FR-12) ──────────────────────────────────────────────────────
// If the player switches to another window or tab, pause the game so the
// snake doesn't crash while they're away. Two browser events cover this:
//   "blur" on the window        → the window lost keyboard focus
//                                 (e.g. the player clicked another app)
//   "visibilitychange" on the document, with visibilityState "hidden"
//                               → the tab is no longer visible
//                                 (switched tabs, minimised the window)
// Either one sends the "focusLost" event. The state machine only acts on it
// while Playing; on every other screen it's ignored, so there's no need to
// check the screen here.

function handleFocusLost() {
  sendEvent(EVENTS.FOCUS_LOST);
}

function handleVisibilityChange() {
  if (document.visibilityState === "hidden") {
    handleFocusLost();
  }
}

// ── Start up ────────────────────────────────────────────────────────────────

// Phones and tablets get a message instead of the game (FR-18, design §5.7).
// The media query asks: "is the main way of pointing a finger (coarse), with
// no way to hover?" That's true for phones and tablets, but not for laptops
// with a touch screen AND a trackpad or mouse, so those can still play.
const isTouchOnlyDevice = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

resizeBoard();
window.addEventListener("resize", resizeBoard);

if (isTouchOnlyDevice) {
  showMobileMessage(); // no keyboard listener and no game loop
} else {
  document.addEventListener("keydown", handleKeyDown);
  window.addEventListener("blur", handleFocusLost);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  updateUi();
  requestAnimationFrame(frame);
}
