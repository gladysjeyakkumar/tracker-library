import { ParseError } from "./errors.js";
export function parseRecordsWithLines(text) {
    const input = text.replace(/^\uFEFF/, "");
    if (input.length === 0) {
        throw new ParseError("CSV is empty", 1);
    }
    const rows = [];
    let fields = [];
    let field = "";
    let line = 1;
    let rowStartLine = 1;
    let quoteStartLine = 1;
    let inQuotes = false;
    let afterQuote = false;
    function finishField() {
        fields.push(field);
        field = "";
        afterQuote = false;
    }
    function finishRow() {
        finishField();
        // Ignore completely blank lines outside quoted fields.
        if (!(fields.length === 1 && fields[0] === "")) {
            rows.push({ fields, line: rowStartLine });
        }
        fields = [];
        rowStartLine = line + 1;
    }
    for (let i = 0; i < input.length; i++) {
        const char = input[i];
        if (inQuotes) {
            if (char === '"') {
                if (input[i + 1] === '"') {
                    field += '"';
                    i++;
                }
                else {
                    inQuotes = false;
                    afterQuote = true;
                }
            }
            else if (char === "\r" && input[i + 1] === "\n") {
                field += "\r\n";
                i++;
                line++;
            }
            else {
                field += char;
                if (char === "\n" || char === "\r") {
                    line++;
                }
            }
            continue;
        }
        if (afterQuote) {
            if (char === ",") {
                finishField();
            }
            else if (char === "\n" || char === "\r") {
                if (char === "\r" && input[i + 1] === "\n") {
                    i++;
                }
                finishRow();
                line++;
                rowStartLine = line;
            }
            else {
                throw new ParseError("Unexpected character after closing quote", line);
            }
            continue;
        }
        if (char === '"') {
            if (field.length !== 0) {
                throw new ParseError("Quote inside an unquoted field", line);
            }
            inQuotes = true;
            quoteStartLine = line;
        }
        else if (char === ",") {
            finishField();
        }
        else if (char === "\n" || char === "\r") {
            if (char === "\r" && input[i + 1] === "\n") {
                i++;
            }
            finishRow();
            line++;
            rowStartLine = line;
        }
        else {
            field += char;
        }
    }
    if (inQuotes) {
        throw new ParseError("Unterminated quoted field", quoteStartLine);
    }
    // Finish the final row when the file does not end with a newline.
    if (fields.length > 0 || field.length > 0 || afterQuote) {
        finishRow();
    }
    if (rows.length === 0) {
        throw new ParseError("CSV has no header", 1);
    }
    const headers = rows[0].fields;
    if (headers.length === 0 || headers.some((header) => header.length === 0)) {
        throw new ParseError("Header names cannot be empty", rows[0].line);
    }
    if (new Set(headers).size !== headers.length) {
        throw new ParseError("Duplicate header names", rows[0].line);
    }
    const result = [];
    for (const row of rows.slice(1)) {
        if (row.fields.length !== headers.length) {
            throw new ParseError("Incorrect number of columns", row.line);
        }
        const record = {};
        headers.forEach((header, index) => {
            record[header] = row.fields[index];
        });
        result.push({ record, line: row.line });
    }
    return result;
}
export function parseRecords(text) {
    return parseRecordsWithLines(text).map((row) => row.record);
}
