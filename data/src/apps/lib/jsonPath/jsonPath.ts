import { JSONPath } from "jsonpath-plus";

export interface JsonPathNode {
  path: (string | number)[];
  value: unknown;
}

interface JsonPathResult {
  path: string;
  value: unknown;
}

function toPathArray(path: string): (string | number)[] {
  return JSONPath.toPathArray(path).map((segment) =>
    /^\d+$/.test(segment) ? Number(segment) : segment,
  );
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

  return results.map(({ path, value }) => ({ path: toPathArray(path), value }));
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
