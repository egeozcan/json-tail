# An over-engineered JSON-oriented log tailer

[![CI](https://github.com/egeozcan/json-tail/actions/workflows/ci.yml/badge.svg)](https://github.com/egeozcan/json-tail/actions/workflows/ci.yml)

![Screenshot of the app](json_tail.png "JSON-tail GUI")

It tails files and displays every line. JSON, JSON5, YAML, TOML and logfmt
records expand into tables, even when they share a file with plain text.

The backend is written in Go; the front-end is a React app that is
embedded in the produced binary. JSON-tail is a single executable that
opens the UI in your default browser.

## Features

- Tail several files at once, from the command line or the UI. Files that
  are rotated (moved away and recreated) or truncated keep being followed.
- Expand a structured log into a nested table and click a value to see its path.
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

### Log formats

Each line in a tailed file is a separate record. Use **Paste log** to add
a whole multiline document as one record. For example, try these lines
together in a file.

```text
{"level":"info","msg":"Started"}
{level:'debug', msg:'Checking inventory',}
{level: warn, user: {name: Ada}, msg: Stock low}
order = { id = 42, items = ["tea", "coffee"] }
level=info msg="Order placed" user.id=0042
```

The label on each row shows the detected format. Expand the row and
change **Format** to override it, or choose **Text** to read the original.
An asterisk marks a manual choice. It affects only that row in this browser
until you select **Auto** or reload. If a format cannot read the record,
the original text stays visible.

| Format | How Auto reads the examples |
| ------ | --------------------------- |
| JSON | Tried first, including scalar values and large integer IDs. |
| JSON5 | Allows comments, unquoted keys, single quotes and trailing commas. |
| YAML | Reads a single YAML 1.2 mapping or sequence. Use `$.user.name` on the third line. |
| TOML | Handles tables, arrays and dotted keys. Dates and times display as strings. |
| logfmt | Reads space-separated `key=value` pairs as strings. Use double quotes for spaces and JSON escapes. Dots are literal, so use `$['user.id']` on the last line. |

Some inputs fit more than one format. Auto reads `count=42` as logfmt
(the string `"42"`) and `count = 42` as TOML (the number `42`). It prefers
TOML for valid multiline assignments and arrays such as `flags=[2,4]`.
Auto accepts simple bracketed logfmt values such as `peer=[::1]:443` but
leaves unfinished or nested literals to TOML. Select logfmt to read
brackets as part of the string. Short log prefixes such as `[INFO]` and
`Error: timeout` stay as text unless you choose YAML. Choose YAML for
inline maps with empty values such as `{level: info, error: }` to see
the empty field as `null`.

**Copy log** and **Download log** keep the original record, including
comments and whitespace, even under a JSONPath filter. Downloads use
`log.json` for valid JSON and `log.txt` otherwise. Plain text stays visible
when you filter structured records.

Alternative formats fall back to text above 262,144 UTF-16 code units,
64 levels of nesting or 10,000 values. YAML 1.1 directives, aliases, custom
tags and streams of multiple documents are unsupported. Duplicate logfmt keys,
non-finite numbers and integers that a parser cannot represent exactly
also fall back to text. TOML dates and times use the browser's Temporal
API to preserve submillisecond precision. Records with leap seconds or
dates and times the browser cannot represent stay as text. These limits
do not change JSON parsing.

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
