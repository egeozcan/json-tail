const identifier = /^[A-Za-z_$][\w$]*$/;

/**
 * Shows a path like ["user", "items[1]", "a.b"] as user.items[1]["a.b"]:
 * dot notation where a key allows it, brackets where it would be ambiguous.
 * Array indices arrive appended to the previous element, as "items[1]".
 */
export function formatPath(path: string[]): string {
  return path
    .map((element, i) => {
      const [, key, indices] = /^(.*?)((?:\[\d+\])*)$/s.exec(element)!;
      if (key === "" && indices) {
        return indices;
      }
      const part = identifier.test(key)
        ? (i > 0 ? "." : "") + key
        : `[${JSON.stringify(key)}]`;
      return part + indices;
    })
    .join("");
}
