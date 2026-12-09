import type { KycDocDto } from "@/lib/types/kyc.types";
import type { WorkerDocumentDto } from "@/lib/types/worker.types";

/** The shape both sides share — owner KYC docs and worker docs now carry the same review fields. */
export interface ReviewDoc {
  id: string;
  type: string | null;
  fileName: string | null;
  /**
   * The front side. Always resolve with `resolveFileUrl` before it reaches an
   * `href`: the server answers an absolute link today (owner KYC since 2026-09-04,
   * the worker page since 2026-12-08), which that helper passes through untouched,
   * and a bare storage key — what older rows held — still resolves correctly.
   */
  fileUrl: string | null;
  /** TitleCase on the wire: "Pending" | "Approved" | "Rejected". */
  status: string | null;
  rejectReason: string | null;
  createdAt: string;
  /**
   * The server's group for the document (worker side, 2026-12-08). Absent on the
   * owner side, whose `type` is still the full enum — see `docGroupOf`.
   */
  group?: string | null;
  /** The server's own name for the type, when it sends one (worker side). See `serverTypeName`. */
  typeName?: TypeNames | null;
  /** The server's type id (worker side, 2026-12-08) — what the required set matches on. */
  docTypeId?: string | null;
  /** The back side of a two-sided document; absent or `null` otherwise. See `sidesOf`. */
  backFileName?: string | null;
  backFileUrl?: string | null;
}

/** A document type's name in the two languages the server keeps. */
export interface TypeNames {
  de: string | null;
  en: string | null;
}

/** The server's names off a worker document, or `null` when it sent neither. */
export function workerTypeNames(doc: WorkerDocumentDto): TypeNames | null {
  const de = doc.docTypeNameDe ?? null;
  const en = doc.docTypeNameEn ?? null;
  return de || en ? { de, en } : null;
}

export function kycDocToReviewDoc(doc: KycDocDto): ReviewDoc {
  return {
    id: doc.id,
    type: doc.type,
    fileName: doc.fileName,
    fileUrl: doc.fileUrl,
    status: doc.status,
    rejectReason: doc.rejectReason,
    createdAt: doc.createdAt,
  };
}

export function workerDocumentToReviewDoc(doc: WorkerDocumentDto): ReviewDoc {
  return {
    id: doc.id,
    type: doc.type,
    fileName: doc.fileName,
    fileUrl: doc.fileUrl,
    status: doc.status,
    rejectReason: doc.rejectReason,
    createdAt: doc.createdAt,
    group: doc.docTypeGroup ?? null,
    docTypeId: doc.docTypeId ?? null,
    typeName: workerTypeNames(doc),
    backFileName: doc.backFileName ?? null,
    backFileUrl: doc.backFileUrl ?? null,
  };
}
