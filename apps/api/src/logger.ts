import { pino, type Logger, type LoggerOptions } from "pino";

export type { Logger };

/**
 * Creates the application logger.
 *
 * Output is newline-delimited JSON for log aggregation; set `pretty` for local
 * development. Credentials and cookies are redacted defensively.
 */
export function createLogger(
  options: { level?: LoggerOptions["level"]; pretty?: boolean } = {},
): Logger {
  return pino({
    level: options.level ?? "info",
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "*.apiKey",
        "*.password",
      ],
      censor: "[redacted]",
    },
    ...(options.pretty
      ? { transport: { target: "pino-pretty", options: { colorize: true } } }
      : {}),
  });
}
