import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TableDisplay } from "./TableDisplay";
import { parseJson } from "../../../lib/json/losslessJson";

afterEach(cleanup);

const show = (data: unknown) =>
  render(<TableDisplay path={[]} maxLevel={0} displayObject={data} />);

describe("TableDisplay", () => {
  it("makes empty and blank values visible and names them", () => {
    show({ e: "", s: "   ", o: {}, a: [] });

    expect(
      screen.getByRole("button", { name: "empty string" }).textContent,
    ).toBe('""');
    expect(
      screen.getByRole("button", { name: "whitespace only" }).textContent,
    ).toBe('"   "');
    expect(
      screen.getByRole("button", { name: "empty object" }).textContent,
    ).toBe("{}");
    expect(
      screen.getByRole("button", { name: "empty array" }).textContent,
    ).toBe("[]");
    expect(screen.queryByText("[object Object]")).toBeNull();
    expect(screen.queryByText("Render as HTML")).toBeNull();
  });

  it("shows an empty key, without treating its value as selected", () => {
    show({ "": "v" });

    expect(
      screen.getByRole("rowheader", { name: "empty string" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "v" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("numbers the elements of a list", () => {
    show({ tags: ["a", "b"] });

    expect(screen.getByRole("rowheader", { name: "0" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "1" })).toBeTruthy();
  });

  it("brackets keys in the path that dots would make ambiguous", () => {
    show({ "a.b": { "c d": 1 } });

    fireEvent.click(screen.getByRole("button", { name: "1" }));

    expect(screen.getByText('["a.b"]["c d"]')).toBeTruthy();
  });

  it("shows integers beyond 2^53 exactly", () => {
    show(parseJson('{"id":12345678901234567890}'));

    expect(
      screen.getByRole("button", { name: "12345678901234567890" }),
    ).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "id" })).toBeTruthy();
  });

  it("marks long keys so they wrap in their own box", () => {
    const key = "k".repeat(41);
    show({ [key]: 1, short: 2 });

    expect(screen.getByText(key).classList.contains("long")).toBe(true);
    expect(screen.getByText("short").classList.contains("long")).toBe(false);
  });
});
