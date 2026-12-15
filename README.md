# An over-engineered JSON-oriented log tailer

[![CI](https://github.com/egeozcan/json-tail/actions/workflows/ci.yml/badge.svg)](https://github.com/egeozcan/json-tail/actions/workflows/ci.yml)

![Screenshot of the app](json_tail.png "JSON-tail GUI")

It tails files and displays every line, parsing valid JSON lines and
displaying them as a table.

The backend is written in Go; the front-end is a React app that is
embedded in the produced binary. JSON-tail is a single executable that
opens the UI in your default browser.

## Features

- Tail several files at once, from the command line or the UI. Files that
  are rotated (moved away and recreated) or truncated keep being followed.
- Expand any JSON line into a nested table; click a value to see its path.
- Filter what each log shows with a [JSONPath](https://github.com/JSONPath-Plus/JSONPath)
  expression such as `$.user.name` or `$..items[?(@.price < 10)]`.
- Limit how deep nested values are expanded.
- Copy, download or delete individual logs, or paste a log in by hand.
- Optionally render a string value as HTML.

## Usage

    json-tail -file ./my/json.log -file ./other.log

| Flag           | Default     | Description                                                              |
| -------------- | ----------- | ------------------------------------------------------------------------ |
| `-file`        |             | A file to tail. Can be repeated; more can be added from the UI.          |
| `-host`        | `localhost` | Interface to listen on. Anything else exposes your files to the network. |
| `-port`        | `8080`      | Port to listen on.                                                       |
| `-usePolling`  | `true`      | Poll for file changes instead of using filesystem notifications.         |
| `-openBrowser` | `true`      | Open the UI in the default browser on start.                             |

Press Ctrl+C to stop.

### Security

The UI can tail any file your user can read, so the server only listens on
`localhost` by default. It also rejects websocket connections and
state-changing requests that come from other websites, so a page open in
your browser cannot use it to read your files. Think twice before passing
`-host 0.0.0.0`.

## Development

Requirements: Go 1.26+, Node.js 22.22.2+, 24.15+ or 26+ (not 25).

    node build.js          # build the UI and the json-tail binary

    cd data
    npm run dev            # Vite dev server, proxies the API to a backend on :8080
    npm test               # frontend tests (Vitest)
    npm run typecheck      # TypeScript 7
    npm run storybook      # component explorer
    npm run format         # Prettier

    go test -race ./...    # backend tests

### Layout

| Path                    | Contents                                           |
| ----------------------- | -------------------------------------------------- |
| `main.go`               | Flags, startup, graceful shutdown                  |
| `server.go`             | HTTP API, websockets, file tailing                 |
| `browser.go`            | Opening the default browser                        |
| `data/src/apps/logsApp` | The React app: state, websocket hook, components   |
| `data/src/apps/lib`     | Shared helpers (JSONPath, websocket URLs)          |
| `data/src/test`         | Test helpers, such as a fake WebSocket             |
| `data/dist`             | Built UI, embedded into the binary with `go:embed` |

### Tests

- **Backend** tests run a real server and talk to it over HTTP and
  websockets: tailing, file rotation and truncation, very long lines, many
  concurrent clients, request validation, cross-origin protection, startup
  flags, browser opening and shutdown. CI runs them with the race detector.
- **Frontend** tests cover the state reducer, the websocket hook (with a fake
  WebSocket), the log component, and the whole app as a user drives it.
  Every Storybook story is also rendered as a test, so new stories are
  checked automatically.

CI runs the typecheck, both test suites and the production build on every
push and pull request.

TypeScript 7 runs `tsc`; TypeScript 6 is installed next to it only because
Storybook needs its API to read component props.
