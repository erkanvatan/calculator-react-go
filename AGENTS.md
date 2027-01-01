# Calculator

A full-stack calculator. A React frontend reads the expression the user types and calls a Go REST API to do the math.
Goals: clean design, maintainable code, testable architecture.

`docs/plan.md` has the build order and progress.
`DESIGN.md` has the look of the calculator screen.

## Scope

- Operations: add, subtract, multiply, divide, power, square root, percentage.
- Frontend: clear UI for input and results, input validation, error handling, works on mobile.
- Backend: one JSON endpoint per operation, input validation, edge cases handled.
- Unit tests for key behavior in both layers.
- One Dockerfile that ships the full stack.

Out of scope: history, memory keys, accounts, a database, scientific functions beyond the list above.

## Stack

- Backend: Go, standard library only (`net/http`, `testing`).
- Frontend: React, TypeScript in strict mode, Vite, npm, Vitest, React Testing Library.
- Do not add a dependency when a few lines of code will do.

## Layout

```
backend/
  cmd/server/        starts the server, reads config
  internal/calc/     pure math, knows nothing about HTTP
  internal/api/      routes, JSON, validation, error mapping
frontend/src/
  expression/        text -> tokens -> tree, pure functions
  api/               the only code that calls fetch
  calculator/        walks the tree, plus the React UI
docs/demo/           records the README demo, with its own npm packages
Dockerfile
Makefile
```

## Core rule

The backend does all arithmetic. The frontend parses, picks the order of calls and formats the result.
It never computes an operation itself.

## API

Every operation is `POST /api/v1/<name>` with a JSON body.

| Endpoint      | Body             | Result     |
| ------------- | ---------------- | ---------- |
| `/add`        | `{"a":2,"b":3}`  | `a + b`    |
| `/subtract`   | `{"a":2,"b":3}`  | `a - b`    |
| `/multiply`   | `{"a":2,"b":3}`  | `a * b`    |
| `/divide`     | `{"a":6,"b":3}`  | `a / b`    |
| `/power`      | `{"a":2,"b":3}`  | `a ^ b`    |
| `/sqrt`       | `{"a":9}`        | root of `a` |
| `/percentage` | `{"a":50}`       | `a / 100`  |

Success is `200` with `{"result":5}`. Every error under `/api/` is JSON too:

```json
{"error":{"code":"division_by_zero","message":"Cannot divide by zero"}}
```

| Status | Code                  | When                                                                     |
| ------ | --------------------- | ------------------------------------------------------------------------ |
| 400    | `invalid_request`     | bad JSON, extra data after it, or a bad field (see below)                |
| 404    | `not_found`           | unknown path under `/api/`                                               |
| 405    | `method_not_allowed`  | not a `POST`; also send the `Allow` header                               |
| 413    | `request_too_large`   | body over 1 KiB                                                          |
| 422    | `division_by_zero`    | divide by zero, or zero to a negative power                              |
| 422    | `negative_square_root`| square root of a negative number                                         |
| 422    | `undefined_result`    | no real answer, such as `(-8) ^ 0.5`                                     |
| 422    | `result_out_of_range` | the answer overflows a float64                                           |
| 422    | `result_too_small`    | the answer is not zero, but a float64 would make it zero                 |
| 500    | `internal_error`      | a bug in the server                                                      |

- A bad field is missing, null, unknown, not a number, or too big for a float64. Never read a missing field as `0`.
- Numbers are float64. The API does not round for display: `2 / 3` is `0.6666666666666666`. `0 ^ 0` is `1`.
- All operations work on the decimals as people write them, so `0.1 + 0.2` is `0.3` and
  `0.1 * 3 - 0.3` is `0`. That is only for numbers of up to 12 digits. A longer one, like the answer to `1 / 3`, is
  not a decimal that someone wrote, and there plain float64 math is closer: `1 / 3 + 2 / 3 - 1` is `0`. `/sqrt`
  also uses plain float64 math if the root has no end, like `√(2)`. So does `/power` if the exponent is not whole, or
  is past 1000 or -1000.
- Zero never has a minus: `-1 * 0` is `0`, not `-0`.
- `NaN` and infinity never leave `calc` as a result. They become errors.

## Expressions

From loosest to tightest:

1. `+` `-`, left to right
2. `*` `/`, left to right (`×` and `÷` also work)
3. unary `-`
4. `^`, right to left
5. `%` after a value
6. numbers, `( )`, `√( )`

