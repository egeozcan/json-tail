# An over-engineered JSON-oriented log tailer

![Screenshot of the app](json_tail.png "JSON-tail GUI")

It tails files and displays every line, parsing valid JSON lines and
displaying them as a table. JSONPath expressions can filter what is shown.

The backend is written in Go; the front-end is a React app that is
embedded in the produced binary. JSON-tail is a single executable that
opens the UI in your default browser.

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

## Development

Requirements: Go 1.26+, Node.js 22.12+.

    node build.js          # build the UI and the json-tail binary

    cd data
    npm run dev            # Vite dev server, proxies the API to a backend on :8080
    npm test               # frontend unit tests
    npm run typecheck
    npm run storybook

    go test -race ./...    # backend tests
