import type { CompanyType, OwnerCompanyDto } from "@/lib/types/identity.types";

/**
 * What to show for an owner company's legal form.
 *
 * Since 2026-11-29 the backend names the form itself: `typeDisplayName` ("GmbH", "e.U.",
 * "stille Gesellschaft"), and the guide says to show that and never the member name
 * (`f-03-1-structured-document-data.md` §4.2). So a form added later renders with no
 * change here.
 *
 * Returns `{ text }` with the backend's name, or, when it is missing or blank, a
 * `labelKey` under the `onboarding.companyType` i18n namespace for the member, which
 * is `"unknown"` for a member this build has no words for. It never returns the raw
 * member name.
 */
export function companyLegalForm(
  company: Pick<OwnerCompanyDto, "type" | "typeDisplayName">,
): { text: string } | { labelKey: string } {
  const named = company.typeDisplayName?.trim();
  if (named) return { text: named };
  return { labelKey: companyTypeLabelKey(company.type) };
}

/** The fallback words for a member, keyed under `onboarding.companyType`. */
function companyTypeLabelKey(type: CompanyType | null | undefined): string {
  switch (type) {
    case "Llc":
      return "llc";
    case "Gmbh":
      return "gmbh";
    case "IndividualEntrepreneur":
      return "individualEntrepreneur";
    case "SoleTrader":
      return "soleTrader";
    case "Other":
      return "other";
    default:
      return "unknown";
  }
}

/**
 * The registered address as one line, the way the contract prints it:
 * `"Musterstraße 1, 1010 Wien"`.
 *
 * Since 2026-11-29 `registrationAddress` is the street and number only, and the postal
 * code and city are their own fields (`f-03-1-structured-document-data.md` §10). Reading
 * the street alone drops the city the admin checks against the register document.
 *
 * A missing part is left out with its separator, so a partial row still reads cleanly.
 * Returns `null` when there is nothing to show.
 */
export function companyAddressLine(
  company: Pick<OwnerCompanyDto, "registrationAddress" | "postalCode" | "city">,
): string | null {
  const street = company.registrationAddress?.trim() ?? "";
  const place = [company.postalCode?.trim(), company.city?.trim()]
    .filter(Boolean)
    .join(" ");
  const line = [street, place].filter(Boolean).join(", ");
  return line || null;
}