| Input        | Answer  | Why                                    |
| ------------ | ------- | -------------------------------------- |
| `2 + 3 * 4`  | `14`    | `*` before `+`                         |
| `8 - 3 - 2`  | `3`     | left to right                          |
| `-2 ^ 2`     | `-4`    | power before minus                     |
| `2 ^ 3 ^ 2`  | `512`   | right to left                          |
| `2 ^ -1`     | `0.5`   | an exponent may be negative            |
| `200 + 10%`  | `220`   | after `+` or `-`, a percent of what comes before |
| `100 + 20 + 10%` | `132` | what comes before is `120`           |
| `200 * 10%`  | `20`    | anywhere else, `%` divides by 100      |

- Numbers use digits and one optional dot. `.5` and `5.` are fine. No `1e5`, no commas.
- `%` after `+` or `-` takes a percent of everything to its left in the same brackets. This is only for a plain
  percent: `200 + 2 * 10%` is `200.2`, and brackets keep it apart, so `200 + (10%)` is `200.1`.
  `a + b%` calls `/multiply` for `a * b`, `/percentage` for that, then `/add`. It works out `a` once.
- `sqrt` works in any mix of capitals, and turns into `√`. The bracket after it is required.
- Closing brackets that are missing at the very end are added on submit, before anything is read: `√(9` becomes `√(9)`.
  Not if that makes the expression too long.
- `2(3)` is a syntax error. There is no hidden multiply.
- Minus before a plain number makes a negative number. Minus before anything else calls `/subtract` with `a` = 0.
  In `-2 ^ 2` and `-50%`, the minus applies to the whole `2 ^ 2` or `50%`, so both call `/subtract`.
- Max length is 100 characters without spaces, and `√` counts as one. This also limits the number of calls.
- Check the whole expression before the first call. A syntax error makes no calls.

## Frontend behavior

- Run calls one at a time, left side first. Stop at the first error. Never show a partial answer.
- An expression that is only a number needs no call.
- An operator typed right after another one takes its place: `5 +` and then `×` gives `5 ×`. A `−` only
  replaces a `+`. After `×`, `÷` or `−` it starts a negative number, as in `5 × −3`.
- Lock the input while calls run. Keys pressed then wait, and are played back when the answer lands, so fast typing
  loses nothing. An error or a stop drops them. A paste, undo, Delete or an arrow key cannot wait, so it does nothing,
  and what comes after it is dropped too. That is better than a wrong answer. A second submit of the same expression
  does nothing. Escape, the `C` key and a typed `c` still work: they stop the calls and keep the expression.
- The loading text shows after 200ms, so quick answers do not flash or get read out. It also shows the last 10 of
  the keys that wait.
- Changing the expression removes the old answer or error.
- Typing right after an answer works like other calculators. An operator, `^` or `%` carries on from the answer. The
  root key takes the root of the answer, so after `5` it gives `√(5)`. A number, `(` or a typed `sqrt` starts again. An
  answer below zero goes in brackets before `^` or `%`, so `−3` and then `^2` gives `9`. A rounded answer carries on
  with all its digits, like `0.3333333333333333`, but without float noise. An answer with a power of ten cannot be
  typed, so then the old expression goes in brackets. A moved cursor or Backspace edits the old expression.
- Each call times out after 5 seconds.
- Show the backend's `message` for API errors. Show a plain message when the server is down or the reply is not JSON.
- Keep the expression on screen after an error, so the user can fix it. A syntax error selects a wrong character,
  or puts the cursor where something is missing. A math error selects the number after the operator that failed, such
  as the `0` in `1 ÷ 0`. Text past the length limit is selected too.
- Unknown characters in a row are one error, like `Remove "apples"`. A number with gaps or several commas, like
  `3 749 526`, is an error about the whole number, with the first gap or comma selected. It is never
  fixed without asking, because it can also be two numbers.
- Submitting an empty expression does nothing.
- Round only the final answer, to 12 significant digits, only for display. Never round away whole digits.
  Past 2^53 a float64 is not exact, so show a power of ten, like `1.21932097668 × 10^16`.
  A rounded answer gets a `≈` in front, but not for float noise: `0.1 × 3` is plain `0.3`. Copied text has no
  `≈`, and a plain `-` for a minus, which other programs can read. Copying part of the answer copies all of it.
