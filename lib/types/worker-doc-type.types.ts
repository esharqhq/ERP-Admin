import type { WorkerDocGroup } from "@/lib/types/worker.types";

/**
 * A worker document type (`GET /api/worker-doc-types`, CHANGELOG 2026-12-08;
 * `onboarding-and-active-gate.md` §7.1, §7.3). The list is open to any signed-in
 * caller; SUPER_ADMIN creates (`worker_doc_type:create`) and edits
 * (`worker_doc_type:update`). No route deletes a type — it is switched off.
 *
 * The identity group (national ID card, passport, residence permit) comes first,
 * then the others, "Other document" last — the server's order.
 */
export interface WorkerDocTypeDto {
  id: string;
  /** Fixed on a seeded type (`OTHER` is "Other document"); `""` on one an admin added. */
  code: string;
  nameDe: string | null;
  nameEn: string | null;
  group: WorkerDocGroup;
  /** How many files an upload takes: 1, or 2 (front and back). */
  sides: number;
  /**
   * Required on its own at submit. ⚠ Each identity type answers `false`: **one
   * document of the identity group** is required, any of its types.
   */
  isRequired: boolean;
  /** The identity group: a rename only — `sides`, `isRequired`, `isActive` are refused. */
  isLocked: boolean;
  /** `false` on a locked type and on "Other document", whatever it is called. */
  canBeRequired: boolean;
  isActive: boolean;
}

/** A new type is always in the `Other` group, unlocked, with no code. */
export interface CreateWorkerDocTypeRequest {
  nameDe: string;
  nameEn: string;
  sides: 1 | 2;
  isRequired?: boolean;
}

/** Each field left out is unchanged; nothing can be cleared. */
export interface UpdateWorkerDocTypeRequest {
  nameDe?: string;
  nameEn?: string;
  sides?: 1 | 2;
  isRequired?: boolean;
  isActive?: boolean;
}

/** The fixed code of "Other document" — the type an old app's `documentType: "Other"` names. */
export const OTHER_DOC_TYPE_CODE = "OTHER";
