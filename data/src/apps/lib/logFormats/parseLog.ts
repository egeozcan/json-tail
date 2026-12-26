import JSON5 from "json5";
import { parse as parseToml } from "smol-toml";
import { isCollection, isScalar, Lexer, parseDocument, visit } from "yaml";
import { parseJson } from "../json/losslessJson";
import { severityForName } from "../logMeta";
import { parseLogfmt } from "./logfmt";

export const logFormats = [
  "JSON",
  "JSON5",
  "YAML",
  "TOML",
  "logfmt",
  "Text",
] as const;
export type LogFormat = (typeof logFormats)[number];
export type FormatChoice = "Auto" | LogFormat;

export interface ParsedLog {
  format: LogFormat;
  data: unknown;
}

const maxLength = 256 * 1024;
const maxDepth = 64;
const maxValues = 10_000;

function parseYaml(text: string, auto: boolean) {
  // Bound large collections before building the YAML syntax tree. Quoted
  // strings and block scalars are single tokens regardless of punctuation.
  if (text.length > maxDepth) {
    let flowDepth = 0;
    let items = 0;
    for (const token of new Lexer().lex(text)) {
      if (token === "[" || token === "{") flowDepth++;
      if (token === "]" || token === "}") flowDepth--;
      if (token === "-" || token === ":" || token === ",") items++;
      if (flowDepth > maxDepth || items > maxValues * 2) return undefined;
    }
  }
  const doc = parseDocument(text, {
    schema: "core",
    stringKeys: true,
    intAsBigInt: true,
    resolveKnownTags: false,
    merge: false,
    prettyErrors: false,
    // Check keys with a Set below instead of comparing every pair of keys.
    uniqueKeys: false,
  });
  if (
    doc.errors.length ||
    doc.warnings.length ||
    doc.directives.yaml.version !== "1.2" ||
    !isCollection(doc.contents)
  ) {
    return undefined;
  }
  visit(doc, {
    Map(_, map) {
      const keys = new Set<string>();
      for (const { key, value } of map.items) {
        if (
          !isScalar(key) ||
          typeof key.value !== "string" ||
          keys.has(key.value)
        ) {
          throw new Error("Invalid or duplicate key");
        }
        // YAML allows {broken} and {key: } as maps with implicit nulls.
        // Only infer a flow map from these when the user has chosen YAML.
        if (
          auto &&
          map.flow &&
          (!value ||
            (isScalar(value) && value.source === "" && value.value === null))
        ) {
          throw new Error("Missing flow map value");
        }
        keys.add(key.value);
      }
    },
  });
  return doc.toJS({ maxAliasCount: 0 });
}

/** Only give the table representable values. Never silently round an ID. */
function normalize(data: unknown): unknown {
  let remaining = maxValues;
  function convert(value: unknown, depth: number): unknown {
    if (--remaining < 0 || depth > maxDepth) {
      throw new Error("Record too complex");
    }
    if (typeof value === "bigint") {
      const n = Number(value);
      return Number.isSafeInteger(n) ? n : value;
    }
    if (
      typeof value === "number" &&
      (!Number.isFinite(value) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value)))
    ) {
      throw new Error("Unrepresentable number");
    }
    if (Array.isArray(value))
      return value.map((item) => convert(item, depth + 1));
    if (typeof value === "object" && value !== null) {
      // Older browsers can identify TOML dates, but Date would silently
      // lose submillisecond digits and normalize invalid calendar dates.
      if (value instanceof Date) throw new Error("Unsupported date");
      if (typeof Temporal !== "undefined") {
        if (value instanceof Temporal.ZonedDateTime) {
          return value.toString({ timeZoneName: "never" });
        }
        if (
          value instanceof Temporal.PlainDate ||
          value instanceof Temporal.PlainTime ||
          value instanceof Temporal.PlainDateTime
        ) {
          return value.toString();
        }
      }
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          convert(item, depth + 1),
        ]),
      );
    }
    return value;
  }
  return convert(data, 0);
}

