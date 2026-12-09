import { describe, expect, it } from "vitest";
import {
  breaksOldApps,
  buildDocTypeCreate,
  buildDocTypeUpdate,
  docTypeDraftFrom,
  docTypeErrorKey,
  docTypeName,
  requiredDocTypes,
} from "@/lib/worker-doc-types/doc-type";
import type { WorkerDocTypeDto } from "@/lib/types/worker-doc-type.types";

function type(patch: Partial<WorkerDocTypeDto> = {}): WorkerDocTypeDto {
  return {
    id: "t1",
    code: "",
    nameDe: "E-Card",
    nameEn: "E-Card (health insurance card)",
    group: "Other",
    sides: 1,
    isRequired: false,
    isLocked: false,
    canBeRequired: true,
    isActive: true,
    ...patch,
  };
}

const ID_CARD = type({
  id: "id",
  code: "ID_CARD",
  nameDe: "Personalausweis",
  nameEn: "National ID card",
  group: "Identity",
  sides: 2,
  isLocked: true,
  canBeRequired: false,
});
const OTHER = type({ id: "other", code: "OTHER", nameDe: "Sonstiges", nameEn: "Other document", canBeRequired: false });

describe("docTypeName", () => {
  it("reads the locale's name, falling back to the other", () => {
    expect(docTypeName(ID_CARD, "de")).toBe("Personalausweis");
    expect(docTypeName({ nameDe: " ", nameEn: "Work permit" }, "de")).toBe("Work permit");
  });
});

describe("buildDocTypeCreate", () => {
  it("trims the names and sends isRequired only when on", () => {
    expect(buildDocTypeCreate({ nameDe: " Arbeitserlaubnis ", nameEn: "Work permit", sides: 1, isRequired: false })).toEqual({
      kind: "ok",
      body: { nameDe: "Arbeitserlaubnis", nameEn: "Work permit", sides: 1 },
    });
    expect(
      buildDocTypeCreate({ nameDe: "A", nameEn: "B", sides: 2, isRequired: true }),
    ).toEqual({ kind: "ok", body: { nameDe: "A", nameEn: "B", sides: 2, isRequired: true } });
  });

  it("refuses a blank or over-long name", () => {
    expect(buildDocTypeCreate({ nameDe: "  ", nameEn: "x".repeat(101), sides: 1, isRequired: false })).toEqual({
      kind: "invalid",
      problems: { nameDe: "required", nameEn: "tooLong" },
    });
  });
});

describe("buildDocTypeUpdate", () => {
  it("sends only what changed, and null for nothing", () => {
    const t = type();
    expect(buildDocTypeUpdate(t, docTypeDraftFrom(t))).toEqual({ kind: "ok", body: null });
    expect(buildDocTypeUpdate(t, { ...docTypeDraftFrom(t), sides: 2, isRequired: true })).toEqual({
      kind: "ok",
      body: { sides: 2, isRequired: true },
    });
  });

  it("sends a locked type's names only, never its sides or requirement", () => {
    expect(
      buildDocTypeUpdate(ID_CARD, { nameDe: "Ausweis", nameEn: "National ID card", sides: 1, isRequired: true }),
    ).toEqual({ kind: "ok", body: { nameDe: "Ausweis" } });
  });

  it("never asks to require a type that cannot be required", () => {
    expect(buildDocTypeUpdate(OTHER, { ...docTypeDraftFrom(OTHER), isRequired: true })).toEqual({
      kind: "ok",
      body: null,
    });
  });

  it("refuses a blank name on edit (the server would refuse it as invalid_name)", () => {
    expect(buildDocTypeUpdate(type(), { ...docTypeDraftFrom(type()), nameEn: "" })).toEqual({
      kind: "invalid",
      problems: { nameEn: "required" },
    });
  });
});

describe("breaksOldApps", () => {
  it("flags Other document made two-sided or switched off, and nothing else", () => {
    expect(breaksOldApps(OTHER, { sides: 2 })).toBe(true);
    expect(breaksOldApps(OTHER, { isActive: false })).toBe(true);
    expect(breaksOldApps(OTHER, { sides: 1 })).toBe(false);
    expect(breaksOldApps(type(), { sides: 2, isActive: false })).toBe(false);
  });
});

describe("requiredDocTypes", () => {
  it("keeps active, required, non-identity types", () => {
    const required = type({ id: "r", isRequired: true });
    const off = type({ id: "off", isRequired: true, isActive: false });
    const identity = { ...ID_CARD, isRequired: true };
    expect(requiredDocTypes([ID_CARD, required, off, identity, OTHER]).map((t) => t.id)).toEqual(["r"]);
  });
});

describe("docTypeErrorKey", () => {
  it("maps the five codes and passes others on", () => {
    expect(docTypeErrorKey("document_type_locked")).toBe("locked");
    expect(docTypeErrorKey("document_type_cannot_be_required")).toBe("cannotBeRequired");
    expect(docTypeErrorKey("invalid_sides")).toBe("invalidSides");
    expect(docTypeErrorKey("something_else")).toBeNull();
    expect(docTypeErrorKey(null)).toBeNull();
  });
});
