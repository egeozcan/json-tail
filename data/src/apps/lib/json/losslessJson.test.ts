import { parseJson, stringifyJson } from "./losslessJson";

test("keeps integers beyond 2^53 exact", () => {
  const text = '{"id":12345678901234567890,"neg":-9007199254740993,"n":42}';
  const data = parseJson(text) as Record<string, unknown>;

  expect(data.id).toBe(12345678901234567890n);
  expect(data.neg).toBe(-9007199254740993n);
  expect(data.n).toBe(42);
  expect(stringifyJson(data)).toBe(text);
});

test("leaves floats and everything else alone", () => {
  const text = '{"f":3.141592653589793,"e":1e-12,"s":"12345678901234567890"}';
  expect(parseJson(text)).toEqual({
    f: 3.141592653589793,
    e: 1e-12,
    s: "12345678901234567890",
  });
});