- With nothing selected, Ctrl+C copies the answer. So does a click or tap on it. Both show and announce `Copied`. If the
  browser does not allow a copy on click, the answer gets selected.
- Buttons and keyboard both work. Enter and `=` submit. Escape clears.
- The app keeps its own undo, because the browser cannot undo what a script types. The undo key and Ctrl+Z take back
  one change at a time, also a clear. Ctrl+Shift+Z and Ctrl+Y do it again. Undo brings back text, not answers.
  There is no redo button on screen. Redo only works from the keyboard.
- A reload keeps the expression, with the cursor at the end. It lives in `sessionStorage`, so each tab has its own.
  The answer and the undo steps are not kept. If the browser blocks storage, a reload starts empty.
- The root key types `√(`, and so does typing `sqrt`. A `(` typed right after `sqrt` is not added twice. One Backspace
  removes both, on screen and on the keyboard.
- `+ − × ÷` get spaces around them, so a long expression wraps there and not inside a number. A minus sign does not.
  Backspace and Delete remove an operator together with its spaces.
- Holding the backspace key on screen repeats it.
- Typing works wherever the focus is on the page, but not while the help is open.
- A `?` button opens the help, on every screen size. It says what the keys do and lists the keyboard shortcuts. The
  key hints come from the same list as the hints on hover. Escape, the close button or a click outside closes it.
- Typed and pasted symbols show like the keys: `*` and `x` as `×`, `/` as `÷`, `-` as `−`, `²` as `^2`,
  `sqrt` as `√`. A pasted `=` at the end is dropped, and pasted lines become one line.
- The input has a label. Results and errors are announced to screen readers. So is what a key on
  screen did, like `Deleted: 5`, and what Escape, undo and redo did on a keyboard. Typing is not, because the field does
  that itself.
- Usable at 320px wide, with touch targets of at least 44px. The input does not open the phone keyboard.

## Running it

- Dev: Go on `:8080`, and Vite proxies `/api` to it. No CORS setup.
- Production: one container on `:8080`. Go serves the API and the built frontend. It runs as a non-root user.
- Browsers check for a new version of every page file, and always get `index.html` itself again. So an update or a
  rollback never mixes old and new files.
- A push to `main` runs the tests. Only if they pass, it builds the image for `linux/amd64` and `linux/arm64`, and
  pushes it to `ghcr.io/erkanvatan/calculator-react-go`, tagged `latest` and with the full commit hash. If several
  pushes wait for a running build, only the newest one gets an image.
- Config: `PORT` (default `8080`) and `STATIC_DIR` (unset means API only).
- The server sets timeouts and shuts down cleanly on SIGTERM.

| Command         | Does                                       |
| --------------- | ------------------------------------------ |
| `make dev`      | runs both apps                             |
| `make test`     | runs all tests                             |
| `make lint`     | `golangci-lint`, frontend lint, type check |
| `make check`    | lint, tests and build                      |
| `make coverage` | makes `docs/coverage.md` again             |
| `make docker`   | builds the image                           |
| `make demo`     | records the README demo again              |

A slice adds the targets it needs. Until then a target may be missing.

## Code and tests

- Write idiomatic Go and React. Prefer simple code. Build only what the current slice needs.
- Go: table-driven tests. Test `calc` directly and `api` through `httptest`.
- Frontend: test the parser as pure functions. Fake `fetch` for the client. Test the UI the way a user uses it.
- Test edge cases and errors, not only the happy path. A bug fix comes with a test that fails without it.
- Comments say why, not what.

## Workflow for each slice

1. Branch from `main`, named like `feat/backend-basic-operations`.
2. Build the slice with its tests. Use `/frontend-design` when building new UI.
3. Run `make check`.
4. Run `git add -A`, so the diff shows new files. Then run `/simplify` and `/code-review`.
   Fix the real problems and run `make check` again.
5. Tick the slice in `docs/plan.md`.
6. Commit with the `git-commit` skill.
7. Rebase the branch onto `main`. If `main` moved, run `make check` again.
8. On `main`, run `git merge --ff-only <branch>`. Never make a merge commit.

A slice added later, between the main ones in `docs/plan.md`, gets a subnumber of the main slice before it: the first one
after slice 4 is 4.1, then 4.2. Never renumber the main slices.

If behavior in this file changes, update this file in the same slice.
