import { formatPath } from "./formatPath";

test("uses dot notation for plain keys and keeps array indices", () => {
  expect(formatPath(["user", "name"])).toBe("user.name");
  expect(formatPath(["items[1]", "price"])).toBe("items[1].price");
  expect(formatPath(["matrix[0][2]"])).toBe("matrix[0][2]");
  expect(formatPath(["[3]", "a"])).toBe("[3].a");
});

test("brackets keys that dots would make ambiguous", () => {
  expect(formatPath(["a.b", "c.d"])).toBe('["a.b"]["c.d"]');
  expect(formatPath(["with space", "0"])).toBe('["with space"]["0"]');
  expect(formatPath(["", "x"])).toBe('[""].x');
  expect(formatPath(['say "hi"[2]'])).toBe('["say \\"hi\\""][2]');
});
