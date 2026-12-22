export type Category =
  | "hardware"
  | "software"
  | "access"
  | "other";

export type Status =
  | "new"
  | "in_review"
  | "approved"
  | "fulfilled"
  | "rejected";

// Existing CSV library record
export interface TrackerRecord {
  title: string;
  description: string;
  owner: string;
  category: Category;
  status: Status;
}

// API product contract record
export interface ApiRecord extends TrackerRecord {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface Issue {
  field: string;
  issue: string;
}

export interface Rejected {
  line: number;
  issues: Issue[];
}

export interface LoadResult {
  records: TrackerRecord[];
  rejected: Rejected[];
}

export interface Count<K extends string> {
  key: K;
  count: number;
}