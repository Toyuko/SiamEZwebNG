import { describe, expect, it } from "vitest";
import { splitHighlight } from "@/lib/admin/highlight";
import {
  ADMIN_SEARCH_DEBOUNCE_MS,
  ADMIN_SEARCH_MIN_CHARS,
  normalizeAdminSearchQuery,
  shouldRunAdminSearch,
} from "@/lib/admin/search-query";

describe("admin search helpers", () => {
  it("waits for two characters and a short debounce", () => {
    expect(ADMIN_SEARCH_MIN_CHARS).toBe(2);
    expect(ADMIN_SEARCH_DEBOUNCE_MS).toBeLessThanOrEqual(250);
    expect(shouldRunAdminSearch("a")).toBe(false);
    expect(shouldRunAdminSearch("  an")).toBe(true);
  });

  it("caps the query before it reaches the database", () => {
    expect(normalizeAdminSearchQuery("  SE-2026  ")).toBe("SE-2026");
    expect(normalizeAdminSearchQuery("x".repeat(200))).toHaveLength(80);
  });

  it("highlights matches without treating punctuation as a pattern", () => {
    expect(splitHighlight("SE-2026-AB", "2026")).toEqual([
      { text: "SE-", match: false },
      { text: "2026", match: true },
      { text: "-AB", match: false },
    ]);
    expect(splitHighlight("a.b+c", ".b+")).toEqual([
      { text: "a", match: false },
      { text: ".b+", match: true },
      { text: "c", match: false },
    ]);
    expect(splitHighlight("Sandy", "zzz")).toEqual([{ text: "Sandy", match: false }]);
  });
});
