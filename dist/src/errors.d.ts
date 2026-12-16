import type { Issue } from "./types.js";
export declare class AppError extends Error {
    readonly code: string;
    constructor(message: string, code: string);
}
export declare class ParseError extends AppError {
    readonly line: number;
    constructor(message: string, line: number);
}
export declare class ValidationError extends AppError {
    readonly issues: Issue[];
    constructor(issues: Issue[]);
}
export declare class SourceError extends AppError {
    readonly cause?: unknown;
    constructor(message: string, cause?: unknown);
}
