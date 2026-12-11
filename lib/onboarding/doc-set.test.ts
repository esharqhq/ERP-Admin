import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COMPANY_TYPES,
  IDENTITY_TYPES,
  docGroupOf,
  firstToRead,
  groupDocuments,
  groupOf,
  requiredSet,
  submissionApprovalGate,
  serverTypeName,
  sidesOf,
  verdictCounts,
  viewerKind,
} from "@/lib/onboarding/doc-set";
import type { KycDocDto } from "@/lib/types/kyc.types";
import type { ReviewDoc } from "@/lib/types/review-doc.types";

function doc(over: Partial<KycDocDto> = {}): KycDocDto {
  return {
    id: "d",
    type: "Passport",
    fileName: "passport.pdf",
    fileUrl: "passport.pdf",
    status: "Pending",
    rejectReason: null,
    reviewedAt: null,
    reviewedByAdminId: null,
    createdAt: "2026-08-24T09:00:00.000Z",
    ...over,
  };
}

describe("groupOf", () => {
  it("puts all three identity documents together", () => {
    // Not a passport rule — an EU resident may hold only an ID card.
    for (const type of ["Passport", "IdCard", "ResidencePermit"]) {
      expect(groupOf(type)).toBe("identity");
    }
  });

  it("puts all three company documents together", () => {
    for (const type of ["CompanyRegistration", "BusinessLicense", "TaxCertificate"]) {
      expect(groupOf(type)).toBe("company");
    }
  });

  it("puts an unknown or absent type in Other rather than dropping it", () => {
    expect(groupOf("Other")).toBe("other");
    expect(groupOf("SomethingNew")).toBe("other");
    expect(groupOf(null)).toBe("other");
  });
});

describe("groupDocuments", () => {
  it("orders identity, then company, then other", () => {
    const groups = groupDocuments([
      doc({ id: "1", type: "TaxCertificate" }),
      doc({ id: "2", type: "Other" }),
      doc({ id: "3", type: "Passport" }),
    ]);
    expect(groups.map((g) => g.group)).toEqual(["identity", "company", "other"]);
  });

  it("drops an empty group rather than heading nothing", () => {
    // A natural person has no company section at all — the shape of the account,
    // not a gap in it.
    const groups = groupDocuments([doc({ type: "Passport" })]);
    expect(groups).toHaveLength(1);
    expect(groups[0].docs).toHaveLength(1);
  });

  it("keeps every document", () => {
    const docs = [
      doc({ id: "1", type: "Passport" }),
      doc({ id: "2", type: "CompanyRegistration" }),
      doc({ id: "3", type: null }),
    ];
    expect(groupDocuments(docs).flatMap((g) => g.docs)).toHaveLength(3);
  });
});

describe("requiredSet", () => {
  it("wants an identity document, and any of the three will do", () => {
    for (const type of ["Passport", "IdCard", "ResidencePermit"]) {
      expect(requiredSet([doc({ type })], false).complete).toBe(true);
    }
  });

  it("is incomplete with no identity document at all", () => {
    expect(requiredSet([doc({ type: "TaxCertificate" })], false)).toEqual({
      complete: false,
      missing: ["identity"],
      missingTypes: [],
    });
  });

  it("asks a company for its registration specifically", () => {
    // The backend's own rule: the register is wanted as a *file*, the licence as
    // a *typed number*, so only one of them is a document.
    const withLicence = [doc({ type: "Passport" }), doc({ type: "BusinessLicense" })];
    expect(requiredSet(withLicence, true)).toEqual({
      complete: false,
      missing: ["companyRegistration"],
      missingTypes: [],
    });
    expect(
      requiredSet([...withLicence, doc({ type: "CompanyRegistration" })], true).complete,
    ).toBe(true);
  });

  it("asks a natural person for nothing but identity", () => {
    expect(requiredSet([doc({ type: "Passport" })], false).complete).toBe(true);
  });

  it("reports both gaps at once on an empty bundle", () => {
    expect(requiredSet([], true).missing).toEqual(["identity", "companyRegistration"]);
  });
});

