import type { TrackerRecord, Count } from "./types.js";
export declare function aggregateBy<K extends "status" | "category" | "owner">(records: readonly TrackerRecord[], key: K): Array<Count<TrackerRecord[K]>>;
