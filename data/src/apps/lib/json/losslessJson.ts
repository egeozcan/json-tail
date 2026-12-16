/*
 * JSON.parse rounds integers beyond 2^53, so log IDs like
 * 12345678901234567890 would be shown and copied wrong. Where the browser
 * exposes the source text to revivers (JSON.parse with source), such
 * integers are kept as BigInt and written back out unchanged.
 */

interface ReviverContext {
  source?: string;
}

type JsonWithRaw = typeof JSON & { rawJSON?: (text: string) => unknown };

export function parseJson(text: string): unknown {
  return JSON.parse(text, function (_key, value, context?: ReviverContext) {
    if (
      typeof value === "number" &&
      !Number.isSafeInteger(value) &&
      context?.source &&
      /^-?\d+$/.test(context.source)
    ) {
      return BigInt(context.source);
    }
    return value;
  });
}

export function stringifyJson(value: unknown): string {
  const rawJSON = (JSON as JsonWithRaw).rawJSON;
  return JSON.stringify(value, (_key, v) =>
    typeof v === "bigint" ? (rawJSON ? rawJSON(String(v)) : String(v)) : v,
  );
}
