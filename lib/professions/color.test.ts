import { describe, expect, it } from "vitest";
import {
  PROFESSION_DEFAULT_COLOR,
  professionSwatch,
  toProfessionColor,
} from "@/lib/professions/color";

describe("toProfessionColor", () => {
  it("accepts #RRGGBB and sends it upper-cased, as the server stores it", () => {
    expect(toProfessionColor("#1a7f5a")).toBe("#1A7F5A");
    expect(toProfessionColor("#0F3D2E")).toBe("#0F3D2E");
  });

  it("trims, as the server does before checking", () => {
    expect(toProfessionColor("  #7ed957 ")).toBe("#7ED957");
  });

  /** Missing or blank is `400 color_required` on create — never sent. */
  it("refuses empty input", () => {
    expect(toProfessionColor("")).toBeNull();
    expect(toProfessionColor("   ")).toBeNull();
    expect(toProfessionColor(null)).toBeNull();
    expect(toProfessionColor(undefined)).toBeNull();
  });

  /** Anything but `#RRGGBB` is `400 invalid_color` — the short form included. */
  it("refuses every other shape", () => {
    expect(toProfessionColor("#abc")).toBeNull();
    expect(toProfessionColor("1A7F5A")).toBeNull();
    expect(toProfessionColor("#1A7F5AFF")).toBeNull();
    expect(toProfessionColor("#GGGGGG")).toBeNull();
    expect(toProfessionColor("red")).toBeNull();
    expect(toProfessionColor("rgb(0,0,0)")).toBeNull();
  });
});

describe("professionSwatch", () => {
  it("renders a valid colour as sent", () => {
    expect(professionSwatch("#1a7f5a")).toBe("#1A7F5A");
  });

  /** A value that would not survive the server's check never reaches `style`. */
  it("falls back to the default grey otherwise", () => {
    expect(professionSwatch(null)).toBe(PROFESSION_DEFAULT_COLOR);
    expect(professionSwatch("var(--primary)")).toBe(PROFESSION_DEFAULT_COLOR);
  });
});
