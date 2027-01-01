# Build plan

`AGENTS.md` is the spec. This file is the order we build it in: small slices, each tested and reviewed
before the next one starts.

Each slice follows the workflow in `AGENTS.md`. It is done when its "Done when" line is true, `make check` passes,
and it is merged to `main`.

## Slices

- [x] **0. First commit.** Straight on `main`, because a branch needs something to rebase onto.
  - Add `.gitignore`. Commit it with the docs and the `git-commit` skill.
  - Done when: `git log` shows one commit and the tree is clean. There is no `make check` yet.

- [x] **1. Backend: basic operations.** `feat/backend-basic-operations`
  - Go module, `calc` with the four basic operations, their endpoints, all shared error handling, and the server.
  - `Makefile` with the backend parts of `test`, `lint` and `check`.
  - Tests: each operation, divide by zero, overflow, and each 400, 404, 405 and 413 case.
  - Done when: `curl` to `/api/v1/divide` returns a result, and a JSON error for zero.

- [x] **2. Frontend: read expressions.** `feat/expression-parser`
  - Vite app with Vitest. Tokenizer and parser for numbers, `+ - * /`, brackets and unary minus.
  - Add the frontend to `make test`, `lint` and `check`.
  - Tests: order of operations, left to right, negatives, bad characters, missing brackets, empty input,
    the length limit.
  - Done when: valid text gives the right tree, and bad text gives a clear error.

- [x] **3. Frontend: get answers from the API.** `feat/expression-evaluator`
  - API client, and the code that walks the tree and makes the calls.
  - Tests: call order and bodies, stop at first error, no calls for a lone number, timeout, server down, non-JSON reply.
  - Done when: `2 + 3 * 4` calls `/multiply`, then `/add`, and gives `14`.

- [x] **4. Frontend: calculator screen.** `feat/calculator-ui`
  - Run `/frontend-design` first. Input, keypad, result, errors, loading state, mobile layout.
  - Vite proxy and `make dev`.
  - Tests: buttons, keyboard, result, syntax error, API error, no double submit, rounding.
  - Done when: the four basic operations work in a real browser, at desktop width and at 320px.

- [x] **4.1. Redesign the calculator screen.** `feat/calculator-redesign`
  - A simpler, more familiar look. Behavior stays the same. `DESIGN.md` has the rules.
  - Done when: it works in a real browser at desktop, tablet and phone sizes, down to 320px.

- [x] **4.2. Fix what the design critique found.** `feat/calculator-critique-fixes`
  - Carry on from an answer, `=` on the keyboard, cancel, undo a clear, exact whole numbers, clearer errors, long
    expressions, and key rows that fit short screens. `AGENTS.md` and `DESIGN.md` have the rules.
  - A plain favicon in the calculator's colors, until slice 8 makes the logo.
  - Done when: every finding is fixed in a real browser, from 1440px down to 320px.

- [x] **5. Backend: power, square root, percentage.** `feat/backend-advanced-operations`
  - Tests: normal values, `0 ^ 0`, zero to a negative power, no real answer, overflow, root of a negative.
  - Done when: all three endpoints match the API table in `AGENTS.md`.

- [x] **6. Frontend: power, square root, percentage.** `feat/frontend-advanced-operations`
  - Add `^`, `%` and `sqrt( )` to the parser, the API calls and the keypad.
  - An answer below zero needs brackets before `^`: after `−3`, typing `^2` must give `9`, not `−9`. `sqrt(` must start
    again after an answer. Both belong in `continueFrom.ts`.
  - A sixth key row fits all common phones, but not a 568 by 320 screen. Check that one.
  - Tests: every row of the expression table in `AGENTS.md`, plus nested `sqrt( )`.
  - Done when: every row of that table gives its answer in a real browser.

- [x] **6.1. Fix what the second design critique found.** `feat/calculator-critique-fixes-2`
  - `%` after `+` or `-` takes a percent of what comes before. `√` in place of `sqrt`. An undo key, and undo for every
    change. Long expressions wrap. Math errors select the part to fix. A mark on rounded answers, an error for answers
    too close to zero, clearer messages, and a layout that fits 320 by 454.
  - Done when: every finding is fixed in a real browser, from 1440px down to 320px.

- [x] **6.2. Fix what the third design critique found.** `feat/calculator-critique-fixes-3`
  - Keys pressed during a calculation wait for the answer. Missing closing brackets are added. Spaces around operators.
    `sqrt` types its bracket. Rounded answers carry on as a number. Icons in high contrast mode, a later loading text,
    and an example with percent.
  - Done when: each of these works in a real browser, also with a slow server.

