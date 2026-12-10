export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function minLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? "info").toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return "info";
}

function shouldLog(level: LogLevel) {
  return LEVEL_ORDER[level] >= LEVEL_ORDER[minLevel()];
}

function redact(value: unknown): unknown {
  if (typeof value !== "string") return value;
  // Never echo tokens / secrets if accidentally passed.
  if (
    /token|secret|password|operator/i.test(value) &&
    value.length > 12
  ) {
    return "[redacted]";
  }
  return value;
}

export function createLogger(service: string) {
  function write(level: LogLevel, operation: string, detail?: unknown) {
    if (!shouldLog(level)) return;
    const payload = {
      ts: new Date().toISOString(),
      service,
      level,
      op: operation,
      ...(detail !== undefined
        ? {
            detail:
              detail instanceof Error
                ? { message: detail.message, name: detail.name }
                : redact(detail),
          }
        : {}),
    };
    const line = JSON.stringify(payload);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  }

  return {
    debug: (op: string, detail?: unknown) => write("debug", op, detail),
    info: (op: string, detail?: unknown) => write("info", op, detail),
    warn: (op: string, detail?: unknown) => write("warn", op, detail),
    error: (op: string, detail?: unknown) => write("error", op, detail),
  };
}

export type Logger = ReturnType<typeof createLogger>;
