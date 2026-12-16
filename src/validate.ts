
import { ValidationError } from "./errors.js";
import type {
  Category,
  Status,
  Issue,
  TrackerRecord
} from "./types.js";

const categories: Category[] = [
  "hardware",
  "software",
  "access",
  "other"
];

const statuses: Status[] = [
  "new",
  "in_review",
  "approved",
  "fulfilled",
  "rejected"
];

export function validateRecord(raw: unknown): TrackerRecord {
  const issues: Issue[] = [];

  if (
    typeof raw !== "object" ||
    raw === null ||
    Array.isArray(raw)
  ) {
    throw new ValidationError([
      { field: "", issue: "wrong_type" }
    ]);
  }

  const data = raw as Record<string, unknown>;

  const allowedFields = [
    "title",
    "description",
    "owner",
    "category",
    "status"
  ];

  for (const field of Object.keys(data)) {
    if (!allowedFields.includes(field)) {
      issues.push({
        field,
        issue: "unknown_field"
      });
    }
  }

  function checkText(
    field: string,
    min: number,
    max: number,
    required = true
  ): string {
    const value = data[field];

    if (value === undefined) {
      if (required) {
        issues.push({ field, issue: "required" });
      }
      return "";
    }

    if (typeof value !== "string") {
      issues.push({ field, issue: "wrong_type" });
      return "";
    }

    const trimmed = value.trim();

    if (required && trimmed.length === 0) {
      issues.push({ field, issue: "required" });
    } else if (required && trimmed.length < min) {
      issues.push({ field, issue: "too_short" });
    }

    if (trimmed.length > max) {
      issues.push({ field, issue: "too_long" });
    }

    return trimmed;
  }

  const title = checkText("title", 3, 120);
  const description = checkText("description", 0, 2000, false);
  const owner = checkText("owner", 1, 80);

  const categoryValue = data.category;
  let category: Category = "other";

  if (categoryValue === undefined) {
    issues.push({ field: "category", issue: "required" });
  } else if (typeof categoryValue !== "string") {
    issues.push({ field: "category", issue: "wrong_type" });
  } else if (!categories.includes(categoryValue as Category)) {
    issues.push({ field: "category", issue: "invalid_choice" });
  } else {
    category = categoryValue as Category;
  }

  const statusValue = data.status;
  let status: Status = "new";

  if (statusValue === undefined) {
    status = "new";
  } else if (typeof statusValue !== "string") {
    issues.push({ field: "status", issue: "wrong_type" });
  } else if (!statuses.includes(statusValue as Status)) {
    issues.push({ field: "status", issue: "invalid_choice" });
  } else {
    status = statusValue as Status;
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }

  return {
    title,
    description,
    owner,
    category,
    status
  };
}
