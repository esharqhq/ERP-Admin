import { describe, expect, it } from "vitest";
import {
  coverNoteKey,
  coverPresentation,
  indexCover,
  ownerSubjectRow,
  workerSubjectRow,
  ownerContractSubjectId,
  ownerContractUserId,
  ownerHasContractOutForSignature,
  withCover,
  type SubjectCover,
  type SubjectRow,
} from "@/lib/onboarding/subject-row";
import type { AdminOwnerContractDto } from "@/lib/types/contract.types";

const DAY = 86_400_000;
/** 2026-08-07T00:00:00Z, as a day-start — the shape `useToday()` produces. */
const TODAY = Date.parse("2026-08-07T00:00:00.000Z");

function cover(from: string, to: string | null, phase: SubjectCover["phase"]): SubjectCover {
  return { from, to, phase };
}
/** ISO instant `n` days from TODAY, at an awkward hour to prove hours are ignored. */
function iso(days: number, hour = 13): string {
  return new Date(TODAY + days * DAY + hour * 3_600_000).toISOString();
}

describe("coverPresentation — day arithmetic", () => {
  it("reports 0 days until start for a period beginning today", () => {
    const c = coverPresentation(cover(iso(0), iso(30), "InForce"), TODAY);
    expect(c.daysUntilStart).toBe(0);
  });

  it("counts whole days to the end date, ignoring the hour", () => {
    expect(coverPresentation(cover(iso(-10), iso(4), "InForce"), TODAY).daysLeft).toBe(4);
    expect(coverPresentation(cover(iso(-10), iso(23), "InForce"), TODAY).daysLeft).toBe(23);
  });

  it("reports a future start in whole days", () => {
    const c = coverPresentation(cover(iso(14), iso(400), "Scheduled"), TODAY);
    expect(c.daysUntilStart).toBe(14);
  });

  it("returns a negative daysLeft once the end date has passed", () => {
    expect(coverPresentation(cover(iso(-90), iso(-3), "Expired"), TODAY).daysLeft).toBe(-3);
  });
});

describe("coverPresentation — tone", () => {
  it("keeps Terminated muted: ended early is a recorded outcome, not an alarm", () => {
    expect(coverPresentation(cover(iso(-30), iso(10), "Terminated"), TODAY).tone).toBe("muted");
  });

  it("marks a real expiry critical", () => {
    expect(coverPresentation(cover(iso(-90), iso(-1), "Expired"), TODAY).tone).toBe("critical");
    expect(coverPresentation(cover(iso(-90), iso(-1), "Lapsed"), TODAY).tone).toBe("critical");
  });

  it("warns inside 30 days and escalates inside 7", () => {
    expect(coverPresentation(cover(iso(-10), iso(20), "InForce"), TODAY).tone).toBe("warning");
    expect(coverPresentation(cover(iso(-10), iso(5), "InForce"), TODAY).tone).toBe("critical");
    expect(coverPresentation(cover(iso(-10), iso(200), "InForce"), TODAY).tone).toBe("muted");
  });

  it("keeps an unsigned draft or sent contract muted and flagged pending", () => {
    const c = coverPresentation(cover(iso(2), iso(400), "Sent"), TODAY);
    expect(c.tone).toBe("muted");
    expect(c.pending).toBe(true);
  });
});

describe("coverPresentation — annotate", () => {
  it("leaves a quiet in-force row unannotated", () => {
    expect(coverPresentation(cover(iso(-10), iso(200), "InForce"), TODAY).annotate).toBe(false);
  });

  it("annotates a row that does not cover today even though both dates look innocent", () => {
    expect(coverPresentation(cover(iso(14), iso(400), "Scheduled"), TODAY).annotate).toBe(true);
  });
});