describe("verdictCounts", () => {
  it("counts each verdict and the total", () => {
    expect(
      verdictCounts([
        doc({ status: "Approved" }),
        doc({ status: "Pending" }),
        doc({ status: "Pending" }),
        doc({ status: "Rejected" }),
      ]),
    ).toEqual({ approved: 1, pending: 2, rejected: 1, total: 4 });
  });

  it("counts an unknown status as pending, never as approved", () => {
    expect(verdictCounts([doc({ status: null })]).pending).toBe(1);
  });
});

describe("firstToRead", () => {
  it("opens on a rejected file — somebody has to see why", () => {
    const rejected = doc({ id: "bad", status: "Rejected" });
    expect(firstToRead([doc({ id: "ok", status: "Approved" }), rejected])?.id).toBe("bad");
  });

  it("otherwise opens on the oldest undecided file", () => {
    const chosen = firstToRead([
      doc({ id: "new", status: "Pending", createdAt: "2026-08-25T00:00:00Z" }),
      doc({ id: "old", status: "Pending", createdAt: "2026-08-20T00:00:00Z" }),
      doc({ id: "done", status: "Approved", createdAt: "2026-08-01T00:00:00Z" }),
    ]);
    expect(chosen?.id).toBe("old");
  });

  it("falls back to the first file when everything is decided", () => {
    // An all-approved bundle still opens on something rather than an empty pane.
    expect(
      firstToRead([
        doc({ id: "a", status: "Approved" }),
        doc({ id: "b", status: "Approved" }),
      ])?.id,
    ).toBe("a");
  });

  it("is null only when there is nothing to read", () => {
    expect(firstToRead([])).toBeNull();
  });
});

describe("viewerKind", () => {
  it("recognises a pdf and the common image types", () => {
    expect(viewerKind("scan.pdf", null)).toBe("pdf");
    for (const ext of ["png", "jpg", "jpeg", "webp", "gif", "avif"]) {
      expect(viewerKind(`scan.${ext}`, null)).toBe("image");
    }
  });

  it("ignores case and falls back to the storage key when there is no name", () => {
    expect(viewerKind("SCAN.PDF", null)).toBe("pdf");
    expect(viewerKind(null, "kyc/2026/abc.JPEG")).toBe("image");
  });

  it("calls anything else unsupported rather than guessing", () => {
    // An unsupported type still gets Open original and the full verdict row —
    // the decision is never blocked by the preview.
    expect(viewerKind("scan.docx", null)).toBe("unsupported");
    expect(viewerKind("noextension", null)).toBe("unsupported");
    expect(viewerKind(null, null)).toBe("unsupported");
  });

  it("frames a pdf only when the stored file is a pdf too", () => {
    // The file route picks the Content-Type from the storage key's extension,
    // not from the display name. A key ending in .html is served as a page, so
    // framing it would run an uploader's script inside the panel's layout.
    expect(viewerKind("scan.pdf", "kyc/2026/abc-scan.pdf")).toBe("pdf");
    expect(viewerKind("scan.pdf", "kyc/2026/abc-scan.html")).toBe("unsupported");
    expect(viewerKind("scan.pdf", "kyc/2026/abc-scan")).toBe("unsupported");
  });

  it("reads the stored extension past a signed url's query and fragment", () => {
    expect(
      viewerKind("contract.pdf", "https://api.uyer.app/files/contracts/c1/contract.pdf?exp=1&sig=ab"),
    ).toBe("pdf");
    expect(viewerKind(null, "contracts/c1/contract.PDF#page=2")).toBe("pdf");
    expect(viewerKind(null, "https://api.uyer.app/files/x.html?f=.pdf")).toBe("unsupported");
  });
});