- [x] **6.3. Keep the expression after a reload.** `feat/keep-text-on-reload`
  - Save the current text in `sessionStorage`. Not the answer or the undo steps.
  - Done when: a reload in a real browser brings the text back, with the cursor at the end.

- [x] **6.4. Fix what the fourth design critique found.** `feat/calculator-critique-fixes-4`
  - An operator replaces the one before it. A help button. Copied answers have a plain minus. Keys that wait for a slow
    answer show on screen. Screen readers say what the keys on screen did.
  - Done when: each of these works in a real browser, from 1440px down to 320px, also with a slow server.

- [x] **6.5. Fix what the fifth design critique found.** `feat/calculator-critique-fixes-5`
  - Typing works after a click outside the help. Decimal sums that should be zero are zero. The answer can be copied with
    Ctrl+C or a tap. Clearer errors for words and for numbers with gaps or commas. Escape, undo and redo are announced.
    The keys no longer move while typing wide digits on a phone.
  - Done when: each of these works in a real browser, from 1440px down to 320px.

- [x] **6.6. Take the root of an answer.** `fix/root-of-answer`
  - The root key right after an answer puts the answer in the root. Before, it threw the answer away.
  - Done when: `2 + 3`, equals and then the root key gives `√(5)` in a real browser.

- [x] **6.7. Fix two things the sixth design critique found.** `feat/calculator-critique-fixes-6`
  - A typed `c` stops a slow calculation, as the loading text says. The `1` in the answer has no foot, like all others.
  - Done when: both work in a real browser, and long answers still fit from 1440px down to 320px.

- [x] **7. Docker.** `feat/docker`
  - Go serves the built frontend from `STATIC_DIR`. Multi-stage `Dockerfile`, `.dockerignore`, `make docker`.
  - Tests: the page and the API are both served, and an unknown `/api/` path still returns JSON.
  - Done when: one `docker run` gives a working calculator on `:8080`, as a non-root user.

- [x] **7.1. Publish the image.** `ci/docker-image`
  - A GitHub Actions workflow runs the tests on a push to `main`. Only if they pass, it builds the image and pushes it to
    `ghcr.io`.
  - Done when: a push to `main` puts a new image on `ghcr.io`, and `docker run` with that image gives a working calculator.

- [x] **7.2. Build the image for ARM too.** `ci/arm-image`
  - The workflow builds one image for `linux/amd64` and `linux/arm64`. Go cross-compiles, so it needs no emulator.
  - Done when: the image on `ghcr.io` lists both, and `docker run` on an ARM computer needs no `--platform`.

- [x] **8. Logo.** `feat/logo`
  - Run `/logo-design` first. Make one SVG logo that fits the look of the calculator screen.
  - Use it as the favicon, in place of the plain one. Keep it readable at 16px, on light and dark browser tabs.
  - Done when: the browser tab shows the logo, both in `make dev` and in the Docker container.

- [x] **9. README.** `docs/readme`
  - Write it with `/create-readme`.
  - Put the logo at the top. Use the same SVG file as the app, not a copy.
  - What it is, how to run it, how to test it, API examples, and the main design choices with their trade-offs.
  - Done when: every command in it has been run from a fresh clone and works.

- [x] **10. Demo.** `docs/demo`
  - Run `/demo-gif` first. Record the real app in a browser with a Playwright script, then convert it with `ffmpeg`.
  - Show a normal expression, one that uses the advanced operations, keys that wait on a slow connection, and an error.
    Keep it to 10-25 seconds.
  - Commit `docs/demo.webp` and the script in `docs/demo/`. Git ignores the raw video.
  - Put the demo near the top of the README, before the setup steps, with alt text that says what it shows.
  - Add `make demo`. It starts the app, records, converts and stops the app. Add its needs to the README.
  - Playwright is only for the demo. It must not end up in the Docker image.
  - Done when: `make demo` rebuilds `docs/demo.webp` from scratch, the file is under 8 MB, and it plays in the README.

- [x] **10.1. Show more in the demo.** `docs/demo-responsive`
  - A "Keyboard" label on the typed part. The error part runs at phone size, to show the responsive layout.
  - Done when: `make demo` records both, and the demo is still under 25 seconds and 8 MB.

- [x] **10.2. Coverage report.** `docs/coverage`
  - Add `make coverage`. It runs the tests of both sides and writes `docs/coverage.md`.
  - Done when: `make coverage` rebuilds the page from scratch, and the README links to it.
