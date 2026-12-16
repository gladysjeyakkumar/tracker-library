
# Tracker Library

A TypeScript library for parsing, validating and aggregating Tracker CSV records.

## Features

- Parse CSV data.
- Validate Tracker records.
- Aggregate records by status, category or owner.
- Load records from asynchronous sources.
- Handle parsing, validation and source errors.

## Installation

```bash
npm install
```

## Usage

### 1. parseRecords

```ts
import { parseRecords } from "./src/index.js";

const records = parseRecords(
  "title,owner\nLaptop,Ana\n"
);

console.log(records);
```

### 2. validateRecord

```ts
import { validateRecord } from "./src/index.js";

const record = validateRecord({
  title: "Laptop",
  owner: "Ana",
  category: "hardware"
});

console.log(record);
```

### 3. aggregateBy

```ts
import { aggregateBy } from "./src/index.js";

const counts = aggregateBy([record], "status");

console.log(counts);
```

### 4. loadRecords

```ts
import { loadRecords } from "./src/index.js";

const result = await loadRecords(async () =>
  "title,owner,category\nLaptop,Ana,hardware\n"
);

console.log(result);
```

### 5. Error handling

```ts
import {
  AppError,
  ParseError,
  ValidationError,
  SourceError
} from "./src/index.js";

try {
  // Call library functions here.
} catch (error) {
  if (error instanceof ParseError) {
    console.log(error.line);
  } else if (error instanceof ValidationError) {
    console.log(error.issues);
  } else if (error instanceof SourceError) {
    console.log(error.cause);
  } else if (error instanceof AppError) {
    console.log(error.code);
  }
}
```

## Development Commands

```bash
npm run build
npm run lint
npm test
```

## Decisions

1. Used TypeScript strict mode to improve type safety.
2. Implemented a custom CSV parser to handle quoted fields and commas.
3. Used separate modules for parsing, validation, aggregation and loading.
4. Created custom error classes to identify different error types.
5. Used Vitest for unit testing.

## Project Structure

```text
src/
  types.ts
  errors.ts
  csv.ts
  validate.ts
  aggregate.ts
  load.ts
  index.ts

tests/
  index.test.ts
```