describe("the representative's authorization letter (2026-09-01)", () => {
  it("is grouped with the company documents", () => {
    expect(groupOf("RepresentativeAuthorization")).toBe("company");
  });

  it("satisfies no requirement — a bundle of only the letter is still incomplete", () => {
    expect(requiredSet([doc({ type: "RepresentativeAuthorization" })], true).complete).toBe(false);
  });
});

describe("every owner document type has a review-workspace label", () => {
  // The docs workspace renders `docsWorkspace.detail.type.<Type>` with no `.has()`
  // guard, so a missing key shows the raw message path to the admin. The list is
  // the live `OwnerKYCDocType` enum (asserted by `scripts/verify-v2.mjs`).
  const OWNER_DOC_TYPES = [...IDENTITY_TYPES, ...COMPANY_TYPES, "Other"];
  const load = (locale: string) =>
    JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8"));

  it.each(["en", "de"])("%s has a detail.type label for each", (locale) => {
    const labels = load(locale).docsWorkspace.detail.type as Record<string, string>;
    expect(OWNER_DOC_TYPES.filter((t) => !labels[t])).toEqual([]);
  });
});

/**
 * Worker documents since 2026-12-08 (onboarding-and-active-gate.md §5.3): `type` keeps
 * the old three-value name, so a residence permit arrives as `Other`. The group and the
 * name come from `docTypeGroup` and `docTypeNameDe`/`En`, and an ID card has a back.
 */
function workerDoc(over: Partial<ReviewDoc> = {}): ReviewDoc {
  return {
    id: "w",
    type: "Other",
    fileName: "front.jpg",
    fileUrl: "https://api.uyer.app/files/worker-docs/2026/12/08/a-front.jpg",
    status: "Pending",
    rejectReason: null,
    createdAt: "2026-12-08T09:00:00.000Z",
    group: "Identity",
    typeName: { de: "Aufenthaltstitel", en: "Residence permit" },
    backFileName: "back.jpg",
    backFileUrl: "https://api.uyer.app/files/worker-docs/2026/12/08/a-back.jpg",
    ...over,
  };
}

describe("worker document group (docTypeGroup over type)", () => {
  it("files a residence permit sent as type Other under identity", () => {
    expect(docGroupOf(workerDoc())).toBe("identity");
    expect(groupDocuments([workerDoc()]).map((g) => g.group)).toEqual(["identity"]);
  });

  it("files an Other-group document under other even when type says IdCard", () => {
    // The server's group is the answer; `type` is only the old name.
    expect(docGroupOf(workerDoc({ type: "IdCard", group: "Other" }))).toBe("other");
  });

  it("counts a residence permit as the identity document of the required set", () => {
    expect(requiredSet([workerDoc()], false)).toEqual({ complete: true, missing: [], missingTypes: [] });
  });

  it("wants one document of every admin-required type, matched by docTypeId", () => {
    const eCard = workerDoc({ group: "Other", docTypeId: "e-card" });
    expect(requiredSet([workerDoc()], false, ["e-card", "permit"])).toEqual({
      complete: false,
      missing: [],
      missingTypes: ["e-card", "permit"],
    });
    expect(requiredSet([workerDoc(), eCard], false, ["e-card"]).complete).toBe(true);
  });

  it("does not count an E-Card, whose type is also Other", () => {
    const eCard = workerDoc({ group: "Other", typeName: { de: "E-Card", en: "E-Card" } });
    expect(requiredSet([eCard], false).missing).toEqual(["identity"]);
  });

  it("falls back to type when the group is missing or a value it does not know", () => {
    expect(docGroupOf(workerDoc({ group: null, type: "Passport" }))).toBe("identity");
    expect(docGroupOf(workerDoc({ group: "Medical", type: "Other" }))).toBe("other");
    expect(docGroupOf(workerDoc({ group: "Medical", type: "IdCard" }))).toBe("identity");
  });

  it("leaves an owner document, which has no group, exactly as before", () => {
    expect(docGroupOf(doc({ type: "CompanyRegistration" }))).toBe("company");
    expect(docGroupOf(doc({ type: "ResidencePermit" }))).toBe("identity");
  });
});

