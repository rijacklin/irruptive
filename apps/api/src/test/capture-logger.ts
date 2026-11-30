import { pino } from "pino";
import type { Logger } from "../logger.js";

export interface LogEntry {
  level: number;
  msg: string;
  [field: string]: unknown;
}

/** Creates a logger whose JSON output is collected for assertions. */
export function createCaptureLogger(): { logger: Logger; logs: LogEntry[] } {
  const logs: LogEntry[] = [];
  const logger = pino(
    { level: "trace" },
    {
      write(line: string) {
        logs.push(JSON.parse(line) as LogEntry);
      },
    },
  );

  return { logger, logs };
}
