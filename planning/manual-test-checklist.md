# Manual Test Checklist — Snake Game

**Version:** 1.0 (draft for owner review)
**Traces to:** `planning/requirements.md` v1.0, `planning/design.md` §7.2

## Why this exists

The 86 automated tests (`npm.cmd test`) check the game's **rules and
calculations**: movement, wraparound, turning, food, scoring, speed,
collisions, victory, screen transitions, key mapping, storage, and sizing
math. They run in Node.js, with no browser.

They **can't** check what only a person in a real browser can judge: how it
looks and feels, real keyboards, real windows and screens, other browsers,
and the live website. This checklist covers those. Each item names the
requirement it verifies, so together the two kinds of testing cover every
requirement (see the coverage table at the end).

## How to use it

1. Start the local server (`npx.cmd serve`) and open the URL it prints, or
   use the live Vercel URL for part G.
2. Work top to bottom. For each item, do the **Steps** and compare with
   **Expected**.
3. Write **Pass** or **Fail** in the Result column. For a Fail, add a short
   note of what you saw; it becomes a bug to fix.
4. Fill in the test-run record below, then commit the filled-in file.
   Run the checklist again before each release.

**Tip:** many items need a fresh state. To reset your personal best:
DevTools (F12) → **Application** → **Local storage** → select the site →
delete `snakeGame.personalBest`.

### Test-run record

| Date | Tester | Where (local / live URL) | Browser + version | Screen size |
|---|---|---|---|---|
| | | | | |

---

## A. Screens and controls

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | FR-1 | Open the page. | Start screen shows the title **SNAKE**, the controls, and your personal best. | |
| A2 | NFR-4 | Ask someone who hasn't seen the game to open it, with no help from you. Time them. | They start a game within **10 seconds**, using only what's on screen. | |
| A3 | FR-2 | On the start screen, press **Enter**. | The overlay disappears and the snake starts moving right. | |
| A4 | FR-11 | During play, press **Space**. Then press **Space** again. | First press: snake stops, **PAUSED** shows. Second: play continues from the same spot, with no jump. | |
| A5 | FR-11 | Hold **Space** down for 2 seconds during play. | Pauses once and stays paused (no flickering between screens). | |
| A6 | FR-12 | During play, switch to another browser tab, wait 5 seconds, come back. | Game is **PAUSED**. It resumes only when you press Space. | |
| A7 | FR-12 | During play, **Alt+Tab** to another app, wait, come back. | Game is **PAUSED**. Clicking the page does not resume it; Space does. | |
| A8 | FR-13 | Steer the snake into its own body (eat at least 2 food first). | **GAME OVER** screen shows your final score and personal best. | |
| A9 | FR-13 | On the Game Over screen, press **Enter**. | A new game starts immediately: score 0, level 1, short snake. | |
| A10 | FR-14 | Victory needs a full board, which isn't practical to play. Its rule is covered by automated tests ("victory" suite). To check the **screen**: DevTools → Elements → on `<section id="screen-victory">` delete the `hidden` attribute. | The victory screen shows **YOU WIN!**, a score, a best, and "Press Enter to play again", and looks right. Reload afterwards. | |
| A11 | FR-2, FR-3 | On the start, paused, and game-over screens, press the arrow keys. | Nothing happens; arrows only work during play. The page doesn't scroll. | |

## B. Gameplay feel

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| B1 | FR-3 | Play and steer with all four arrow keys. | The snake moves continuously and turns the way you pressed. | |
| B2 | FR-4 | While moving right, press **Left**. | Ignored: the snake doesn't reverse into itself. | |
| B3 | FR-4, NFR-2 | While moving right, quickly press **Up** then **Left** (within one step). | The snake turns up on the next step. (Only one turn is queued, so the Left may be ignored; it never reverses into itself.) | |
| B4 | FR-5 | Steer off each of the four edges. | The snake reappears on the opposite edge. Hitting an edge never ends the game. | |
| B5 | FR-6 | Eat several food items. | Each time: the snake grows by 1, and a new food appears in an empty cell. Only one food at a time. | |
| B6 | FR-7, FR-8 | Eat 3 food, watching the HUD. | Score goes 10 → 30 → 60. Level goes 1 → 2 → 3 → 4. The snake gets noticeably faster. | |
| B7 | NFR-1 | Play for 2 minutes, including with a long snake. | Movement is even, with no visible stutter or jumps. | |

