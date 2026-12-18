import { parseRecordsWithLines } from "./csv.js";
import { validateRecord } from "./validate.js";
import { SourceError, ValidationError } from "./errors.js";
async function loadSource(source, timeoutMs) {
    if (timeoutMs === undefined) {
        return source();
    }
    let timer;
    try {
        return await Promise.race([
            source(),
            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    reject(new Error("Source timeout"));
                }, timeoutMs);
            })
        ]);
    }
    finally {
        if (timer !== undefined) {
            clearTimeout(timer);
        }
    }
}
export async function loadRecords(source, options = {}) {
    const retries = Math.max(0, Math.floor(options.retries ?? 0));
    let text;
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            text = await loadSource(source, options.timeoutMs);
            break;
        }
        catch (error) {
            lastError = error;
        }
    }
    if (text === undefined) {
        throw new SourceError("Unable to load source", lastError);
    }
    const rows = parseRecordsWithLines(text);
    const records = [];
    const rejected = [];
    for (const row of rows) {
        try {
            records.push(validateRecord(row.record));
        }
        catch (error) {
            if (error instanceof ValidationError) {
                rejected.push({
                    line: row.line,
                    issues: error.issues
                });
            }
            else {
                throw error;
            }
        }
    }
    return { records, rejected };
}
