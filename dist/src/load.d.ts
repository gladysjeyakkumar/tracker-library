import type { LoadResult } from "./types.js";
interface LoadOptions {
    retries?: number;
    timeoutMs?: number;
}
export declare function loadRecords(source: () => Promise<string>, options?: LoadOptions): Promise<LoadResult>;
export {};
