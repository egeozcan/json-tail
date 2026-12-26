// In Auto, don't turn an unfinished or nested TOML literal into a
// string. Simple bracketed values such as [2001:db8::1]:443 are valid logs.
function looksLikeTomlFragment(value: string) {
  if (value.startsWith("[")) return !/^\[[^\[\]{}']*\][^\[\]{}']*$/.test(value);
  if (value.startsWith("{")) return !/^\{[^\[\]{}']*\}$/.test(value);
  if (value.startsWith("'")) return !/^'[^']*'$/.test(value);
  return false;
}

/**
 * A complete logfmt record, never a partial match in arbitrary prose.
 * Sticky matching makes every token start where the previous one ended.
 * Values stay strings, so e.g. trace=00042 keeps its leading zeros.
 */
export function parseLogfmt(text: string, auto: boolean) {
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
    // URLs, paths and comments may contain an equals sign. Only treat
    // these as fields when explicitly asked to read the record as logfmt.
    if (
      auto &&
      (/^[#/;]/.test(key) || key.includes("://") || key.includes("?"))
    ) {
      return undefined;
    }
    if (auto && bare && looksLikeTomlFragment(bare)) return undefined;
    fields[key] = quoted === undefined ? bare : JSON.parse('"' + quoted + '"');
  }

  return input ? fields : undefined;
}
