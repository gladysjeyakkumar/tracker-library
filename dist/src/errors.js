export class AppError extends Error {
    code;
    constructor(message, code) {
        super(message);
        this.name = new.target.name;
        this.code = code;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
export class ParseError extends AppError {
    line;
    constructor(message, line) {
        super(message, "parse_error");
        this.line = line;
    }
}
export class ValidationError extends AppError {
    issues;
    constructor(issues) {
        super("Record validation failed", "validation_error");
        this.issues = issues;
    }
}
export class SourceError extends AppError {
    cause;
    constructor(message, cause) {
        super(message, "source_error");
        if (cause !== undefined) {
            this.cause = cause;
        }
    }
}
