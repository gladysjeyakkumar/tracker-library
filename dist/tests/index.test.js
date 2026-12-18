import { describe, it, expect } from "vitest";
import { parseRecords, validateRecord, aggregateBy, loadRecords, ParseError, ValidationError, SourceError, } from "../src/index.js";
describe("parseRecords", () => {
    it("parses normal CSV data", () => {
        const result = parseRecords("title,owner\nLaptop,Ana\n");
        expect(result).toEqual([
            { title: "Laptop", owner: "Ana" },
        ]);
    });
    it("handles commas inside quoted fields", () => {
        const result = parseRecords('title,owner\n"Laptop, Dell",Ana\n');
        expect(result[0].title).toBe("Laptop, Dell");
    });
    it("throws ParseError for mismatched columns", () => {
        expect(() => parseRecords("title,owner\nLaptop\n"))
            .toThrow(ParseError);
    });
});
describe("validateRecord", () => {
    it("validates and normalizes a record", () => {
        const result = validateRecord({
            title: " Laptop ",
            owner: "Ana",
            category: "hardware",
        });
        expect(result).toEqual({
            title: "Laptop",
            description: "",
            owner: "Ana",
            category: "hardware",
            status: "new",
        });
    });
    it("throws ValidationError for invalid data", () => {
        expect(() => validateRecord({
            title: "A",
            category: "invalid",
        })).toThrow(ValidationError);
    });
});
describe("aggregateBy", () => {
    it("counts records by status", () => {
        const records = [
            { title: "A", description: "", owner: "Ana", category: "hardware", status: "approved" },
            { title: "B", description: "", owner: "Bob", category: "software", status: "new" },
            { title: "C", description: "", owner: "Ana", category: "hardware", status: "approved" },
        ];
        expect(aggregateBy(records, "status")).toEqual([
            { key: "approved", count: 2 },
            { key: "new", count: 1 },
        ]);
    });
});
describe("loadRecords", () => {
    it("loads and validates CSV records", async () => {
        const source = async () => "title,owner,category\nLaptop,Ana,hardware\n";
        const result = await loadRecords(source);
        expect(result.records).toHaveLength(1);
        expect(result.rejected).toHaveLength(0);
    });
    it("throws SourceError when the source fails", async () => {
        const source = async () => {
            throw new Error("Connection failed");
        };
        await expect(loadRecords(source)).rejects.toThrow(SourceError);
    });
});