type Alternative = Exclude<LogFormat, "JSON" | "Text">;

const tomlOptions = { integersAsBigInt: "asNeeded", maxDepth } as const;

const parsers: Record<Alternative, (text: string, auto: boolean) => unknown> = {
  JSON5: (text) => JSON5.parse(text),
  YAML: parseYaml,
  TOML: (text) => {
    const table = parseToml(text, {
      ...tomlOptions,
      useLegacyDate: typeof Temporal === "undefined",
    });
    return Object.keys(table).length ? table : undefined;
  },
  logfmt: parseLogfmt,
};

function looksLikeYaml(input: string): boolean {
  if (input.startsWith("{")) return /:\s/.test(input);
  if (input.startsWith("[")) return input.includes(",") || /:\s/.test(input);
  if (/^(---(?:\s|$)|-\s|#|%YAML)/.test(input)) return true;
  // Avoid common log prefixes, URLs and timestamps. More ambiguous keys
  // (including keys with spaces) can be selected explicitly in the row.
  const mapping =
    /^([\p{L}_][\p{L}\p{M}\p{N}_./-]*|"[^"]+"|'[^']+'):\s+\S/u.exec(input);
  if (!mapping) return false;
  // Severity prefixes and exceptions can look like YAML. Parsing them
  // would fold stack frames and discard a trailing "#42" as a comment.
  const key = mapping[1];
  const logPrefix = severityForName(key) || /(?:error|exception)$/i.test(key);
  const stackFrame = /\n[ \t]+at\s+\S/;
  if (!logPrefix && !stackFrame.test(input)) return true;
  return (
    /^[^:]+:\s*[\[{|>]/.test(input) ||
    /\n[ \t]*(?:-\s|[\p{L}_][\p{L}\p{M}\p{N}_./-]*:\s)/u.test(input)
  );
}

function candidates(input: string): Alternative[] {
  const formats: Alternative[] = [];
  if (/^(?:[\[{']|\/[*/])/.test(input)) formats.push("JSON5");

  if (input.includes("=")) {
    // Prefer logfmt for count=42, TOML for multiline assignments and
    // literals. A bracketed value can still be logfmt, e.g. an IPv6 peer.
    const key = /^[\p{L}\p{N}_.@-][\p{L}\p{M}\p{N}_.@/-]*=/u.exec(input);
    const value = key ? input.slice(key[0].length) : "";
    const tomlFirst = /[\r\n]/.test(input) || /^['\[{]/.test(value);
    if (key && !tomlFirst) formats.push("logfmt");
    if (!input.startsWith("{")) formats.push("TOML");
    if (key && tomlFirst) formats.push("logfmt");
  }
  if (looksLikeYaml(input)) formats.push("YAML");
  return formats;
}

export function parseLog(
  text: string,
  choice: FormatChoice = "Auto",
): ParsedLog {
  const fallback: ParsedLog = { format: "Text", data: text };
  if (choice === "Text") return fallback;
  if (choice === "Auto" || choice === "JSON") {
    try {
      return { format: "JSON", data: parseJson(text) };
    } catch {
      if (choice === "JSON") return fallback;
    }
  }

  if (text.length > maxLength) return fallback;
  const formats = choice === "Auto" ? candidates(text.trim()) : [choice];
  for (const format of formats) {
    let data: unknown;
    try {
      data = parsers[format](text, choice === "Auto");
    } catch {
      continue;
    }
    if (data !== undefined) {
      try {
        if (format === "TOML") {
          // Temporal clamps leap seconds to 59. Validate a copy with an
          // impossible time so TOML rejects actual leap seconds while
          // allowing the same characters in strings and comments.
          const check = text.replace(/\d\d:\d\d:60(?!\d)/g, "00:00:61");
          if (check !== text) {
            parseToml(check, { ...tomlOptions, useLegacyDate: false });
          }
        }
        return { format, data: normalize(data) };
      } catch {
        // A successful parse with unsupported values must not be reinterpreted.
        return fallback;
      }
    }
  }
  return fallback;
}
