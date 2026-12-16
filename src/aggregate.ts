import type { TrackerRecord, Count } from "./types.js";

export function aggregateBy<
  K extends "status" | "category" | "owner"
>(
  records: readonly TrackerRecord[],
  key: K
): Array<Count<TrackerRecord[K]>> {

  const counts = new Map<TrackerRecord[K], number>();

  for (const record of records) {
    const value = record[key];

    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return Array.from(counts, ([key, count]) => ({
    key,
    count
  })).sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count;
    }

    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
}