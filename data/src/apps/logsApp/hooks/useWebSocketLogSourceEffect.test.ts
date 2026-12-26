import { renderHook } from "@testing-library/react";
import { FakeWebSocket } from "../../../test/FakeWebSocket";
import useWebSocketLogSourceEffect from "./useWebSocketLogSourceEffect";
import { AppActionTypes } from "../enums/AppActionTypes";
import { LogStatus } from "../components/log/enums/LogStatus";

beforeEach(() => {
  FakeWebSocket.reset();
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup() {
  const dispatch = vi.fn();
  const hook = renderHook(() =>
    useWebSocketLogSourceEffect("ws://localhost/tail", dispatch),
  );
  return { dispatch, ...hook };
}

const serverMessage = {
  id: "abc",
  data: '{"level":"info","msg":"hi"}',
  path: "/var/log/app.log",
  date: "2026-01-02T03:04:05Z",
};

describe("useWebSocketLogSourceEffect", () => {
  it("adds a log for each server message, parsing JSON lines", () => {
    const { dispatch } = setup();

    FakeWebSocket.get("/tail").receive(serverMessage);

    expect(dispatch).toHaveBeenCalledWith({
      type: AppActionTypes.Add,
      data: {
        logId: "abc",
        logData: { level: "info", msg: "hi" },
        source: { text: serverMessage.data, format: "JSON" },
        status: LogStatus.Minimized,
        time: new Date("2026-01-02T03:04:05Z"),
      },
    });
  });

  it("keeps lines that are not JSON as plain text", () => {
    const { dispatch } = setup();

    FakeWebSocket.get("/tail").receive({
      ...serverMessage,
      data: "plain text",
    });

    expect(dispatch.mock.calls[0][0].data.logData).toBe("plain text");
  });

  it("detects each record independently and keeps the original text", () => {
    const { dispatch } = setup();
    const records = [
      [" {name: 'Ada',} ", "JSON5", { name: "Ada" }],
      [
        "level: warn\nuser:\n  name: Lin\n",
        "YAML",
        { level: "warn", user: { name: "Lin" } },
      ],
      ["a: &a [*a]", "Text", "a: &a [*a]"],
      ["[user]\nid = 42", "TOML", { user: { id: 42 } }],
      ["{broken", "Text", "{broken"],
      [
        'level=info msg="still here"',
        "logfmt",
        { level: "info", msg: "still here" },
      ],
      ['{"id":12345678901234567890}', "JSON", { id: 12345678901234567890n }],
    ];
    const frame = records.map(([data], i) =>
      JSON.stringify({ ...serverMessage, id: String(i), data }),
    );
    frame.splice(2, 0, "null", '{"data":{}}');
    FakeWebSocket.get("/tail").receive(frame.join("\n"));

    expect(dispatch.mock.calls.map(([{ data }]) => data)).toEqual(
      records.map(([text, format, logData], i) =>
        expect.objectContaining({
          logId: String(i),
          logData,
          source: { text, format },
        }),
      ),
    );
  });

  it("uses the server's timestamp rather than the arrival time", () => {
    const { dispatch } = setup();

    FakeWebSocket.get("/tail").receive({
      ...serverMessage,
      date: "2020-05-06T07:08:09Z",
    });

    expect(dispatch.mock.calls[0][0].data.time).toEqual(
      new Date("2020-05-06T07:08:09Z"),
    );
  });

  it("skips an unreadable message but keeps the rest of the frame", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { dispatch } = setup();

    FakeWebSocket.get("/tail").receive(
      [
        JSON.stringify({ ...serverMessage, id: "1" }),
        "{not json",
        JSON.stringify({ ...serverMessage, id: "2" }),
      ].join("\n"),
    );

    expect(dispatch.mock.calls.map((c) => c[0].data.logId)).toEqual(["1", "2"]);
  });

  it("publishes the list of tailed files", () => {
    const { dispatch } = setup();

    FakeWebSocket.get("/state").receive(["/a.log", "/b.log"]);
    FakeWebSocket.get("/state").receive(null);

    expect(dispatch.mock.calls.map((c) => c[0])).toEqual([
      {
        type: AppActionTypes.SetFiles,
        data: { files: [{ path: "/a.log" }, { path: "/b.log" }] },
      },
      { type: AppActionTypes.SetFiles, data: { files: [] } },
    ]);
  });

  it("closes both sockets on unmount", () => {
    const { unmount } = setup();
    const sockets = [...FakeWebSocket.instances];

    unmount();

    expect(sockets).toHaveLength(2);
    expect(sockets.every((s) => s.closed)).toBe(true);
  });
});
