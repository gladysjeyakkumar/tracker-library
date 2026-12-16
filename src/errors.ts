import type { Issue } from "./types.js";

export class AppError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ParseError extends AppError {
  readonly line: number;

  constructor(message: string, line: number) {
    super(message, "parse_error");
    this.line = line;
  }
}

export class ValidationError extends AppError {
  readonly issues: Issue[];

  constructor(issues: Issue[]) {
    super("Record validation failed", "validation_error");
    this.issues = issues;
  }
}

export class SourceError extends AppError {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message, "source_error");

    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}