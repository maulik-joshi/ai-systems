import { describe, it, expect } from "vitest";
import { formatDate, formatUsd, isLate } from "./format";

describe("formatting", () => {
  it("formats integer cents as dollars and cents", () => {
    expect(formatUsd(230000000)).toBe("$2,300,000");
    expect(formatUsd(5123)).toBe("$51.23");
  });
  it("formats an ISO date without shifting its calendar day", () => {
    expect(formatDate("2026-02-03")).toMatch(/Feb 3/);
    expect(formatDate(null)).toBe("No date");
  });
  it("marks only open deals before the current date as late", () => {
    const today = new Date("2026-02-03T12:00:00Z");
    expect(isLate("New", "2026-02-02", today)).toBe(true);
    expect(isLate("New", "2026-02-03", today)).toBe(false);
    expect(isLate("Won", "2026-02-02", today)).toBe(false);
    expect(isLate("Lost", "2026-02-02", today)).toBe(false);
  });
});
