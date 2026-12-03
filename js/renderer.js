// renderer.js — draws one frame of the game on the canvas.
//
// The renderer only READS the game state; it never changes it. Every frame,
// main.js will call drawGame() and the whole board is cleared and redrawn
// from scratch. That's simpler than trying to erase and redraw only the parts
// that moved, and a 20×20 board is tiny work for a computer.
//
// How canvas drawing works (the "Canvas 2D API"):
//   The <canvas> element is a grid of pixels. To draw on it you get its
//   "2D context" (canvas.getContext("2d")), an object with drawing commands:
//     context.fillStyle = "#ff0000";       choose a fill color
//     context.fillRect(x, y, w, h);        fill a rectangle
//     context.beginPath(); ...; context.fill();   build a shape, then fill it
//   Coordinates are in pixels, starting at (0, 0) in the TOP-LEFT corner;
//   x grows to the right and y grows DOWNWARD (same as our game grid).
//
// Design reference: planning/design.md §5.5.
// Requirements: FR-17 (fixed 20×20 board), NFR-5 (look), NFR-8 (head
// recognisable by shape, not just color).
//
// Neon look (NFR-5): the snake and food glow, and the food gently pulses.
// The pulse is switched off when the OS "reduce motion" setting is on
// (NFR-6); the glow stays, because it doesn't move.

import {
  GRID_COLUMNS,
  GRID_ROWS,
  COLORS,
  MIN_CELL_SIZE,
  FOOD_PULSE_MS,
  FOOD_PULSE_AMOUNT,
} from "./config.js";
import { DIRECTIONS } from "./game.js";

// ── Sizing (FR-17, NFR-9; design §5.5) ──────────────────────────────────────

/**
 * The largest whole number of pixels per cell that lets the whole board fit
 * in the given space. Pure arithmetic, so it's tested in renderer.test.js.
 *
 * @param {number} availableWidth - Space for the board, in CSS pixels.
 * @param {number} availableHeight - Space for the board, in CSS pixels.
 * @returns {number} Cell size in CSS pixels (at least MIN_CELL_SIZE).
 */
export function fitCellSize(availableWidth, availableHeight) {
  // The board is square-celled, so the tighter direction decides.
  const fits = Math.min(availableWidth / GRID_COLUMNS, availableHeight / GRID_ROWS);
  return Math.max(MIN_CELL_SIZE, Math.floor(fits));
}

/**
 * Size the canvas for a given cell size, sharp on any screen.
 *
 * Two kinds of "pixel" are involved:
 *   - CSS pixels: the units the page layout uses (what we've used so far).
 *   - Device pixels: the actual dots on the screen. A high-resolution
 *     ("Retina", 4K) screen has 2 or more device pixels per CSS pixel; the
 *     browser reports this as window.devicePixelRatio.
 *
 * If the canvas had only one stored pixel per CSS pixel, the browser would
 * have to stretch it on such screens, and it would look blurry. So we:
 *   1. give the canvas devicePixelRatio times more stored pixels, and
 *   2. scale the drawing context by the same ratio, so all our drawing code
 *      can keep thinking in CSS pixels and cell sizes.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} context
 * @param {number} cellSize - Cell size in CSS pixels (from fitCellSize).
 * @param {number} pixelRatio - window.devicePixelRatio.
 */
export function sizeCanvas(canvas, context, cellSize, pixelRatio) {
  const width = GRID_COLUMNS * cellSize; // CSS pixels
  const height = GRID_ROWS * cellSize;

  // How big the canvas LOOKS on the page (CSS pixels)…
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  // …and how many pixels it actually STORES (device pixels).
  // (Changing these also clears the canvas; the next frame redraws it.)
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);

  // From now on, 1 unit in our drawing code = pixelRatio stored pixels.
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

/**
 * Draw the whole board for one frame.
 *
 * @param {CanvasRenderingContext2D} context - The canvas's 2D drawing context.
 * @param {object} game - A game state from game.js (snake, direction, food…).
 * @param {number} cellSize - Width and height of one grid cell, in pixels.
 * @param {object} [effects] - Settings for the moving effects.
 * @param {number} [effects.time=0] - Current time in ms (drives the pulse).
 * @param {boolean} [effects.reducedMotion=false] - True to stop the pulse.
 */
export function drawGame(context, game, cellSize, { time = 0, reducedMotion = false } = {}) {
  drawBackground(context, cellSize);
  drawGrid(context, cellSize);
  if (game.food !== null) {
    drawFood(context, game.food, cellSize, foodPulseScale(time, reducedMotion));
  }
  drawSnake(context, game.snake, game.direction, cellSize);
}

/**
 * How big the food should be at this moment, as a multiple of its normal
 * size: 1 = normal, 1.12 = 12% bigger. Pure arithmetic, tested in
 * renderer.test.js.
 *
 * Math.sin produces a smooth wave that swings between -1 and 1 and repeats.
 * Feeding it the time makes the food swell and shrink smoothly:
 *   start → normal, ¼ pulse → biggest, ½ → normal, ¾ → smallest, 1 → normal.
 *
 * @param {number} time - Current time in milliseconds.
 * @param {boolean} reducedMotion - True if the OS asks for less motion (NFR-6).
 * @returns {number}
 */
