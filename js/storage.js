// storage.js — remembers the personal best between visits (FR-15).
//
// It uses the browser's `localStorage`: a small key → text store that the
// browser keeps for each website, even after the tab is closed.
//
// Two rules shape this file:
//
// 1. The storage object is passed IN as a parameter (dependency injection).
//    main.js passes the real localStorage; tests pass a fake one. That's why
//    this module never mentions `window.localStorage` directly, except in
//    getBrowserStorage() below, which main.js calls once.
//
// 2. Storage must never crash the game. Some browsers block storage (strict
//    privacy settings, some private modes); then reading or writing throws an
//    error. Every access is wrapped in `try…catch`: if anything goes wrong,
//    the game simply plays on without saving.
//
// Design reference: planning/design.md §5.6. Requirement: FR-15.

import { STORAGE_KEY } from "./config.js";

/**
 * Get the browser's localStorage, or null if it's blocked.
 * (In some browsers, even asking for window.localStorage throws an error
 * when storage is blocked.) Only main.js calls this; tests don't need it.
 *
 * @returns {Storage | null}
 */
export function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Read the saved personal best.
 *
 * @param {Storage | null} storage - localStorage, a fake for tests, or null.
 * @returns {number} The saved best, or 0 if there is none, it's invalid, or
 *   storage is unavailable.
 */
export function loadBest(storage) {
  if (storage === null) {
    return 0;
  }
  try {
    const text = storage.getItem(STORAGE_KEY); // null if nothing saved yet
    if (text === null) {
      return 0;
    }
    const best = Number(text);
    // Accept only whole numbers from 0 up. Number() alone isn't enough: it
    // happily turns "-5" into -5, "3.5" into 3.5, and "Infinity" into Infinity.
    // (It turns "" into 0, which happens to be the answer we want anyway.)
    // Number.isSafeInteger rejects fractions, NaN, and Infinity.
    if (Number.isSafeInteger(best) && best >= 0) {
      return best;
    }
    return 0;
  } catch {
    return 0; // storage is blocked: play on without a saved best
  }
}

/**
 * Save a new personal best.
 *
 * @param {Storage | null} storage - localStorage, a fake for tests, or null.
 * @param {number} best - The score to remember.
 * @returns {boolean} true if it was saved, false if storage is unavailable.
 */
export function saveBest(storage, best) {
  if (storage === null) {
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, String(best)); // localStorage stores text only
    return true;
  } catch {
    return false; // blocked, or storage is full: play on without saving
  }
}
