export type Severity = "error" | "warn" | "info" | "debug";

const severityByName: Record<string, Severity> = {
  fatal: "error",
  panic: "error",
  critical: "error",
  crit: "error",
  error: "error",
  err: "error",
  warning: "warn",
  warn: "warn",
  info: "info",
  notice: "info",
  debug: "debug",
  trace: "debug",
};

export function severityForName(value: string): Severity | undefined {
  const name = value.trim().toLowerCase();
  return Object.hasOwn(severityByName, name) ? severityByName[name] : undefined;
}

/** The severity named by a log's level field, if it has a recognizable one. */
export function severityOf(data: unknown): Severity | undefined {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return undefined;
  }
  const record = data as Record<string, unknown>;
  for (const key of ["level", "severity", "lvl", "loglevel"]) {
    const value = record[key];
    if (typeof value === "string") {
      return severityForName(value);
    }
  }
  return undefined;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** Local wall-clock time with milliseconds, e.g. 14:03:09.120. */
export function formatClock(time: Date): string {
  return (
    `${pad(time.getHours())}:${pad(time.getMinutes())}:` +
    `${pad(time.getSeconds())}.${pad(time.getMilliseconds(), 3)}`
  );
}
