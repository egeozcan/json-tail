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

function filterBy(path: string) {
  fireEvent.change(screen.getByLabelText("JSONPath filter"), {
    target: { value: path },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filter" }));
}

describe("LogsApp", () => {
  it("shows each streamed log with the server's timestamp", () => {
    renderApp();

    sendLog("1", { level: "info", msg: "started" });
    sendLog("2", "not json at all");

    expect(logTitles()).toEqual([
      `${DATE} {"level":"info","msg":"started"}`,
      `${DATE} not json at all`,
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

  describe("structured records", () => {
    it("keeps the next draft when a previous paste finishes", async () => {
      renderApp();
      fireEvent.click(screen.getByRole("button", { name: "Paste log" }));
      const box = screen.getByLabelText("Log to add") as HTMLTextAreaElement;
      const add = screen.getByRole("button", { name: "Add log" });
      fireEvent.change(box, { target: { value: "level=info msg=first" } });
      fireEvent.click(add);
      const next = "level: warn\nmsg: second";
      fireEvent.change(box, { target: { value: next } });
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe("Log added"),
      );
      expect(box.value).toBe(next);
      fireEvent.click(add);
      expect(lastFetch().body.data).toBe(next);
      await waitFor(() => expect(box.value).toBe(""));
    });

    it("keeps a multiline paste together from submission to nested inspection", async () => {
      renderApp();
      const source =
        "level: warn\nuser:\n  name: Ada\nmsg: |\n  hello\n  world\n";
      fireEvent.click(screen.getByRole("button", { name: "Paste log" }));
      const box = screen.getByLabelText("Log to add");
      fireEvent.change(box, { target: { value: source } });
      fireEvent.click(screen.getByRole("button", { name: "Add log" }));
      expect(lastFetch()).toEqual({ url: "/log", body: { data: source } });
      await waitFor(() => expect((box as HTMLTextAreaElement).value).toBe(""));
      sendLog("pasted", lastFetch().body.data);

      const row = screen.getByRole("article", { name: /warn log/ });
      expect(within(row).getByText("YAML")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Depth"), {
        target: { value: "1" },
      });
      fireEvent.click(within(row).getByRole("button", { name: "Expand log" }));
      expect(
        within(row).getByRole("option", { name: "Auto (YAML)" }),
      ).toBeTruthy();
      expect(within(row).queryByText("Ada")).toBeNull();
      fireEvent.click(within(row).getByRole("button", { name: "Expand user" }));
      fireEvent.click(within(row).getByRole("button", { name: "Ada" }));
      expect(within(row).getByText("user.name")).toBeTruthy();
      expect(
        within(row).getByRole("button", { name: /hello\s+world/ }).textContent,
      ).toBe("hello\nworld\n");
      filterBy("$.msg");
      expect(within(row).queryByText("user.name")).toBeNull();
      expect(
        within(row).getByText("Click on a value to show the path"),
      ).toBeTruthy();
    });

    it("changes one row, preserves the choice, and can restore automatic detection", () => {
      renderApp();
      sendLog("first", "user.id=42");
      sendLog("second", "user.id=99");
      const row = within(logRow("42"));
      const expand = () =>
        fireEvent.click(row.getByRole("button", { name: "Expand log" }));
      const collapse = () =>
        fireEvent.click(row.getByRole("button", { name: "Collapse log" }));
      const select = () =>
        row.getByRole("combobox", { name: "Format" }) as HTMLSelectElement;
      expect(row.getByText("logfmt")).toBeTruthy();
      filterBy("$['user.id']");
      expect(logTitles().every((title) => title.includes('"user.id"'))).toBe(
        true,
      );

      expand();
      select().focus();
      fireEvent.change(select(), { target: { value: "TOML" } });
      expect(document.activeElement).toBe(select());
      sendLog("third", "level: info");
      filterBy("$.user.id");
      collapse();
      expect(row.getByText("TOML*")).toBeTruthy();
      expect(logTitles().map((t) => t.slice(DATE.length + 1))).toEqual([
        '[{"path":["$","user","id"],"value":42}]',
        "[]",
        "[]",
      ]);
      expand();
      expect(select().value).toBe("TOML");
      fireEvent.change(select(), { target: { value: "JSON" } });
      expect(row.getByRole("alert").textContent).toContain(
        "Showing the original text",
      );
      expect(row.getByText("user.id=42")).toBeTruthy();
      fireEvent.change(select(), { target: { value: "Auto" } });
      expect(row.queryByRole("alert")).toBeNull();
      collapse();
      filterBy("");
      expect(row.getByText("logfmt")).toBeTruthy();
      expect(row.getByText('{"user.id":"42"}')).toBeTruthy();
    });

    it("returns HTML to literal text after a format change", () => {
      renderApp();
      sendLog("html", 'body="<b>bold</b>"');
      const row = within(screen.getByRole("article"));
      expect(row.getByText("logfmt")).toBeTruthy();
      fireEvent.click(row.getByRole("button", { name: "Expand log" }));
      fireEvent.click(row.getByText("Render as HTML"));
      expect(row.getByText("bold").tagName).toBe("B");
      fireEvent.change(row.getByLabelText("Format"), {
        target: { value: "TOML" },
      });
      expect(row.queryByText("bold")).toBeNull();
      expect(row.getByRole("button", { name: "<b>bold</b>" })).toBeTruthy();
    });

    it("copies the exact source even after filtering and changing formats", () => {
      const writeText = vi.fn(async () => {});
      vi.stubGlobal("navigator", { clipboard: { writeText } });
      renderApp();
      const source = " // comment\n{level:'info', msg:'here',}\n";
      sendLog("first", source);
      filterBy("$.msg");
      const row = within(screen.getByRole("article", { name: /info log/ }));
      const copy = () =>
        fireEvent.click(row.getByRole("button", { name: "Copy log" }));
      copy();
      expect(writeText).toHaveBeenLastCalledWith(source);
      fireEvent.click(row.getByRole("button", { name: "Expand log" }));
      fireEvent.change(row.getByLabelText("Format"), {
        target: { value: "Text" },
      });
      expect(
        row.getByRole("link", { name: "Download log" }).getAttribute("href"),
      ).toBe("/download?logId=first");
      expect(row.getByText(/comment/).textContent).toBe(source);
      expect(screen.queryByRole("article", { name: /info log/ })).toBeNull();
      copy();
      expect(writeText).toHaveBeenCalledTimes(2);
      expect(writeText).toHaveBeenLastCalledWith(source);
    });

    it.each(["- null\n- ok", '[null,"ok"]'])(
      "can expand %j and continue streaming",
      (text) => {
        renderApp();
        sendLog("first", text);
        fireEvent.click(screen.getByRole("button", { name: "Expand log" }));
        expect(screen.getByRole("button", { name: "null" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "ok" })).toBeTruthy();
        sendLog("bad", "{broken");
        sendLog("good", 'level=info msg="next log"');
        filterBy("$.msg");
        expect(screen.getByText("{broken")).toBeTruthy();
        expect(screen.getByText(/next log/)).toBeTruthy();
        expect(screen.getAllByRole("article")).toHaveLength(3);
        filterBy("");
        expect(screen.getByRole("button", { name: "ok" })).toBeTruthy();
      },
    );
  });

  describe("accessibility", () => {
    it("offers a skip link to the logs", () => {
      renderApp();

      const link = screen.getByRole("link", { name: "Skip to logs" });
      expect(link.getAttribute("href")).toBe("#logs");
      expect(document.getElementById("logs")).toBe(
        screen.getByRole("main", { name: "Logs, 0 lines" }),
      );
    });

    it("names each log row by its time and severity", () => {
      renderApp();
      sendLog("1", { level: "error", msg: "boom" });

      const row = screen.getByRole("article");
      const time = row.querySelector("time")!.textContent;
      expect(row.getAttribute("aria-labelledby")).toBeTruthy();
      expect(
        row
          .getAttribute("aria-labelledby")!
          .split(" ")
          .map((id) => document.getElementById(id)?.textContent)
          .join(" "),
      ).toBe(`${time} error log`);
    });

    it("explains an invalid JSONPath expression next to the field", () => {
      renderApp();
      const field = screen.getByLabelText("JSONPath filter");

      fireEvent.change(field, { target: { value: "msg[" } });
      fireEvent.click(screen.getByRole("button", { name: "Apply filter" }));

      expect(screen.getByRole("alert").textContent).toContain(
        "not a valid JSONPath",
      );
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(field.getAttribute("aria-describedby")).toBe(
        screen.getByRole("alert").id,
      );

      fireEvent.change(field, { target: { value: "$.msg" } });
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("shows the server's reason when a file cannot be tailed", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response("open /nope: no such file", { status: 422 }),
      );
      renderApp();

      fireEvent.change(screen.getByLabelText("File to tail"), {
        target: { value: "/nope" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Tail file" }));

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(
        "Could not tail /nope: open /nope: no such file",
      );
      expect(
        (screen.getByLabelText("File to tail") as HTMLInputElement).value,
      ).toBe("/nope");
    });

    it("announces a pasted log and clears the box", async () => {
      renderApp();

      const toggle = screen.getByRole("button", { name: "Paste log" });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("true");

      const box = screen.getByLabelText("Log to add") as HTMLTextAreaElement;
      fireEvent.change(box, { target: { value: '{"a":1}' } });
      fireEvent.click(screen.getByRole("button", { name: "Add log" }));

      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe("Log added"),
      );
      expect(box.value).toBe("");
    });

    it("moves focus to the next log when one is deleted", () => {
      renderApp();
      sendLog("a", { n: 1 });
      sendLog("b", { n: 2 });

      const del = within(logRow('{"n":1}')).getByRole("button", {
        name: "Delete log",
      });
      del.focus();
      fireEvent.click(del);

      expect(logRow('{"n":2}').contains(document.activeElement)).toBe(true);
    });

    it("keeps focus on a nested toggle after pressing it", () => {
      renderApp();
      sendLog("1", { user: { name: "ada" } });
      fireEvent.click(
        within(logRow("ada")).getByRole("button", { name: "Expand log" }),
      );

      const toggle = screen.getByRole("button", { name: "Collapse user" });
      toggle.focus();
      fireEvent.click(toggle);

      expect(document.activeElement).toBe(toggle);
      expect(toggle.getAttribute("aria-label")).toBe("Expand user");
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
    });

    it("lets keyboard users pick a value to see its path", () => {
      renderApp();
      sendLog("1", { user: { name: "ada" } });
      fireEvent.click(screen.getByRole("button", { name: "Expand log" }));

      const value = screen.getByRole("button", { name: "ada" });
      expect(value.getAttribute("aria-pressed")).toBe("false");
      fireEvent.click(value);

      expect(value.getAttribute("aria-pressed")).toBe("true");
      expect(screen.getByText("user.name")).toBeTruthy();
    });

    it("gives array tables column headers and object tables row headers", () => {
      renderApp();
      sendLog("1", { items: [{ price: 5 }, { price: 20 }] });
      fireEvent.click(screen.getByRole("button", { name: "Expand log" }));

      expect(screen.getByRole("columnheader", { name: "price" })).toBeTruthy();
      sendLog("2", { msg: "x" });
      fireEvent.click(screen.getAllByRole("button", { name: "Expand log" })[0]);
      expect(screen.getByRole("rowheader", { name: "msg" })).toBeTruthy();
    });
  });
});
