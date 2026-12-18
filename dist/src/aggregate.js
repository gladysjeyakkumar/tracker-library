export function aggregateBy(records, key) {
    const counts = new Map();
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
