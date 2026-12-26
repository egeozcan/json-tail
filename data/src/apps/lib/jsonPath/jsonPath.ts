import { JSONPath } from "jsonpath-plus";

export interface JsonPathNode {
  path: (string | number)[];
  value: unknown;
}

interface JsonPathResult {
  pointer: string;
  value: unknown;
}

function toPathArray(root: unknown, pointer: string): (string | number)[] {
  // JSON Pointer preserves literal keys. Only array indexes are numbers.
  const path: (string | number)[] = ["$"];
  let parent = root;
  for (const token of pointer.split("/").slice(1)) {
    const key = token.replaceAll("~1", "/").replaceAll("~0", "~");
    path.push(Array.isArray(parent) && /^\d+$/.test(key) ? Number(key) : key);
    parent =
      parent !== null &&
      typeof parent === "object" &&
      Object.hasOwn(parent, key)
        ? (parent as Record<string, unknown>)[key]
        : undefined;
  }
  return path;
}

/**
 * Runs a JSONPath query and returns every match together with its location,
 * e.g. `[{ path: ["$", "items", 0], value: … }]`. Throws on an invalid path.
 */
export function queryNodes(data: unknown, path: string): JsonPathNode[] {
  // jsonpath-plus treats a falsy root as a missing input.
  if (!data) {
    return path === "$" ? [{ path: ["$"], value: data }] : [];
  }
  const results = JSONPath({
    path,
    json: data as object,
    resultType: "all",
    eval: "safe",
  }) as unknown as JsonPathResult[];

  return results.map(({ pointer, value }) => ({
    path: toPathArray(data, pointer),
    value,
  }));
}

export function isValidJsonPath(path: string): boolean {
  if (!path.trim().startsWith("$")) {
    return false;
  }
  try {
    queryNodes({}, path);
    return true;
  } catch {
    return false;
  }
}
