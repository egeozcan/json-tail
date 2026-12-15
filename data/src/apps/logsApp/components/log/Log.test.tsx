import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Log } from "./Log";
import { LogStatus } from "./enums/LogStatus";
import type { ILog } from "../../interfaces/ILog";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const makeLog = (data: unknown, status = LogStatus.Minimized): ILog => ({
  id: 42,
  data,
  status,
  time: new Date("2026-01-02T03:04:05Z"),
});

/** Renders a Log whose expand button works, like the real list does. */
function ToggleableLog({ data }: { data: unknown }) {
  const [status, setStatus] = useState(LogStatus.Minimized);
  return (
    <Log
      log={makeLog(data, status)}
      toggleState={() =>
        setStatus((s) =>
          s === LogStatus.Shown ? LogStatus.Minimized : LogStatus.Shown,
        )
      }
    />
  );
}

describe("Log", () => {
  it("copies the log's JSON to the clipboard", () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<Log log={makeLog({ a: [1, 2] })} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy log" }));

    expect(writeText).toHaveBeenCalledWith('{"a":[1,2]}');
  });

  it("copies the whole log even when a JSONPath filter is applied", () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<Log log={makeLog({ a: 1, b: 2 })} pathSelector="$.a" />);

    fireEvent.click(screen.getByRole("button", { name: "Copy log" }));

    expect(writeText).toHaveBeenCalledWith('{"a":1,"b":2}');
  });

  it("opens the server's download URL for the log", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<Log log={makeLog({ a: 1 })} />);

    fireEvent.click(screen.getByRole("button", { name: "Download log" }));

    expect(open).toHaveBeenCalledWith("/download?logId=42");
  });

  it("can be expanded and collapsed with the keyboard", () => {
    render(<ToggleableLog data={{ a: 1 }} />);

    fireEvent.keyDown(screen.getByRole("button", { name: "Expand log" }), {
      key: "Enter",
    });
    expect(screen.getAllByRole("table").length).toBeGreaterThan(0);

    fireEvent.keyDown(screen.getByRole("button", { name: "Collapse log" }), {
      key: " ",
    });
    expect(screen.queryAllByRole("table")).toEqual([]);
  });

  it("calls the delete handler, but not while the log is being removed", () => {
    const setDeleted = vi.fn();
    const { rerender } = render(
      <Log log={makeLog({ a: 1 })} setDeleted={setDeleted} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete log" }));
    expect(setDeleted).toHaveBeenCalledTimes(1);

    rerender(
      <Log
        log={makeLog({ a: 1 }, LogStatus.Unloading)}
        setDeleted={setDeleted}
      />,
    );
    expect(screen.getByText("Removing...")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy log" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Delete log" }));
    expect(setDeleted).toHaveBeenCalledTimes(1);
  });

  it("renders a value as HTML on request and back as text", () => {
    render(<Log log={makeLog({ body: "<b>bold</b>" }, LogStatus.Shown)} />);
    const asText = () => screen.queryByText("<b>bold</b>", { exact: false });
    const asHtml = () => document.querySelector(".html-container b");

    expect(asText()).toBeTruthy();
    expect(asHtml()).toBeNull();

    fireEvent.click(screen.getByText("Render as HTML"));
    expect(asHtml()?.textContent).toBe("bold");

    fireEvent.click(screen.getByText("Render as string"));
    expect(asHtml()).toBeNull();
    expect(asText()).toBeTruthy();
  });

  it("does not offer HTML rendering for keys", () => {
    render(<Log log={makeLog({ body: "x" }, LogStatus.Shown)} />);

    expect(screen.getAllByText("Render as HTML")).toHaveLength(1);
  });
});
