# Sudoku

A small, static Sudoku app with touch and keyboard entry, local saves, and clean
paper puzzles. No accounts, analytics, external fonts, or runtime dependencies.

Play at **https://richorama.github.io/sudoku/**.

## Development

Use Node **22.16+ (22.x) or 24+**, with npm.

```sh
npm ci
PLAYWRIGHT_BROWSERS_PATH=.browsers npx playwright install chromium
npm run dev
```

Open the local `/sudoku/` URL printed by Vite. Browser downloads stay in
`.browsers/`. Linux hosts also need Chromium's system libraries; install those
using your host's supported Playwright setup.

```sh
npm test
npm run lint
npm run build
npm run preview
```

Tests run Node regressions and Chromium against the production build.
Playwright shuts down its preview server. Test artifacts are ignored.

## Playing and printing

Tap a square, then a number, or use the keyboard. Givens cannot be edited.
Progress is saved in this browser; it is not synced or backed up. New puzzle and
Restart confirm before discarding entries.

The slider selects the next puzzle's starting digits. Supported counts are
**40-55 inclusive**, not a calibrated logical difficulty rating.

Print produces one clean puzzle on A4 or Letter, using only the original givens:
no entered answers, controls, or answer key. Browser headers and footers can be
disabled in the print dialog.

## Generation

Randomized permutations and transposition of a valid Sudoku pattern produce a
solution grid, sampling a subset of possible grids. Digits are removed only if
a minimum-remaining-values backtracking solver finds exactly one solution;
counting stops at two. Every returned puzzle has the requested given count.

The lower bound keeps greedy removal practical on mobile. Generation runs in a
worker with at most four passes and a 12-second timeout. Failure leaves the
current game intact and offers retry; it never substitutes a different count.

## Verification

Test, lint, and production build checks passed, followed by an independent
automated review. Generator tests cover every supported count with multiple
deterministic seeds and a separate solution-counting implementation.

Chromium checks cover touch/keyboard entry, immutable givens, conflicts,
completion, persistence, confirmations, recovery, phone-width overflow, and
givens-only print rendering on A4 and Letter. The suite passes 20 browser cases;
four duplicate print/layout cases are intentionally skipped on mobile projects
because those checks run in the desktop project.

Physical phones/printers, Safari/Firefox, screen readers, and the native print
dialog have not been verified.

## Publishing

GitHub Pages serves the committed production build in **`docs/`** from `main`.
After changing source, run all checks, rebuild with `npm run build`, and replace
`docs/` with the contents of `dist/`, retaining `docs/.nojekyll`. Commit and push
the source and refreshed build together. Vite's asset base is `/sudoku/`.

An optional Actions workflow is supplied at `automation/pages-workflow.yml`.
It is a template, not an active workflow. Activating it requires a GitHub login
with workflow-writing permission, moving it to `.github/workflows/pages.yml`,
and switching Pages to GitHub Actions. Its PR checks do not deploy.