export function foodPulseScale(time, reducedMotion) {
  if (reducedMotion) {
    return 1; // no pulsing at all
  }
  // How far through the current pulse we are, as an angle: a full pulse is
  // a full circle, 2π radians.
  const angle = ((time % FOOD_PULSE_MS) / FOOD_PULSE_MS) * Math.PI * 2;
  return 1 + FOOD_PULSE_AMOUNT * Math.sin(angle);
}

// ── Glow (NFR-5) ────────────────────────────────────────────────────────────
// The canvas can draw a blurred "shadow" in any color behind each shape.
// A bright shadow directly behind a shape (no offset) looks like a glow.

function startGlow(context, color, cellSize) {
  // Gotcha: unlike everything else we draw, shadowBlur is measured in the
  // canvas's STORED pixels and ignores setTransform (see sizeCanvas). On a
  // 2× screen the glow would look half as big, so we multiply by the scale.
  const scale = context.getTransform().a; // = devicePixelRatio
  context.shadowColor = color;
  context.shadowBlur = cellSize * 0.6 * scale;
}

function stopGlow(context) {
  context.shadowBlur = 0; // 0 = no shadow
}

// ── Background and grid ─────────────────────────────────────────────────────

function drawBackground(context, cellSize) {
  context.fillStyle = COLORS.BACKGROUND;
  context.fillRect(0, 0, GRID_COLUMNS * cellSize, GRID_ROWS * cellSize);
}

// A faint line between every pair of cells, so the player can judge distances.
function drawGrid(context, cellSize) {
  const width = GRID_COLUMNS * cellSize;
  const height = GRID_ROWS * cellSize;

  context.strokeStyle = COLORS.GRID;
  context.lineWidth = 1;
  context.beginPath();
  // Why "+ 0.5"? A 1-pixel line drawn exactly ON a pixel boundary gets split
  // across two pixel columns and looks blurry. Shifting it half a pixel puts
  // it in the middle of one pixel column, so it's crisp.
  for (let column = 1; column < GRID_COLUMNS; column++) {
    const x = column * cellSize + 0.5;
    context.moveTo(x, 0);
    context.lineTo(x, height);
  }
  for (let row = 1; row < GRID_ROWS; row++) {
    const y = row * cellSize + 0.5;
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke(); // draw all the lines at once
}

// ── Food ────────────────────────────────────────────────────────────────────

// A glowing circle in the middle of the food's cell. `scale` makes it pulse.
function drawFood(context, food, cellSize, scale) {
  const centerX = (food.x + 0.5) * cellSize;
  const centerY = (food.y + 0.5) * cellSize;
  const radius = cellSize * 0.35 * scale;

  startGlow(context, COLORS.FOOD, cellSize);
  context.fillStyle = COLORS.FOOD;
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2); // a full circle
  context.fill();
  stopGlow(context);
}

// ── Snake ───────────────────────────────────────────────────────────────────

// Draw the body first and the head last, so the head is always on top.
function drawSnake(context, snake, direction, cellSize) {
  const [head, ...body] = snake;

  startGlow(context, COLORS.SNAKE_BODY, cellSize);

  // All body segments go into ONE path and are filled together. Blurring a
  // glow is the slowest thing we draw; doing it once for the whole body,
  // instead of once per segment, keeps a long snake smooth (NFR-1).
  context.fillStyle = COLORS.SNAKE_BODY;
  context.beginPath();
  for (const segment of body) {
    addSegment(context, segment, cellSize);
  }
  context.fill();

  context.fillStyle = COLORS.SNAKE_HEAD;
  context.beginPath();
  addSegment(context, head, cellSize);
  context.fill();

  stopGlow(context); // the eyes shouldn't glow
  drawEyes(context, head, direction, cellSize);
}

// Add one rounded square to the current path. It's slightly smaller than its
// cell, so a thin gap shows between segments and the player can count them.
function addSegment(context, cell, cellSize) {
  const gap = cellSize * 0.08;
  const size = cellSize - gap * 2;
  context.roundRect(cell.x * cellSize + gap, cell.y * cellSize + gap, size, size, cellSize * 0.25);
}

// Two dark dots on the head, placed toward the direction the snake is moving.
// The eyes make the head recognisable by SHAPE, not just by its lighter
// color (NFR-8), and show at a glance which way the snake is going.
function drawEyes(context, head, direction, cellSize) {
  const { dx, dy } = DIRECTIONS[direction];
  const centerX = (head.x + 0.5) * cellSize;
  const centerY = (head.y + 0.5) * cellSize;

  // "forward" moves the eyes toward the front of the head; "apart" spreads
  // them sideways. Sideways is at right angles to the movement direction,
  // which is (dy, dx) with the signs ignored: moving left/right → eyes stacked
  // vertically; moving up/down → eyes side by side.
  const forward = cellSize * 0.18;
  const apart = cellSize * 0.2;
  const eyeRadius = cellSize * 0.09;

  context.fillStyle = COLORS.BACKGROUND;
  for (const side of [-1, 1]) {
    const eyeX = centerX + dx * forward + Math.abs(dy) * apart * side;
    const eyeY = centerY + dy * forward + Math.abs(dx) * apart * side;
    context.beginPath();
    context.arc(eyeX, eyeY, eyeRadius, 0, Math.PI * 2);
    context.fill();
  }
}
