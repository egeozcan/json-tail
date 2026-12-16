export function isRenderableAsString(obj: any) {
  if (Array.isArray(obj)) {
    return obj.length === 0;
  }

  if (
    ["string", "number", "bigint", "undefined", "boolean"].includes(typeof obj)
  ) {
    return true;
  }

  return (
    obj === null || (typeof obj === "object" && Object.keys(obj).length === 0)
  );
}