## C. Score, personal best, and HUD

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| C1 | FR-9 | Play. | The HUD shows score, best, and level, and updates as you eat. | |
| C2 | FR-16 | Reset your best (see tip above), reload, play, eat 1 food, then die. | Best updates **live** to 10 while playing. Game Over shows **NEW HIGH SCORE!** | |
| C3 | FR-16 | Play again and die with a **lower** score than your best. | No "NEW HIGH SCORE!" message. Best is unchanged. | |
| C4 | FR-15 | After C2, reload the page (F5). Then close the tab and reopen the URL. | Best is still shown on the start screen and HUD both times. | |
| C5 | FR-15 | Block site data for this site: Chrome → Settings → Privacy and security → Third-party cookies / Site data → **Sites not allowed to save data** → add the site. Reload and play. Remove the block afterwards. | The game plays normally (it just can't save). No error message, no freeze. | |

## D. Look and accessibility

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| D1 | NFR-5 | Look at every screen and play a while. | Dark background, glowing snake, bright pulsing food, clean text. Feels like a polished modern arcade game. (Your judgment.) | |
| D2 | NFR-8 | Play while looking only at the shapes (or use a grayscale view, e.g. Windows **Color filters → Grayscale**). | You can tell the head (it has eyes) from the body, and food (a circle) from the snake (squares). Every screen has a text label. | |
| D3 | NFR-6 | DevTools → **Ctrl+Shift+P** → "reduced motion" → **Emulate prefers-reduced-motion: reduce**. Watch the start screen, then play. | "Press Enter" stops pulsing; the food stops pulsing. The glow stays. Switch emulation off: pulsing returns without a reload. | |
| D4 | NFR-7 | DevTools → Elements → select a text element → in **Styles**, click its color swatch. The picker shows a **contrast ratio**. Check: HUD labels, HUD values, controls text, "GAME OVER". | Every text ratio is **4.5 or higher**. (Design §6 lists the calculated values.) | |
| D5 | NFR-7 | Same tool, or design §6 values: snake, head, food against the background. | Each is **3.0 or higher**. | |

## E. Screen sizes and devices

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| E1 | FR-17, NFR-9 | Browser window at about **1280×720**. | The whole board and HUD fit without scrolling. 20×20 cells. | |
| E2 | FR-17, NFR-9 | Window at **1920×1080** (maximized on a typical monitor). | The board is bigger, still fits, still 20×20 cells. | |
| E3 | NFR-9 | A 4K screen, or browser zoom at **200%** (Ctrl and +) to imitate one. | The board stays **sharp**: crisp grid lines and edges, no blur. | |
| E4 | FR-17 | During play, drag the window's edge bigger and smaller. | The board resizes in steps; the game keeps running correctly. | |
| E5 | FR-18 | Open the site on a real **phone** (after deployment), or DevTools → device toolbar (**Ctrl+Shift+M**) → pick a phone → reload. | **DESKTOP ONLY** message instead of the start screen. Keys do nothing. | |

## F. Browsers (NFR-3, AC-3)

Run **A3, A4, A6, B1, B4, C4, D1** in each browser.

| # | Browser | Version | Result |
|---|---|---|---|
| F1 | Chrome | | |
| F2 | Edge | | |
| F3 | Firefox | | |
| F4 | Safari (macOS) | | |

**Known gap:** Safari only runs on Apple devices, and this project is
developed on Windows. Options are recorded in the test-run notes when
decided (e.g. borrow a Mac, or note it as untested for v1).

## G. Live website (after deployment)

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| G1 | NFR-10, AC-1 | Open the public Vercel URL on a computer that isn't yours (or a private window). | The game loads. | |
| G2 | NFR-11 | Open the URL in a private window and time from Enter (in the address bar) until the start screen appears. Or DevTools → Network → reload → read **Load** at the bottom. | Playable within **3 seconds**. | |
| G3 | AC-2 | Run parts A–E on the live URL. | All Must items pass. | |
| G4 | NFR-13 | Check the Vercel and GitHub account plans. | Both are on free plans; no payment details needed. | |

## H. Code review (owner self-check)

| # | Req | Steps | Expected | Result |
|---|---|---|---|---|
| H1 | NFR-12 | Pick one feature (e.g. "eating food") and find where it happens, using only the file names and comments. | You can find it and roughly explain what the code does. | |

---

## Coverage: every requirement and how it's verified

"Auto" = automated tests (`npm.cmd test`). "Manual" = item in this checklist.

| Req | Auto | Manual |
|---|---|---|
| FR-1 | – | A1 |
| FR-2 | state-machine, input | A3, A11 |
| FR-3 | game (movement), input | B1, A11 |
| FR-4 | game (turning) | B2, B3 |
| FR-5 | game (wraparound) | B4 |
| FR-6 | game (food placement, eating) | B5 |
| FR-7 | game (eating, speed) | B6 |
| FR-8 | game (eating) | B6 |
| FR-9 | – | C1 |
| FR-10 | game (self-collision) | A8 |
| FR-11 | state-machine, input | A4, A5 |
| FR-12 | state-machine | A6, A7 |
| FR-13 | state-machine | A8, A9 |
| FR-14 | game (victory), state-machine | A10 |
| FR-15 | storage | C4, C5 |
| FR-16 | – | C2, C3 |
| FR-17 | renderer (fitCellSize) | E1, E2, E4 |
| FR-18 | – | E5 |
| NFR-1 | – | B7 |
| NFR-2 | game (turning) | B3 |
| NFR-3 | – | F1–F4 |
| NFR-4 | – | A2 |
| NFR-5 | – | D1 |
| NFR-6 | renderer (foodPulseScale) | D3 |
| NFR-7 | – | D4, D5 |
| NFR-8 | – | D2 |
| NFR-9 | renderer (fitCellSize) | E1–E3 |
| NFR-10 | – | G1 |
| NFR-11 | – | G2 |
| NFR-12 | – | H1 |
| NFR-13 | – | G4 |
| AC-1 | – | G1 |
| AC-2 | all game/state-machine/input/storage tests | A–E, G3 |
| AC-3 | – | F1–F4 |

## Revision history

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-03 | First version, created in implementation step 8. |
