
import { parseRecordsWithLines } from "./csv.js";
import { validateRecord } from "./validate.js";
import { SourceError, ValidationError } from "./errors.js";
import type { LoadResult, Rejected } from "./types.js";

interface LoadOptions {
  retries?: number;
  timeoutMs?: number;
}

async function loadSource(
  source: () => Promise<string>,
  timeoutMs?: number
): Promise<string> {
  if (timeoutMs === undefined) {
    return source();
  }

  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      source(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Source timeout"));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function loadRecords(
  source: () => Promise<string>,
  options: LoadOptions = {}
): Promise<LoadResult> {
  const retries = Math.max(0, Math.floor(options.retries ?? 0));

  let text: string | undefined;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      text = await loadSource(source, options.timeoutMs);
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (text === undefined) {
    throw new SourceError("Unable to load source", lastError);
  }

  const rows = parseRecordsWithLines(text);

  const records: LoadResult["records"] = [];
  const rejected: Rejected[] = [];

  for (const row of rows) {
    try {
      records.push(validateRecord(row.record));
    } catch (error) {
      if (error instanceof ValidationError) {
        rejected.push({
          line: row.line,
          issues: error.issues
        });
      } else {
        throw error;
      }
    }
  }

  return { records, rejected };
}
