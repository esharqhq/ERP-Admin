import { describe, expect, it } from "vitest";
import { describeCover, type CoverCopy } from "@/lib/detail/cover-cell";

const TODAY = Date.parse("2026-12-08T00:00:00.000Z");

const COPY: CoverCopy = {
  unavailable: () => "unavailable",
  failed: () => "failed",
  none: () => "none",
  note: (n) => (n.values ? `${n.key}:${n.values.days}` : n.key),
  formatDate: (iso) => (iso ? iso.slice(0, 10) : "—"),
  noEnd: () => "no end date",
};

const query = (to: string | null) => ({
  cover: { from: "2026-01-01T00:00:00Z", to, phase: "InForce" as const },
  canRead: true,
  isPending: false,
  error: null,
});

describe("describeCover", () => {
  it("prints a dated period with its countdown and elapsed share", () => {
    const cell = describeCover(query("2026-12-20T23:59:59Z"), TODAY, COPY);
    expect(cell.value).toBe("2026-01-01 – 2026-12-20");
    expect(cell.trailing).toBe("cover.daysLeft:12");
    expect(cell.tone).toBe("warning");
    expect(cell.progress).toBeGreaterThan(0.9);
  });

  it("prints a permanent contract as having no end, quietly and with no bar", () => {
    const cell = describeCover(query(null), TODAY, COPY);
    expect(cell).toEqual({
      value: "2026-01-01 – no end date",
      trailing: "cover.permanent",
      tone: "neutral",
      progress: null,
    });
  });
});
