import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { FakeWebSocket } from "../../test/FakeWebSocket";
import { LogsApp } from "./LogsApp";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  FakeWebSocket.reset();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const DATE = "2026-01-02T03:04:05.000Z";

function renderApp() {
  render(<LogsApp logWebSocketSourceUrl="ws://localhost/tail" />);
}

function sendLog(id: string, data: unknown) {
  FakeWebSocket.get("/tail").receive({
    id,
    data: typeof data === "string" ? data : JSON.stringify(data),
    date: DATE,
  });
}

/** The row for the log whose title contains text. */
function logRow(text: string) {
  const row = screen.getByText(text, { exact: false }).closest(".logContainer");
  if (!(row instanceof HTMLElement)) {
    throw new Error(`no log row containing ${text}`);
  }
  return row;
}

/** Each row's time followed by its one-line summary. */
const logTitles = () =>
  Array.from(document.querySelectorAll(".logContainer")).map(
    (row) =>
      `${row.querySelector("time")?.getAttribute("dateTime")} ` +
      row.querySelector(".logSummary")?.textContent,
  );

const lastFetch = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url, body: JSON.parse(init.body) };
};

describe("LogsApp", () => {
  it("shows each streamed log with the server's timestamp", () => {
    renderApp();

    sendLog("1", { level: "info", msg: "started" });
    sendLog("2", "not json at all");

    expect(logTitles()).toEqual([
      `${DATE} {"level":"info","msg":"started"}`,
      `${DATE} "not json at all"`,
    ]);
  });

  it("expands a log into a table and shows the path of a clicked value", () => {
    renderApp();
    sendLog("1", { user: { name: "ada" } });

    const row = logRow("ada");
    fireEvent.click(within(row).getByRole("button", { name: "Expand log" }));

    expect(within(row).getAllByRole("table").length).toBeGreaterThan(0);
    expect(
      within(row).getByText("Click on a value to show the path"),
    ).toBeTruthy();

    fireEvent.click(within(row).getByText("ada", { exact: false }));
    expect(within(row).getByText("user.name")).toBeTruthy();

    fireEvent.click(within(row).getByRole("button", { name: "Collapse log" }));
    expect(within(row).queryAllByRole("table")).toEqual([]);
  });

  it("filters what each log shows with a JSONPath expression", () => {
    renderApp();
    sendLog("1", { level: "info", msg: "hello" });

    fireEvent.change(screen.getByLabelText("JSONPath filter"), {
      target: { value: "$.msg" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filter" }));

    expect(logTitles()).toEqual([
      `${DATE} [{"path":["$","msg"],"value":"hello"}]`,
    ]);
  });

  it("ignores an invalid JSONPath expression", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    renderApp();
    sendLog("1", { msg: "hello" });

    fireEvent.change(screen.getByLabelText("JSONPath filter"), {
      target: { value: "msg[" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply filter" }));

    expect(logTitles()).toEqual([`${DATE} {"msg":"hello"}`]);
  });

  it("deletes a log on the server and then removes it", async () => {
    renderApp();
    sendLog("keep", { n: 1 });
    sendLog("drop", { n: 2 });

    fireEvent.click(
      within(logRow('{"n":2}')).getByRole("button", { name: "Delete log" }),
    );

    expect(lastFetch()).toEqual({ url: "/delete", body: { id: "drop" } });
    await waitFor(() => expect(logTitles()).toEqual([`${DATE} {"n":1}`]));
  });

  it("clears all logs on reset", () => {
    renderApp();
    sendLog("1", { n: 1 });
    sendLog("2", { n: 2 });

    fireEvent.click(screen.getByRole("button", { name: "Clear logs" }));

    expect(logTitles()).toEqual([]);
  });

  it("asks the server to tail a file and lists the tailed files", async () => {
    renderApp();

    fireEvent.change(screen.getByLabelText("File to tail"), {
      target: { value: "/var/log/app.log" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tail file" }));

    expect(lastFetch()).toEqual({
      url: "/addFile",
      body: { path: "/var/log/app.log" },
    });
    await waitFor(() =>
      expect(
        (screen.getByLabelText("File to tail") as HTMLInputElement).value,
      ).toBe(""),
    );

    FakeWebSocket.get("/state").receive(["/var/log/app.log"]);
    fireEvent.click(
      screen.getByRole("button", { name: "Stop tailing /var/log/app.log" }),
    );
    expect(lastFetch()).toEqual({
      url: "/removeFile",
      body: { path: "/var/log/app.log" },
    });
  });

  it("sends a pasted log to the server", () => {
    renderApp();

    fireEvent.click(screen.getByRole("button", { name: "Paste log" }));
    fireEvent.change(screen.getByLabelText("Log to add"), {
      target: { value: '{"pasted":true}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add log" }));

    expect(lastFetch()).toEqual({
      url: "/log",
      body: { data: '{"pasted":true}' },
    });
  });

  it("changes how deep nested values are expanded", () => {
    renderApp();
    const select = screen.getByLabelText("Depth") as HTMLSelectElement;

    fireEvent.change(select, { target: { value: "2" } });

    expect(select.value).toBe("2");
  });
});
