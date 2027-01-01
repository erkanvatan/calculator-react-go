<div align="center">

<img src="frontend/public/favicon.svg" alt="" width="96" />

# Calculator

A full-stack calculator: a React frontend that reads what you type, and a Go REST API that does the math.

[Quick start](#quick-start) • [Development](#development) • [Tests](#tests) • [API](#api) • [Design choices](#design-choices)

</div>

It reads a whole expression, with brackets and the usual order of operations. It can add, subtract, multiply, divide,
raise to a power, take a square root and work with percentages.

| You type      | Answer | Why                                              |
| ------------- | ------ | ------------------------------------------------ |
| `2 + 3 * 4`   | `14`   | `*` goes before `+`                              |
| `-2 ^ 2`      | `−4`   | a power goes before the minus                    |
| `200 + 10%`   | `220`  | after `+` or `-`, a percent of what comes before |
| `sqrt(9) / 2` | `1.5`  | `sqrt` turns into `√`                            |

The keyboard and the keys on screen both work, also on a phone. The `?` button in the app lists the shortcuts.

<img src="docs/demo.webp" width="800" alt="Demo of the calculator. 2 + 3 × 4 gives 14, and √(16) × 2^3 + 10%, typed on the keyboard, gives 35.2. On a slow connection, + 6 is typed while 12 × 12 is still being calculated, and the app carries on to 150. Then the calculator shrinks to the size of a phone, where 8 ÷ 0 shows the error: Cannot divide by zero." />

## Quick start

With [Docker](https://docs.docker.com/get-started/get-docker/):

```bash
docker run --rm -p 8080:8080 ghcr.io/erkanvatan/calculator-react-go
```

Then open <http://localhost:8080>. Ctrl+C stops it.

The image works on Intel and AMD processors, and on 64-bit ARM, such as a Mac with an M chip. Docker picks the right one.

To build it yourself, you need Docker with [Buildx](https://github.com/docker/buildx#installing), Git and `make`. Docker
Desktop comes with Buildx:

```bash
git clone https://github.com/erkanvatan/calculator-react-go.git
cd calculator-react-go
make docker
docker run --rm -p 8080:8080 calculator-react-go
```

## Project layout

```
backend/
  cmd/server/        starts the server, reads config
  internal/calc/     pure math, knows nothing about HTTP
  internal/api/      routes, JSON, validation, error mapping
frontend/src/
  expression/        text -> tokens -> tree, pure functions
  api/               the only code that calls fetch
  calculator/        walks the tree, plus the React UI
docs/demo/           records the demo in this README
```

- [AGENTS.md](AGENTS.md): the full spec and the rules for the code
- [DESIGN.md](DESIGN.md): the look of the calculator screen
- [docs/plan.md](docs/plan.md): the build order
- [docs/coverage.md](docs/coverage.md): how much of the code the tests run
- [docs/ai-prompts.md](docs/ai-prompts.md): the prompts given to Claude Code to build this, in order

## Development

You need:

- [Go](https://go.dev/dl/) 1.27 or newer
- [Node.js](https://nodejs.org/) 24.15 or newer, with npm
- `make`
- [golangci-lint](https://golangci-lint.run/docs/welcome/install/) 2, only for `make lint` and `make check`
- [FFmpeg](https://ffmpeg.org/download.html) with WebP support, only for `make demo`

```bash
make dev
```

Then open <http://localhost:5173>. This starts the API on port 8080 and the Vite dev server, which sends `/api` calls to
it. The first run also installs the npm packages.

Or run each side in its own terminal, from the root of the repo:

```bash
# Backend, on port 8080
(cd backend && go run ./cmd/server)
```

```bash
# Frontend, on port 5173
(cd frontend && npm ci && npm run dev)
```

| Command         | Does                                                   |
| --------------- | ------------------------------------------------------ |
| `make dev`      | runs both apps                                         |
| `make test`     | runs all tests                                         |
| `make lint`     | runs `golangci-lint`, the frontend lint and type check |
| `make check`    | runs lint, tests and build                             |
| `make coverage` | measures test coverage again, for `docs/coverage.md`   |
| `make docker`   | builds the image                                       |
| `make demo`     | records the demo at the top of this page again         |

The first `make demo` also downloads a browser, Chromium, to record with.

The server reads two environment variables:

| Variable     | Default | Does                                                              |
| ------------ | ------- | ----------------------------------------------------------------- |
| `PORT`       | `8080`  | the port to listen on; `make dev` needs the default               |
| `STATIC_DIR` | not set | the folder with the built frontend; without it, only the API runs |

## Tests

```bash
make test
```

Or one side at a time, from the root of the repo:

```bash
(cd backend && go test ./...)
(cd frontend && npm ci && npm test)
```

- **Backend:** table-driven tests for the math, and `httptest` requests that check the API and its errors.
- **Frontend:** the parser is tested as plain functions, the API client with a fake `fetch`, and the screen the way a
  person uses it, with React Testing Library.

[docs/coverage.md](docs/coverage.md) shows how much of the code the tests run. `make coverage` makes it again.
The code that only starts the server or puts the app on the page has no unit tests, so it shows as 0%.

## API

Every operation is a `POST` to `/api/v1/<name>` with a JSON body. These examples need the app to be running.

| Endpoint      | Body            | Result             |
| ------------- | --------------- | ------------------ |
| `/add`        | `{"a":2,"b":3}` | `a + b`            |
| `/subtract`   | `{"a":2,"b":3}` | `a - b`            |
| `/multiply`   | `{"a":2,"b":3}` | `a * b`            |
| `/divide`     | `{"a":6,"b":3}` | `a / b`            |
| `/power`      | `{"a":2,"b":3}` | `a ^ b`            |
| `/sqrt`       | `{"a":9}`       | square root of `a` |
| `/percentage` | `{"a":50}`      | `a / 100`          |

```bash
curl http://localhost:8080/api/v1/divide -d '{"a":6,"b":3}'
# {"result":2}

curl http://localhost:8080/api/v1/sqrt -d '{"a":9}'
# {"result":3}

curl http://localhost:8080/api/v1/divide -d '{"a":1,"b":0}'
# {"error":{"code":"division_by_zero","message":"Cannot divide by zero"}}
```

Errors are JSON too, with a `code` for programs and a `message` for people:

| Status | When                                                                                    |
| ------ | --------------------------------------------------------------------------------------- |
| `400`  | the body is not valid JSON, or a field is missing, unknown or not a number              |
| `404`  | there is no such endpoint                                                               |
| `405`  | the request is not a `POST`                                                             |
| `413`  | the body is over 1 KiB                                                                  |
| `422`  | the request is fine but the math is not, such as a divide by zero or a too large answer |
| `500`  | a bug in the server                                                                     |

[AGENTS.md](AGENTS.md#api) has every error code and the exact number rules.

## Design choices

Each choice has a cost. These are the main ones.

- **One API call per operation.** The frontend finds the order of the steps, and the backend does all the math. Each
  endpoint is small and easy to test. The cost: `2 + 3 * 4` takes two calls, and a long expression takes many.
- **Calls run one at a time, left side first.** The same expression always gives the same first error, and nothing runs
  after it. The cost: it is slower than running both sides at once.
- **A parser written by hand.** It needs no dependency, and an error can select the exact character that is wrong. The
  whole expression is checked before the first call. The cost: more code to own and test.
- **Short decimals add up as people expect.** `0.1 + 0.2` is `0.3`, not `0.30000000000000004`. Numbers of more than 12
  digits use plain float64 math, because there it is closer. The cost: two ways to do the same math, and a rule to
  explain.
- **`200 + 10%` is `220`.** Many everyday calculators do this, so people expect it. The cost: `%` means something else
  after `+` or `-` than it does elsewhere.
- **Only the Go standard library in the backend.** There is nothing to keep up to date but Go itself. The cost:
  JSON errors for a wrong path or method are written by hand.
- **One container for the page and the API.** One command runs everything, and there is no CORS to set up. The cost: the
  two cannot be scaled or released apart.
- **An image with only the server and the page in it.** It is about 10 MB and runs as a non-root user. The cost: there is
  no shell inside to debug with.