describe("a contract with no end date", () => {
  it("is quiet and annotated as permanent, never red 'ends today'", () => {
    // The trap: Date.parse(null) is NaN, which used to fall to daysLeft 0 —
    // critical tone and "Ends today" on every signed permanent contract.
    const c = coverPresentation(cover(iso(-100), null, "InForce"), TODAY);
    expect(c).toMatchObject({ daysLeft: null, tone: "muted", annotate: false });
    expect(coverNoteKey("InForce", c)).toEqual({ key: "cover.permanent" });
  });

  it("still says when it starts, and still reads as ended once ended", () => {
    const scheduled = coverPresentation(cover(iso(5), null, "Scheduled"), TODAY);
    expect(coverNoteKey("Scheduled", scheduled)).toEqual({
      key: "cover.startsIn",
      values: { days: 5 },
    });
    const ended = coverPresentation(cover(iso(-100), null, "Terminated"), TODAY);
    expect(coverNoteKey("Terminated", ended)).toEqual({ key: "cover.endedEarly" });
  });

  it("governs over a dated row in the same phase — it runs later than any date", () => {
    const rows = [
      { ownerProfileId: "a", eligibleFrom: iso(-400), eligibleTo: iso(-10), phase: "Expired" },
      { ownerProfileId: "a", eligibleFrom: iso(-300), eligibleTo: null, phase: "Expired" },
    ] as unknown as AdminOwnerContractDto[];
    expect(indexCover(rows, ownerContractSubjectId).get("a")?.to).toBeNull();
  });
});

describe("indexCover — which contract governs", () => {
  function row(id: string, phase: SubjectCover["phase"], from: number, to: number) {
    return {
      ownerProfileId: id,
      eligibleFrom: iso(from),
      eligibleTo: iso(to),
      phase,
    } as unknown as AdminOwnerContractDto;
  }

  it("prefers the in-force row over a scheduled renewal", () => {
    const map = indexCover(
      [row("a", "Scheduled", 30, 400), row("a", "InForce", -300, 29)],
      ownerContractSubjectId,
    );
    expect(map.get("a")?.phase).toBe("InForce");
  });

  it("breaks a same-phase tie on the later end date", () => {
    const map = indexCover(
      [row("b", "Expired", -800, -400), row("b", "Expired", -300, -20)],
      ownerContractSubjectId,
    );
    expect(map.get("b")?.to).toBe(iso(-20));
  });

  it("still surfaces a subject whose only contract has ended", () => {
    const map = indexCover([row("c", "Expired", -400, -30)], ownerContractSubjectId);
    expect(map.get("c")?.phase).toBe("Expired");
  });
});

describe("coverNoteKey — the six readings, and their precedence", () => {
  function note(from: number, to: number, phase: SubjectCover["phase"]) {
    const c = cover(iso(from), iso(to), phase);
    return coverNoteKey(phase, coverPresentation(c, TODAY));
  }

  it("never reports a force-terminate as an expiry", () => {
    // Dates of a period that ran out months ago — the phase still wins.
    expect(note(-400, -30, "Terminated").key).toBe("cover.endedEarly");
  });

  it("reads both expiry phases as expired", () => {
    expect(note(-400, -30, "Expired").key).toBe("cover.expired");
    expect(note(-400, -30, "Lapsed").key).toBe("cover.expired");
  });

  it("says a draft or sent period is unsigned rather than counting its days", () => {
    expect(note(-10, 200, "Draft").key).toBe("cover.awaitingSignature");
    expect(note(-10, 200, "Sent").key).toBe("cover.awaitingSignature");
  });

  it("announces a future start before any days-left reading", () => {
    // The trap this branch exists for: signed, starts in 14 days, ends in 400.
    // Both dates look like cover and "386 days left" would be read as covered.
    expect(note(14, 400, "Scheduled")).toEqual({
      key: "cover.startsIn",
      values: { days: 14 },
    });
  });

  it("counts down an in-force period and calls its last day out", () => {
    expect(note(-10, 12, "InForce")).toEqual({
      key: "cover.daysLeft",
      values: { days: 12 },
    });
    expect(note(-10, 0, "InForce").key).toBe("cover.endsToday");
  });

  it("falls back to expired when an InForce row's end date has already passed", () => {
    // `phase` is computed per read and this shape means the read raced the
    // hourly job. The dates are the truth, so they win over the stale phase.
    expect(note(-400, -3, "InForce").key).toBe("cover.expired");
  });
});

