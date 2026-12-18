interface ParsedRow {
    record: Record<string, string>;
    line: number;
}
export declare function parseRecordsWithLines(text: string): ParsedRow[];
export declare function parseRecords(text: string): Array<Record<string, string>>;
export {};
