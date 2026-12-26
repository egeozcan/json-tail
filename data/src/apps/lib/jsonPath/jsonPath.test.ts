import { isValidJsonPath, queryNodes } from "./jsonPath";

const data = {
  store: {
    book: [
      { title: "A", price: 5 },
      { title: "B", price: 15 },
    ],
  },
};

describe("queryNodes", () => {
  it.each([null, false, 0, ""])("keeps the root value %j", (value) => {
    expect(queryNodes(value, "$")).toEqual([{ path: ["$"], value }]);
    expect(queryNodes(value, "$.missing")).toEqual([]);
  });

  it("returns values with their path arrays", () => {
    expect(queryNodes(data, "$.store.book[*].title")).toEqual([
      { path: ["$", "store", "book", 0, "title"], value: "A" },
      { path: ["$", "store", "book", 1, "title"], value: "B" },
    ]);
  });

  it("keeps numeric object keys exact and uses numbers only for array indexes", () => {
    const records = [{ "00042": "red", "9007199254740993": "blue" }];
    expect(queryNodes(records, "$[0].*")).toEqual([
      { path: ["$", 0, "00042"], value: "red" },
      { path: ["$", 0, "9007199254740993"], value: "blue" },
    ]);
    expect(queryNodes({ "1": ["first"] }, "$.*[0]")).toEqual([
      { path: ["$", "1", 0], value: "first" },
    ]);
  });

  it("preserves punctuation within path segments", () => {
    const key = "a/b~1[0]'x";
    expect(queryNodes({ [key]: 5 }, "$.*")).toEqual([
      { path: ["$", key], value: 5 },
    ]);
  });

  it("supports filter expressions", () => {
    expect(
      queryNodes(data, "$.store.book[?(@.price < 10)].title").map(
        (n) => n.value,
      ),
    ).toEqual(["A"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(queryNodes(data, "$.nope")).toEqual([]);
  });
});

describe("isValidJsonPath", () => {
  it("accepts valid paths", () => {
    expect(isValidJsonPath("$.store.book[0]")).toBe(true);
    expect(isValidJsonPath("$..title")).toBe(true);
  });

  it("rejects paths that do not start at the root", () => {
    expect(isValidJsonPath("store.book")).toBe(false);
    expect(isValidJsonPath("")).toBe(false);
  });
});
