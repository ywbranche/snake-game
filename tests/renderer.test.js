// renderer.test.js — tests for the one pure calculation in js/renderer.js.
//
// Most of renderer.js draws on a real canvas, which needs a browser, so it's
// checked by eye (manual test checklist). But "how big can a cell be in this
// much space?" is plain arithmetic, so it gets automated tests.
//
// Design reference: planning/design.md §5.5. Requirements: FR-17, NFR-9.

import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { fitCellSize, foodPulseScale } from "../js/renderer.js";
import {
  GRID_COLUMNS,
  GRID_ROWS,
  MIN_CELL_SIZE,
  FOOD_PULSE_MS,
  FOOD_PULSE_AMOUNT,
} from "../js/config.js";

describe("fitCellSize: the largest whole-pixel cell that fits (FR-17)", () => {
  test("a 600×600 space fits 30-pixel cells (20 × 30 = 600)", () => {
    assert.equal(fitCellSize(600, 600), 30);
  });

  test("the smaller side decides, so the square board always fits", () => {
    assert.equal(fitCellSize(800, 600), 30); // wide window: height limits
    assert.equal(fitCellSize(600, 800), 30); // tall window: width limits
  });

  test("rounds DOWN to whole pixels (610 ÷ 20 = 30.5 → 30)", () => {
    // Whole pixels keep every grid line crisp. Rounding up would make the
    // board 1 cell-pixel too big for the space.
    assert.equal(fitCellSize(610, 610), 30);
  });

  test("never smaller than MIN_CELL_SIZE, even in a tiny window", () => {
    assert.equal(fitCellSize(50, 50), MIN_CELL_SIZE);
    assert.equal(fitCellSize(0, 0), MIN_CELL_SIZE);
  });

  test("the board always fits the space it was given (common screen sizes)", () => {
    for (const [width, height] of [[1280, 600], [1920, 950], [3840, 2000], [1366, 640]]) {
      const cell = fitCellSize(width, height);
      assert.ok(cell * GRID_COLUMNS <= width, `${width}×${height}: width`);
      assert.ok(cell * GRID_ROWS <= height, `${width}×${height}: height`);
      assert.ok(Number.isInteger(cell), `${width}×${height}: whole pixels`);
    }
  });
});

describe("foodPulseScale: how big the food is right now (NFR-5, NFR-6)", () => {
  // Comparing decimals: 0.1 + 0.2 is 0.30000000000000004 in JavaScript, so
  // these tests check "close enough" instead of exactly equal.
  const close = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} should be ${expected}`);

  test("at time 0 the food is its normal size", () => {
    close(foodPulseScale(0, false), 1);
  });

  test("a quarter of the way through a pulse it's at its biggest", () => {
    close(foodPulseScale(FOOD_PULSE_MS / 4, false), 1 + FOOD_PULSE_AMOUNT);
  });

  test("three quarters of the way through it's at its smallest", () => {
    close(foodPulseScale((FOOD_PULSE_MS * 3) / 4, false), 1 - FOOD_PULSE_AMOUNT);
  });

  test("it repeats: one full pulse later, the same size again", () => {
    close(foodPulseScale(FOOD_PULSE_MS + 100, false), foodPulseScale(100, false));
  });

  test("reduced motion: always normal size, no pulsing (NFR-6)", () => {
    for (const time of [0, 300, 900, 12345]) {
      assert.equal(foodPulseScale(time, true), 1, `time ${time}`);
    }
  });
});
