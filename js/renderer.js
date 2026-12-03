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
// Not here yet (implementation step 7, "polish"): glow, food pulse, reduced
// motion, resizing to the window, and sharpness on high-resolution screens.

import { GRID_COLUMNS, GRID_ROWS, COLORS } from "./config.js";
import { DIRECTIONS } from "./game.js";

/**
 * Draw the whole board for one frame.
 *
 * @param {CanvasRenderingContext2D} context - The canvas's 2D drawing context.
 * @param {object} game - A game state from game.js (snake, direction, food…).
 * @param {number} cellSize - Width and height of one grid cell, in pixels.
 */
export function drawGame(context, game, cellSize) {
  drawBackground(context, cellSize);
  drawGrid(context, cellSize);
  if (game.food !== null) {
    drawFood(context, game.food, cellSize);
  }
  drawSnake(context, game.snake, game.direction, cellSize);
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

// A circle in the middle of the food's cell.
function drawFood(context, food, cellSize) {
  const centerX = (food.x + 0.5) * cellSize;
  const centerY = (food.y + 0.5) * cellSize;
  const radius = cellSize * 0.35;

  context.fillStyle = COLORS.FOOD;
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2); // a full circle
  context.fill();
}

// ── Snake ───────────────────────────────────────────────────────────────────

// Draw the body first and the head last, so the head is always on top.
function drawSnake(context, snake, direction, cellSize) {
  const [head, ...body] = snake;

  for (const segment of body) {
    drawSegment(context, segment, cellSize, COLORS.SNAKE_BODY);
  }
  drawSegment(context, head, cellSize, COLORS.SNAKE_HEAD);
  drawEyes(context, head, direction, cellSize);
}

// One rounded square, slightly smaller than its cell so a thin gap shows
// between segments and the player can count them.
function drawSegment(context, cell, cellSize, color) {
  const gap = cellSize * 0.08;
  const size = cellSize - gap * 2;

  context.fillStyle = color;
  context.beginPath();
  context.roundRect(cell.x * cellSize + gap, cell.y * cellSize + gap, size, size, cellSize * 0.25);
  context.fill();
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
