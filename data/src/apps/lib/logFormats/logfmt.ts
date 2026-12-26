/**
 * A complete logfmt record, never a partial match in arbitrary prose.
 * Sticky matching makes every token start where the previous one ended.
 * Values stay strings, so e.g. trace=00042 keeps its leading zeros.
 */
export function parseLogfmt(text: string) {
  const pair =
    /([^\s="'{}\[\],]+)=(?:"((?:[^"\\\r\n]|\\.)*)"|([^\s"]*))(?=\s|$)\s*/y;
  const fields: Record<string, string> = Object.create(null);
  const input = text.trim();

  while (pair.lastIndex < input.length) {
    const match = pair.exec(input);
    if (!match || Object.hasOwn(fields, match[1])) {
      return undefined;
    }
    const [, key, quoted, bare] = match;
    // Let TOML handle literal strings, arrays and inline tables, including
    // rejecting unfinished ones. An apostrophe inside a word is fine.
    if (bare !== undefined && /^['\[{]/.test(bare)) {
      return undefined;
    }
    fields[key] = quoted === undefined ? bare : JSON.parse('"' + quoted + '"');
  }

  return input ? fields : undefined;
}