describe("serverTypeName", () => {
  const names = { de: "Aufenthaltstitel", en: "Residence permit" };

  it("reads the name in the panel's language", () => {
    expect(serverTypeName(names, "de")).toBe("Aufenthaltstitel");
    expect(serverTypeName(names, "en")).toBe("Residence permit");
  });

  it("reads English for any other language", () => {
    expect(serverTypeName(names, "fr")).toBe("Residence permit");
  });

  it("takes the other language before giving up", () => {
    expect(serverTypeName({ de: "Meldezettel", en: null }, "en")).toBe("Meldezettel");
    expect(serverTypeName({ de: "  ", en: "E-Card" }, "de")).toBe("E-Card");
  });

  it("is null without a name, so the caller falls back to its own label", () => {
    expect(serverTypeName(null, "en")).toBeNull();
    expect(serverTypeName(undefined, "de")).toBeNull();
    expect(serverTypeName({ de: null, en: "" }, "en")).toBeNull();
  });
});

describe("sidesOf", () => {
  it("gives a two-sided document a front and a back", () => {
    expect(sidesOf(workerDoc())).toEqual([
      { side: "front", fileName: "front.jpg", fileUrl: workerDoc().fileUrl },
      { side: "back", fileName: "back.jpg", fileUrl: workerDoc().backFileUrl },
    ]);
  });

  it("gives a one-sided document, or one uploaded before 2026-12-08, its front only", () => {
    expect(sidesOf(workerDoc({ backFileUrl: null, backFileName: null }))).toHaveLength(1);
    expect(sidesOf(doc())).toEqual([
      { side: "front", fileName: "passport.pdf", fileUrl: "passport.pdf" },
    ]);
  });

  it("treats a blank back link as no back", () => {
    expect(sidesOf(workerDoc({ backFileUrl: "  " }))).toHaveLength(1);
  });
});

describe("submissionApprovalGate", () => {
  const id = (status: string) => doc({ type: "Passport", status });
  const reg = (status: string) => doc({ type: "CompanyRegistration", status });

  it("is ready when every file is decided and the required set is approved", () => {
    expect(submissionApprovalGate([id("Approved")], false)).toEqual({ kind: "ready" });
  });

  it("blocks while any file is still pending", () => {
    expect(submissionApprovalGate([id("Approved"), doc({ type: "TaxCertificate", status: "Pending" })], false)).toEqual({
      kind: "blocked",
      pending: 1,
      missing: [],
      missingTypes: [],
    });
  });

  it("does not count a rejected identity document as the identity", () => {
    expect(submissionApprovalGate([id("Rejected")], false)).toMatchObject({ kind: "blocked", pending: 0, missing: ["identity"] });
  });

  it("lets a rejected extra file pass", () => {
    expect(submissionApprovalGate([id("Approved"), doc({ type: "TaxCertificate", status: "Rejected" })], false)).toEqual({
      kind: "ready",
    });
  });

  it("wants a company's registration approved", () => {
    expect(submissionApprovalGate([id("Approved"), reg("Rejected")], true)).toMatchObject({
      kind: "blocked",
      missing: ["companyRegistration"],
    });
    expect(submissionApprovalGate([id("Approved"), reg("Approved")], true)).toEqual({ kind: "ready" });
  });

  it("wants each admin-required type approved", () => {
    const eCard = (status: string) => workerDoc({ group: "Other", docTypeId: "e-card", status });
    expect(submissionApprovalGate([id("Approved"), eCard("Rejected")], false, ["e-card"])).toMatchObject({
      kind: "blocked",
      missingTypes: ["e-card"],
    });
    expect(submissionApprovalGate([id("Approved"), eCard("Approved")], false, ["e-card"])).toEqual({ kind: "ready" });
  });
});