describe("ownerContractUserId", () => {
  it("keys the same index by user id, so a detail screen skips the KYC read", () => {
    const rows = [
      { ownerProfileId: "profile-1", ownerUserId: "user-1", eligibleFrom: iso(-10), eligibleTo: iso(20), phase: "InForce" },
    ] as unknown as AdminOwnerContractDto[];

    expect(indexCover(rows, ownerContractUserId).get("user-1")?.phase).toBe("InForce");
    expect(indexCover(rows, ownerContractSubjectId).get("user-1")).toBeUndefined();
  });
});

describe("ownerHasContractOutForSignature", () => {
  const rows = [
    { ownerProfileId: "p1", ownerUserId: "user-1", eligibleFrom: iso(-10), eligibleTo: iso(20), phase: "InForce" },
    { ownerProfileId: "p1", ownerUserId: "user-1", eligibleFrom: iso(21), eligibleTo: iso(400), phase: "Sent" },
    { ownerProfileId: "p2", ownerUserId: "user-2", eligibleFrom: iso(-10), eligibleTo: iso(20), phase: "InForce" },
  ] as unknown as AdminOwnerContractDto[];

  it("sees a Sent renewal behind a contract in force", () => {
    // indexCover would answer InForce for user-1 and hide the Sent row.
    expect(indexCover(rows, ownerContractUserId).get("user-1")?.phase).toBe("InForce");
    expect(ownerHasContractOutForSignature(rows, "user-1")).toBe(true);
  });

  it("is false for an owner with no Sent row", () => {
    expect(ownerHasContractOutForSignature(rows, "user-2")).toBe(false);
    expect(ownerHasContractOutForSignature([], "user-1")).toBe(false);
  });
});

describe("withCover", () => {
  const base: SubjectRow = {
    id: "a",
    fullName: "Hans Müller",
    email: "hans@example.de",
    avatarUrl: null,
    onboardingStatus: "Active",
    cover: null,
    documentCount: 3,
    verdicts: null,
    company: null,
    reviewedAt: null,
    rejectReason: null,
    licenseExpiry: null,
    professions: null,
  };

  it("attaches a cover when one exists and null when none does", () => {
    const map = new Map([["a", cover(iso(-10), iso(20), "InForce")]]);
    const [withIt, without] = withCover([base, { ...base, id: "z" }], map);
    expect(withIt.cover?.phase).toBe("InForce");
    expect(without.cover).toBeNull();
  });
});

describe("ownerSubjectRow", () => {
  const dto = {
    ownerProfileId: "profile-1",
    ownerUserId: "user-1",
    ownerName: "Hans Müller",
    ownerEmail: "hans@example.de",
    onboardingStatus: "Review",
    onboardingRejectReason: null,
    onboardingReviewedAt: null,
    documentCount: 4,
    documentsPending: 2,
    documentsApproved: 1,
    documentsRejected: 1,
    companyName: "Fixture Handels GmbH",
    companyLegalForm: "Llc",
  } as const;

  // Three same-typed numbers next to each other: a swapped pair typechecks
  // perfectly and only shows up as the wrong colour dot in a row.
  it("maps each document count to its own verdict", () => {
    expect(ownerSubjectRow(dto).verdicts).toEqual({
      pending: 2,
      approved: 1,
      rejected: 1,
    });
  });

  it("carries the company name for the subject line", () => {
    expect(ownerSubjectRow(dto).company).toBe("Fixture Handels GmbH");
  });

  it("keeps a natural person's null company as null, not an empty string", () => {
    expect(ownerSubjectRow({ ...dto, companyName: null }).company).toBeNull();
  });

  it("keys the row on ownerProfileId, not ownerUserId", () => {
    expect(ownerSubjectRow(dto).id).toBe("profile-1");
  });

  it("still reads the total count from documentCount", () => {
    expect(ownerSubjectRow(dto).documentCount).toBe(4);
  });
});

describe("workerSubjectRow", () => {
  it("has no verdicts and no company — the worker list DTO carries neither", () => {
    const row = workerSubjectRow({
      id: "w-1",
      fullName: "Dilnoza Karimova",
      email: "d@example.com",
      onboardingStatus: "Active",
      licenseExpiry: null,
      skills: ["General Worker"],
    } as never);
    expect(row.verdicts).toBeNull();
    expect(row.company).toBeNull();
  });
});
