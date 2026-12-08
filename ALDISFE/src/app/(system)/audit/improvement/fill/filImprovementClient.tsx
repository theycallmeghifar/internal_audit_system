"use client";

import UiStandards from "@/components/common/UiStandards";
import { statusBadgeClass } from "@/lib/ui/presentation";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Swal from "@/lib/ui/alerts";
import {
  getAuditAttachmentApi,
  getAuditAttachmentUrl,
  getAuditByIdApi,
  submitAuditImprovementApi,
  type AuditAttachment,
  type AuditChecksheetItem,
  type AuditDetail,
  type AuditImprovementFindingData,
} from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type FindingCategory = "OFI" | "NC_MINOR" | "NC_MAJOR";
type Finding = AuditChecksheetItem & { category: FindingCategory };
type DraftAttachment = { file: File; sourceId: number | null };

type ImprovementPreview =
  | { source: "local"; file: File }
  | { source: "server"; file: AuditAttachment };
type PreviewMetadata = Pick<AuditAttachment, "name" | "mimeType" | "size">;
type AttachmentPreviewType = "pdf" | "image";
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const FILE_MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

type ImprovementText = {
  completionDate: string;
  causeAnalysis: string;
  correctiveAction: string;
};
type ImprovementDraft = ImprovementText & { attachments: DraftAttachment[] };
type Drafts = Record<string, ImprovementDraft>;
type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";
type RecoverySnapshot = {
  version: 2;
  userId: number;
  auditId: number;
  writerId: string;
  revision: number;
  savedAt: string;
  entries: Record<
    string,
    { source: string; base: ImprovementText; draft: ImprovementDraft }
  >;
};
type RecoveryCandidate = {
  snapshot: RecoverySnapshot;
  drafts: Drafts;
  changedIds: number[];
  conflictIds: number[];
  ignoredCount: number;
};
const DRAFT_DATABASE = "aldis-improvement-drafts";
const DRAFT_STORE = "drafts";
const AUTOSAVE_DELAY = 1200;
const MAX_FILES = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,.gif,application/pdf,image/jpeg,image/png,image/webp,image/gif";
const TEXT_FIELDS = [
  "completionDate",
  "causeAnalysis",
  "correctiveAction",
] as const;
const CATEGORY_CONFIG: Record<
  FindingCategory,
  { label: string; badge: string }
> = {
  OFI: { label: "OFI", badge: statusBadgeClass("OFI") },
  NC_MINOR: { label: "NC Minor", badge: statusBadgeClass("NC_MINOR") },
  NC_MAJOR: { label: "NC Major", badge: statusBadgeClass("NC_MAJOR") },
};
const FILE_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  jpg: ["image/jpeg", "image/pjpeg"],
  jpeg: ["image/jpeg", "image/pjpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  gif: ["image/gif"],
};

function isId(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 2147483647
  );
}

function parseAuditId(values: string[]): number {
  if (
    values.length !== 1 ||
    !/^[1-9]\d*$/.test(values[0]) ||
    !isId(Number(values[0]))
  )
    throw new Error(
      "The audit ID is invalid. Open improvements from the audit list.",
    );
  return Number(values[0]);
}

function normalizedStatus(status: string): string {
  return status.replace(/[\s_-]/g, "").toLowerCase();
}
function isRequired(item: AuditChecksheetItem): boolean {
  return normalizedStatus(item.status) === "improvementrequired";
}
function isFindingCategory(
  category: string | null,
): category is FindingCategory {
  return (
    category === "OFI" || category === "NC_MINOR" || category === "NC_MAJOR"
  );
}

function getRequiredFindings(audit: AuditDetail): Finding[] {
  return audit.checksheetItems.filter(isRequired).map((item) => {
    if (!isFindingCategory(item.category))
      throw new Error(
        `Category for Check ${item.checkNumber} is not valid for improvement.`,
      );
    return { ...item, category: item.category };
  });
}

function getImprovementRestriction(audit: AuditDetail): string | null {
  if (normalizedStatus(audit.status) !== "open")
    return "Improvements can only be submitted while the audit is Open.";
  if (!audit.permissions.canFillImprovement)
    return "You do not have permission to fill improvements for this audit.";
  return getRequiredFindings(audit).length
    ? null
    : "No findings are waiting for improvement.";
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1)
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function hasAllowedFileType(file: File): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const types = FILE_TYPES[extension];
  const mimeType = file.type.toLowerCase().split(";")[0].trim();
  return Boolean(types) && (!mimeType || types.includes(mimeType));
}

function isAllowedFile(file: File): boolean {
  return (
    file.size > 0 && file.size <= MAX_FILE_SIZE && hasAllowedFileType(file)
  );
}
function attachmentKey(item: DraftAttachment): string {
  return item.sourceId !== null
    ? `server:${item.sourceId}`
    : `${item.file.name}:${item.file.size}:${item.file.lastModified}:${item.file.type}`;
}

function getInitialText(finding: AuditChecksheetItem): ImprovementText {
  return {
    completionDate: finding.improvement?.completionDate ?? "",
    causeAnalysis: finding.improvement?.causeAnalysis ?? "",
    correctiveAction: finding.improvement?.correctiveAction ?? "",
  };
}

function createDrafts(findings: Finding[]): Drafts {
  return Object.fromEntries(
    findings.map((finding) => [
      String(finding.id),
      { ...getInitialText(finding), attachments: [] },
    ]),
  );
}

function findingSignature(finding: AuditChecksheetItem): string {
  const improvement = finding.improvement;
  return JSON.stringify([
    finding.id,
    finding.standardReference,
    finding.question,
    finding.category,
    finding.picId,
    finding.dueDate,
    finding.objectiveEvidenceAndFinding,
    finding.areaDepartmentProcess,
    finding.referenceDocument,
    normalizedStatus(finding.status),
    improvement
      ? [
          improvement.id,
          improvement.completionDate,
          improvement.causeAnalysis,
          improvement.correctiveAction,
          improvement.reviewDecision,
          [...improvement.attachments]
            .sort((a, b) => a.id - b.id)
            .map((file) => [file.id, file.name, file.mimeType, file.size]),
        ]
      : null,
  ]);
}

function validateSubmissionContext(
  initial: AuditDetail,
  latest: AuditDetail,
): void {
  if (initial.id !== latest.id)
    throw new Error("The loaded audit does not match the requested audit.");
  const restriction = getImprovementRestriction(latest);
  if (restriction) throw new Error(restriction);
  const previous = getRequiredFindings(initial);
  const current = getRequiredFindings(latest);
  const currentById = new Map(current.map((finding) => [finding.id, finding]));
  if (
    current.length !== previous.length ||
    previous.some((finding) => {
      const match = currentById.get(finding.id);
      return !match || findingSignature(match) !== findingSignature(finding);
    })
  )
    throw new Error(
      "Finding data has changed on the server. Your draft is preserved. Reopen this page and review the latest data before submitting.",
    );
}

function getDraftIssues(draft: ImprovementDraft, finding: Finding): string[] {
  const issues: string[] = [];
  if (!isValidDate(draft.completionDate)) issues.push("Completion Date");
  if (!draft.causeAnalysis.trim())
    issues.push(
      finding.category === "OFI" ? "Improvement Rationale" : "Cause Analysis",
    );
  if (!draft.correctiveAction.trim())
    issues.push(
      finding.category === "OFI" ? "Improvement Action" : "Corrective Action",
    );
  if (
    draft.attachments.length < 1 ||
    draft.attachments.length > MAX_FILES ||
    draft.attachments.some((item) => !isAllowedFile(item.file))
  )
    issues.push("1–3 valid PDF/image files, up to 5 MB each");
  if (!isId(finding.picId) || !finding.dueDate || !isValidDate(finding.dueDate))
    issues.push("PIC and due date assigned in the audit");
  return issues;
}

function buildImprovementFormData(
  audit: AuditDetail,
  drafts: Drafts,
): FormData {
  const restriction = getImprovementRestriction(audit);
  if (restriction) throw new Error(restriction);
  const required = getRequiredFindings(audit);
  if (new Set(required.map((finding) => finding.id)).size !== required.length)
    throw new Error("The audit response contains duplicate finding IDs.");
  const formData = new FormData();
  const findings: AuditImprovementFindingData[] = required.map(
    (finding, index) => {
      const draft = drafts[String(finding.id)];
      if (!draft)
        throw new Error(
          `Draft for Check ${finding.checkNumber} is unavailable.`,
        );
      const issues = getDraftIssues(draft, finding);
      if (issues.length)
        throw new Error(
          `Complete Check ${finding.checkNumber}: ${issues.join(", ")}.`,
        );
      const attachmentField = `attachments[${index}]`;
      for (const attachment of draft.attachments)
        formData.append(attachmentField, attachment.file, attachment.file.name);
      return {
        findingId: finding.id,
        completionDate: draft.completionDate,
        causeAnalysis: draft.causeAnalysis.trim(),
        correctiveAction: draft.correctiveAction.trim(),
        attachmentField,
        attachmentCount: draft.attachments.length,
      };
    },
  );
  formData.append("auditId", String(audit.id));
  formData.append("findings", JSON.stringify(findings));
  return formData;
}

function addDraftAttachments(
  current: DraftAttachment[],
  selected: DraftAttachment[],
): { attachments: DraftAttachment[]; notice: string | null } {
  const invalid = selected.find((item) => !isAllowedFile(item.file));
  if (invalid)
    throw new Error(
      `"${invalid.file.name}" could not be added. Use a non-empty PDF, JPG/JPEG, PNG, WEBP, or GIF file up to 5 MB.`,
    );
  const keys = new Set(current.map(attachmentKey));
  const unique = selected.filter((item) => {
    const key = attachmentKey(item);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
  if (current.length + unique.length > MAX_FILES)
    throw new Error(
      "A maximum of 3 files is allowed per finding. Remove a file before adding another.",
    );
  return {
    attachments: [...current, ...unique],
    notice:
      unique.length !== selected.length
        ? "Duplicate files were not added."
        : null,
  };
}

function draftKey(userId: number, auditId: number): string {
  return `improvement:v2:${userId}:${auditId}`;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function isImprovementText(value: unknown): value is ImprovementText {
  return (
    isRecord(value) &&
    TEXT_FIELDS.every((field) => typeof value[field] === "string")
  );
}

function isImprovementDraft(value: unknown): value is ImprovementDraft {
  if (!isRecord(value)) return false;

  const attachments = value.attachments;

  return (
    isImprovementText(value) &&
    Array.isArray(attachments) &&
    attachments.every(
      (item: unknown) =>
        isRecord(item) &&
        item.file instanceof File &&
        (item.sourceId === null || isId(item.sourceId)),
    )
  );
}

function isRecoverySnapshot(
  value: unknown,
  userId: number,
  auditId: number,
): value is RecoverySnapshot {
  if (
    !isRecord(value) ||
    value.version !== 2 ||
    value.userId !== userId ||
    value.auditId !== auditId ||
    typeof value.writerId !== "string" ||
    !value.writerId
  )
    return false;
  if (
    typeof value.revision !== "number" ||
    !Number.isInteger(value.revision) ||
    value.revision < 0 ||
    typeof value.savedAt !== "string" ||
    Number.isNaN(Date.parse(value.savedAt))
  )
    return false;
  if (!isRecord(value.entries)) return false;
  return Object.entries(value.entries).every(
    ([id, entry]) =>
      /^[1-9]\d*$/.test(id) &&
      isId(Number(id)) &&
      isRecord(entry) &&
      typeof entry.source === "string" &&
      isImprovementText(entry.base) &&
      isImprovementDraft(entry.draft),
  );
}

function planRecovery(
  value: unknown,
  userId: number,
  audit: AuditDetail,
): { candidate: RecoveryCandidate | null; notice: string | null } {
  if (value === undefined) return { candidate: null, notice: null };
  if (!isRecoverySnapshot(value, userId, audit.id))
    return {
      candidate: null,
      notice:
        "The local draft does not match this user or audit and was not restored.",
    };
  const findings = getRequiredFindings(audit);
  const drafts = createDrafts(findings);
  const changedIds: number[] = [];
  const conflictIds: number[] = [];
  for (const finding of findings) {
    const entry = value.entries[String(finding.id)];
    if (!entry) continue;
    let changed = entry.draft.attachments.length > 0;
    const restored = {
      ...drafts[String(finding.id)],
      attachments: entry.draft.attachments,
    };
    for (const field of TEXT_FIELDS) {
      if (entry.draft[field] === entry.base[field]) continue;
      changed = true;
      restored[field] = entry.draft[field];
    }
    if (!changed) continue;
    drafts[String(finding.id)] = restored;
    changedIds.push(finding.id);
    if (entry.source !== findingSignature(finding))
      conflictIds.push(finding.id);
  }
  const activeIds = new Set(findings.map((finding) => String(finding.id)));
  const ignoredCount = Object.keys(value.entries).filter(
    (id) => !activeIds.has(id),
  ).length;
  return {
    candidate: changedIds.length
      ? { snapshot: value, drafts, changedIds, conflictIds, ignoredCount }
      : null,
    notice: ignoredCount
      ? `${ignoredCount} findings from the previous draft no longer require improvement and will not be included in this submission.`
      : null,
  };
}

function draftTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DRAFT_DATABASE, 1);
    let blocked = false;
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(DRAFT_STORE))
        open.result.createObjectStore(DRAFT_STORE);
    };
    open.onerror = () =>
      reject(open.error ?? new Error("Unable to open draft storage."));
    open.onblocked = () => {
      blocked = true;
      reject(new Error("Draft storage is blocked by another tab."));
    };
    open.onsuccess = () => {
      const database = open.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      try {
        const transaction = database.transaction(DRAFT_STORE, mode);
        const request = action(transaction.objectStore(DRAFT_STORE));
        transaction.oncomplete = () => {
          database.close();
          resolve(request.result);
        };
        transaction.onabort = () => {
          database.close();
          reject(
            transaction.error ??
              request.error ??
              new Error("Draft saving was cancelled."),
          );
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ??
              request.error ??
              new Error("Unable to save the draft."),
          );
        };
      } catch (error) {
        database.close();
        reject(error);
      }
    };
  });
}

async function deleteOwnedDraft(
  key: string,
  writerId: string,
  revision: number,
): Promise<void> {
  await draftTransaction("readwrite", (store) => {
    const request = store.get(key);
    request.onsuccess = () => {
      const value: unknown = request.result;
      if (
        isRecord(value) &&
        value.writerId === writerId &&
        typeof value.revision === "number" &&
        value.revision <= revision
      )
        store.delete(key);
    };
    return request;
  });
}

function subscribeSession(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
function getSessionUserId(): number | null {
  const id = getAuthUser()?.id;
  return isId(id) ? id : null;
}
function getServerUserId(): undefined {
  return undefined;
}
function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}
function getServerOnlineSnapshot(): boolean {
  return true;
}
function subscribeConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
function assertActor(userId: number): void {
  if (getSessionUserId() !== userId)
    throw new Error(
      "Your user session has changed. Reopen the audit with the correct account.",
    );
}
function formatDate(value: string | null): string {
  return value && isValidDate(value)
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";
}
function formatFileSize(size: number | null): string {
  if (size === null || !Number.isFinite(size) || size < 0) return "";
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function PageTitle() {
  return (
    <div className="app-page-title">
      <div className="page-title-wrapper">
        <div className="page-title-heading">
          <div className="page-title-icon">
            <i className="pe-7s-tools icon-gradient bg-malibu-beach" />
          </div>
          <div>Fill Improvement</div>
        </div>
      </div>
    </div>
  );
}

function InfoField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="aldis-check-context">
      <div className="aldis-check-context-label text-muted small mb-1">
        {label}
      </div>
      <div
        className="aldis-check-context-value"
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {children}
      </div>
    </div>
  );
}

function getPreviewMetadata(preview: ImprovementPreview): PreviewMetadata {
  return preview.source === "local"
    ? {
        name: preview.file.name,
        mimeType: preview.file.type,
        size: preview.file.size,
      }
    : preview.file;
}

function getAttachmentType(
  file: PreviewMetadata,
): AttachmentPreviewType | null {
  const mimeType = file.mimeType.toLowerCase().split(";")[0].trim();
  if (mimeType === "application/pdf") return "pdf";
  if (IMAGE_MIME_TYPES.includes(mimeType)) return "image";
  if (mimeType && mimeType !== "application/octet-stream") return null;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type = FILE_MIME_TYPES[extension];
  return type === "application/pdf"
    ? "pdf"
    : type && IMAGE_MIME_TYPES.includes(type)
      ? "image"
      : null;
}

function preparePreviewBlob(file: PreviewMetadata, blob: Blob): Blob {
  if (!blob.size)
    throw new Error("The attachment is empty and cannot be displayed.");
  const serverType = blob.type.toLowerCase().split(";")[0].trim();
  const mimeType =
    !serverType || serverType === "application/octet-stream"
      ? file.mimeType
      : serverType;
  const previewType = getAttachmentType({ ...file, mimeType });
  if (!previewType || previewType !== getAttachmentType(file))
    throw new Error("The attachment format is not suitable for preview.");
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const normalizedMime = mimeType.toLowerCase().split(";")[0].trim();
  const canonicalMime =
    normalizedMime === "application/pdf" ||
    IMAGE_MIME_TYPES.includes(normalizedMime)
      ? normalizedMime
      : FILE_MIME_TYPES[extension];
  if (!canonicalMime) throw new Error("This attachment type is not supported.");
  return new Blob([blob], { type: canonicalMime });
}

function AttachmentPreview({
  preview,
  onClose,
}: {
  preview: ImprovementPreview;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hasError, setHasError] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const file = getPreviewMetadata(preview);
  const previewType = getAttachmentType(file);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let objectUrl: string | null = null;
    async function loadPreview() {
      try {
        const blob =
          preview.source === "local"
            ? preview.file
            : await getAuditAttachmentApi(
                preview.file.id,
                false,
                controller.signal,
              );
        if (!active) return;
        objectUrl = URL.createObjectURL(
          preparePreviewBlob(getPreviewMetadata(preview), blob),
        );
        setUrl(objectUrl);
      } catch {
        if (active) setHasError(true);
      }
    }
    void loadPreview();
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [preview]);

  return (
    <dialog
      ref={dialogRef}
      className="aldis-improvement-preview border-0 rounded p-0"
      aria-labelledby="improvement-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      style={{
        width: "min(1100px, calc(100vw - 2rem))",
        maxWidth: "calc(100vw - 2rem)",
        maxHeight: "calc(100vh - 2rem)",
      }}
    >
      <div className="modal-content border-0">
        <div className="modal-header align-items-start">
          <div style={{ minWidth: 0 }}>
            <h5
              id="improvement-preview-title"
              className="modal-title"
              style={{ overflowWrap: "anywhere" }}
            >
              {file.name}
            </h5>
            <small className="text-muted">
              {previewType === "pdf" ? "PDF document" : "Image attachment"}{" "}
              {formatFileSize(file.size)}
            </small>
          </div>
          <button
            type="button"
            className="close ml-3"
            aria-label="Close attachment preview"
            onClick={onClose}
            autoFocus
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div className="modal-body bg-light p-2">
          {hasError || !previewType ? (
            <div className="alert alert-warning m-3" role="alert">
              This attachment could not be displayed. Try opening it in a new
              tab.
            </div>
          ) : !url ? (
            <div className="text-center py-5" role="status">
              <span className="spinner-border spinner-border-sm mr-2" />
              Loading attachment...
            </div>
          ) : previewType === "pdf" ? (
            <iframe
              title={`PDF preview: ${file.name}`}
              src={url}
              className="border-0 d-block w-100"
              style={{ height: "65vh" }}
              onError={() => setHasError(true)}
            />
          ) : (
            <div
              style={{ position: "relative", height: "65vh", width: "100%" }}
            >
              <Image
                src={url}
                alt={`Supporting evidence: ${file.name}`}
                fill
                unoptimized
                sizes="100vw"
                style={{ objectFit: "contain" }}
                onError={() => setHasError(true)}
              />
            </div>
          )}
        </div>
        <div
          className="modal-footer d-flex flex-wrap justify-content-between"
          style={{ gap: "0.5rem" }}
        >
          <small className="text-muted">
            If the preview is unavailable, open the file in a new tab.
          </small>
          <div className="d-flex" style={{ gap: "0.5rem" }}>
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-primary btn-sm"
              >
                Open in New Tab
              </a>
            )}
            {(preview.source === "server" || url) && (
              <a
                href={
                  preview.source === "server"
                    ? getAuditAttachmentUrl(preview.file.id, true)
                    : (url ?? undefined)
                }
                download={preview.source === "local" ? file.name : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-primary btn-sm"
              >
                Download
              </a>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function LocalAttachmentRow({
  attachment,
  disabled,
  onRemove,
  onPreview,
}: {
  attachment: DraftAttachment;
  disabled: boolean;
  onRemove: () => void;
  onPreview: (file: File) => void;
}) {
  const file = attachment.file;

  return (
    <li
      className="d-flex flex-wrap align-items-center bg-white border rounded p-2 mb-2"
      style={{ gap: ".5rem" }}
    >
      <span className="badge badge-light mr-2">
        {file.name.split(".").pop()?.toUpperCase()}
      </span>
      <span
        className="flex-grow-1 mr-2"
        style={{ minWidth: 0, flexBasis: "120px", overflowWrap: "anywhere" }}
      >
        {file.name}{" "}
        <small className="text-muted">({formatFileSize(file.size)})</small>
        {attachment.sourceId !== null && (
          <small className="text-info ml-2">
            This existing file will be uploaded again.
          </small>
        )}
        {!isAllowedFile(file) && (
          <small className="text-danger d-block">
            The file type or size is invalid. Remove it and select a
            replacement.
          </small>
        )}
      </span>
      <span>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary mr-2"
          onClick={() => onPreview(file)}
          disabled={!isAllowedFile(file)}
        >
          Preview
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          onClick={onRemove}
          disabled={disabled}
        >
          Remove
        </button>
      </span>
    </li>
  );
}

function FillImprovementClientContent() {
  const params = useSearchParams();
  const userId = useSyncExternalStore<number | null | undefined>(
    subscribeSession,
    getSessionUserId,
    getServerUserId,
  );
  let auditId: number;
  try {
    auditId = parseAuditId(params.getAll("id"));
  } catch (error) {
    return (
      <>
        <PageTitle />
        <div className="alert alert-danger" role="alert">
          {error instanceof Error ? error.message : "The audit ID is invalid."}
        </div>
        <Link href="/audit" className="btn btn-secondary">
          Back to Audit
        </Link>
      </>
    );
  }
  if (userId === undefined)
    return (
      <>
        <PageTitle />
        <div role="status" className="text-center py-5">
          <span className="spinner-border spinner-border-sm mr-2" />
          Loading user session...
        </div>
      </>
    );
  if (userId === null)
    return (
      <>
        <PageTitle />
        <div className="alert alert-warning" role="alert">
          Your session is unavailable. Please sign in again.
        </div>
        <Link href="/audit" className="btn btn-secondary">
          Back to Audit
        </Link>
      </>
    );
  return (
    <ImprovementLoader
      key={`${userId}:${auditId}`}
      auditId={auditId}
      userId={userId}
    />
  );
}

function ImprovementLoader({
  auditId,
  userId,
}: {
  auditId: number;
  userId: number;
}) {
  const [loaded, setLoaded] = useState<{
    audit: AuditDetail;
    required: Finding[];
    candidate: RecoveryCandidate | null;
    notice: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        assertActor(userId);
        const audit = await getAuditByIdApi(auditId, controller.signal);
        if (!active) return;
        if (audit.id !== auditId)
          throw new Error(
            "The loaded audit does not match the requested audit.",
          );
        assertActor(userId);
        const restriction = getImprovementRestriction(audit);
        if (restriction) throw new Error(restriction);
        let recovery: ReturnType<typeof planRecovery>;
        try {
          const value: unknown = await draftTransaction("readonly", (store) =>
            store.get(draftKey(userId, auditId)),
          );
          recovery = planRecovery(value, userId, audit);
        } catch {
          recovery = {
            candidate: null,
            notice:
              "The local draft could not be read. You can still enter and submit improvements while this page remains open.",
          };
        }
        if (active) {
          assertActor(userId);
          setLoaded({
            audit,
            required: getRequiredFindings(audit),
            ...recovery,
          });
        }
      } catch (requestError) {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load audit improvements.",
          );
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [auditId, userId, retry]);

  if (error)
    return (
      <>
        <PageTitle />
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
        <button
          type="button"
          className="btn btn-primary mr-2"
          onClick={() => {
            setError(null);
            setRetry((value) => value + 1);
          }}
        >
          Try Again
        </button>
        <Link href="/audit" className="btn btn-secondary">
          Back to Audit
        </Link>
      </>
    );
  if (!loaded)
    return (
      <>
        <PageTitle />
        <div role="status" className="text-center py-5">
          <span className="spinner-border spinner-border-sm mr-2" />
          Loading audit improvements...
        </div>
      </>
    );
  return <ImprovementForm {...loaded} userId={userId} />;
}

function getInitialImprovementRecovery(
  required: Finding[],
  candidate: RecoveryCandidate | null,
) {
  const autoRecovered =
    candidate !== null &&
    candidate.conflictIds.length === 0 &&
    Object.values(candidate.drafts).every(
      (draft) =>
        draft.attachments.length <= MAX_FILES &&
        draft.attachments.every((attachment) => isAllowedFile(attachment.file)),
    );
  return {
    drafts:
      autoRecovered && candidate ? candidate.drafts : createDrafts(required),
    recoveryPending: candidate !== null && !autoRecovered,
    autoRecovered,
    savedAt: autoRecovered && candidate ? candidate.snapshot.savedAt : null,
    openFindingId:
      autoRecovered && candidate
        ? (candidate.changedIds[0] ?? required[0]?.id ?? null)
        : (required[0]?.id ?? null),
  };
}

function ImprovementForm({
  audit,
  required,
  candidate,
  notice,
  userId,
}: {
  audit: AuditDetail;
  required: Finding[];
  candidate: RecoveryCandidate | null;
  notice: string | null;
  userId: number;
}) {
  const router = useRouter();
  const [preview, setPreview] = useState<ImprovementPreview | null>(null);
  const isOnline = useSyncExternalStore(
    subscribeConnection,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const [initialRecovery] = useState(() =>
    getInitialImprovementRecovery(required, candidate),
  );
  const [drafts, setDrafts] = useState<Drafts>(initialRecovery.drafts);
  const [recoveryPending, setRecoveryPending] = useState(
    initialRecovery.recoveryPending,
  );
  const [isChoosingRecovery, setIsChoosingRecovery] = useState(false);
  const [isAuditInfoOpen, setIsAuditInfoOpen] = useState(true);
  const [openFindingId, setOpenFindingId] = useState<number | null>(
    initialRecovery.openFindingId,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialRecovery.autoRecovered ? "saved" : "idle",
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialRecovery.savedAt,
  );
  const [storageError, setStorageError] = useState<string | null>(null);
  const [attachmentErrors, setAttachmentErrors] = useState<
    Record<string, string>
  >({});
  const [loadingAttachments, setLoadingAttachments] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});
  const draftsRef = useRef(drafts);
  const revisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);
  const resolvedRef = useRef(!initialRecovery.recoveryPending);
  const submittingRef = useRef(false);
  const submittedRef = useRef(false);
  const writerRef = useRef("");
  const reuseRef = useRef(new Set<string>());
  const key = draftKey(userId, audit.id);

  const makeSnapshot = useCallback(
    (): RecoverySnapshot => ({
      version: 2,
      userId,
      auditId: audit.id,
      writerId: writerRef.current,
      revision: revisionRef.current,
      savedAt: new Date().toISOString(),
      entries: Object.fromEntries(
        required.map((finding) => [
          String(finding.id),
          {
            source: findingSignature(finding),
            base: getInitialText(finding),
            draft: draftsRef.current[String(finding.id)],
          },
        ]),
      ),
    }),
    [userId, audit.id, required],
  );

  const persistDraft = useCallback(async (): Promise<void> => {
    if (!resolvedRef.current || submittedRef.current) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const snapshot = makeSnapshot();
    if (mountedRef.current) setSaveStatus("saving");
    const task = queueRef.current
      .catch(() => undefined)
      .then(() =>
        draftTransaction("readwrite", (store) => store.put(snapshot, key)),
      );
    queueRef.current = task;
    try {
      await task;
      savedRevisionRef.current = Math.max(
        savedRevisionRef.current,
        snapshot.revision,
      );
      if (
        mountedRef.current &&
        !submittedRef.current &&
        revisionRef.current === snapshot.revision
      ) {
        setSaveStatus("saved");
        setLastSavedAt(snapshot.savedAt);
        setStorageError(null);
      }
    } catch (error) {
      if (
        mountedRef.current &&
        !submittedRef.current &&
        revisionRef.current === snapshot.revision
      ) {
        setSaveStatus("error");
        setStorageError(
          "The draft and files have not been saved on this device. Retry saving before leaving this page.",
        );
      }
      throw error;
    }
  }, [key, makeSnapshot]);

  useEffect(() => {
    mountedRef.current = true;
    if (!writerRef.current)
      writerRef.current =
        globalThis.crypto?.randomUUID?.() ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    function beforeUnload(event: BeforeUnloadEvent) {
      if (
        submittingRef.current ||
        revisionRef.current !== savedRevisionRef.current
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("beforeunload", beforeUnload);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (
        resolvedRef.current &&
        !submittedRef.current &&
        revisionRef.current !== savedRevisionRef.current
      ) {
        const snapshot = makeSnapshot();
        queueRef.current = queueRef.current
          .catch(() => undefined)
          .then(() =>
            draftTransaction("readwrite", (store) => store.put(snapshot, key)),
          )
          .catch(() => undefined);
      }
    };
  }, [key, makeSnapshot]);

  function changeDrafts(next: Drafts) {
    if (!resolvedRef.current || submittingRef.current || submittedRef.current)
      return;
    draftsRef.current = next;
    revisionRef.current += 1;
    setDrafts(next);
    setSaveStatus("pending");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persistDraft().catch(() => undefined);
    }, AUTOSAVE_DELAY);
  }

  function updateDraft(id: number, patch: Partial<ImprovementDraft>) {
    const current = draftsRef.current[String(id)];
    if (current)
      changeDrafts({
        ...draftsRef.current,
        [String(id)]: { ...current, ...patch },
      });
  }

  async function chooseRecovery(restore: boolean) {
    if (!candidate || isChoosingRecovery || resolvedRef.current) return;
    setIsChoosingRecovery(true);
    try {
      if (restore && candidate.conflictIds.length) {
        const result = await Swal.fire({
          title: "Server Data Has Changed",
          text: "The local draft contains findings that also changed on the server. Restore the draft and review all entries and files before submitting.",
          icon: "warning",
          showCancelButton: true,
          confirmButtonText: "Restore Draft",
          cancelButtonText: "Cancel",
        });
        if (!result.isConfirmed || !mountedRef.current) return;
      }
      if (!restore) {
        await deleteOwnedDraft(
          key,
          candidate.snapshot.writerId,
          candidate.snapshot.revision,
        );
        if (!mountedRef.current) return;
      }
      resolvedRef.current = true;
      setRecoveryPending(false);
      if (restore) changeDrafts(candidate.drafts);
    } catch {
      if (mountedRef.current)
        setStorageError(
          "The previous draft could not be removed from this device. Try again or select Restore Draft.",
        );
    } finally {
      if (mountedRef.current) setIsChoosingRecovery(false);
    }
  }

  function addAttachments(id: number, selected: DraftAttachment[]) {
    if (
      !resolvedRef.current ||
      submittingRef.current ||
      submittedRef.current ||
      !selected.length
    )
      return;
    try {
      const current = draftsRef.current[String(id)];
      if (!current) return;
      const result = addDraftAttachments(current.attachments, selected);
      if (result.attachments.length !== current.attachments.length)
        updateDraft(id, { attachments: result.attachments });
      setAttachmentErrors((previous) => ({
        ...previous,
        [String(id)]: result.notice ?? "",
      }));
    } catch (error) {
      setAttachmentErrors((previous) => ({
        ...previous,
        [String(id)]:
          error instanceof Error
            ? error.message
            : "The file could not be added.",
      }));
    }
  }

  async function reuseAttachment(
    finding: Finding,
    attachment: AuditAttachment,
  ) {
    const requestKey = `${finding.id}:${attachment.id}`;
    if (
      !resolvedRef.current ||
      submittingRef.current ||
      submittedRef.current ||
      reuseRef.current.has(requestKey)
    )
      return;
    if (
      !finding.improvement?.attachments.some(
        (item) => item.id === attachment.id,
      )
    )
      return;
    reuseRef.current.add(requestKey);
    setLoadingAttachments([...reuseRef.current]);
    try {
      assertActor(userId);
      const blob = await getAuditAttachmentApi(attachment.id);
      if (!mountedRef.current || submittedRef.current) return;
      assertActor(userId);
      const type =
        !blob.type || blob.type === "application/octet-stream"
          ? attachment.mimeType
          : blob.type;
      addAttachments(finding.id, [
        {
          file: new File([blob], attachment.name, { type, lastModified: 0 }),
          sourceId: attachment.id,
        },
      ]);
    } catch (error) {
      if (mountedRef.current)
        setAttachmentErrors((previous) => ({
          ...previous,
          [String(finding.id)]:
            error instanceof Error
              ? error.message
              : "The existing file could not be retrieved. Select a file from your device.",
        }));
    } finally {
      reuseRef.current.delete(requestKey);
      if (mountedRef.current) setLoadingAttachments([...reuseRef.current]);
    }
  }

  const readyCount = required.filter(
    (finding) => !getDraftIssues(drafts[String(finding.id)], finding).length,
  ).length;
  const disabled = recoveryPending || isSubmitting || isSubmitted;
  const submitDisabledReason = recoveryPending
    ? "Choose how to recover the draft first."
    : isSubmitting
      ? "Submission is in progress."
      : isSubmitted
        ? "The improvements have already been submitted."
        : !isOnline
          ? "Connect to the network before submitting."
          : loadingAttachments.length
            ? "Wait for the existing file to finish loading."
            : readyCount !== required.length
              ? "Complete all required findings and attach 1–3 valid files per finding."
              : "";

  async function handleBack() {
    if (submittingRef.current) return;
    if (
      resolvedRef.current &&
      revisionRef.current !== savedRevisionRef.current
    ) {
      try {
        await persistDraft();
      } catch {
        const result = await Swal.fire({
          title: "Leave Without Saving?",
          text: "The latest changes and files have not been saved on this device.",
          icon: "warning",
          showCancelButton: true,
          confirmButtonText: "Leave Page",
          cancelButtonText: "Stay on This Page",
        });
        if (!result.isConfirmed) return;
      }
    }
    if (mountedRef.current) router.push("/audit");
  }

  async function handleSubmitImprovement() {
    if (
      submitDisabledReason ||
      submittingRef.current ||
      submittedRef.current ||
      reuseRef.current.size
    )
      return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    try {
      const result = await Swal.fire({
        title: "Submit Improvements?",
        text: "All required findings will be submitted for review. Their existing attachments will be replaced by the files selected in this form.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Submit",
        cancelButtonText: "Review Again",
      });
      if (!result.isConfirmed || !mountedRef.current) return;
      await persistDraft().catch(() => undefined);
      assertActor(userId);
      if (!navigator.onLine)
        throw new Error(
          "The connection was lost. Your draft remains on this device.",
        );
      const latest = await getAuditByIdApi(audit.id);
      if (!mountedRef.current) return;
      validateSubmissionContext(audit, latest);
      assertActor(userId);
      const formData = buildImprovementFormData(latest, draftsRef.current);
      const submittedRevision = revisionRef.current;
      await submitAuditImprovementApi(audit.id, formData);
      submittedRef.current = true;
      let cleanupWarning = false;
      try {
        await queueRef.current.catch(() => undefined);
        await deleteOwnedDraft(key, writerRef.current, submittedRevision);
      } catch {
        cleanupWarning = true;
      }
      if (!mountedRef.current) return;
      setIsSubmitted(true);
      await Swal.fire({
        text: cleanupWarning
          ? "The improvements were submitted for review. The local draft could not be cleared and will be checked when this page is reopened."
          : "The improvement details and attachments were submitted for review.",
        icon: "success",
        title: "Success",
        timer: 1600,
        timerProgressBar: true,
        showConfirmButton: false,
        showCancelButton: false,
        showDenyButton: false,
      });
      if (mountedRef.current) router.push("/audit");
    } catch (error) {
      if (mountedRef.current) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to submit improvements. Your draft remains on this device.";
        setSubmitError(message);
        await Swal.fire({
          title: "Unable to Submit Improvements",
          text: message,
          icon: "error",
        });
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setIsSubmitting(false);
        if (
          !submittedRef.current &&
          revisionRef.current !== savedRevisionRef.current
        )
          void persistDraft().catch(() => undefined);
      }
    }
  }

  function renderServerAttachments(
    finding: AuditChecksheetItem,
    editable: boolean,
  ) {
    if (!finding.improvement?.attachments.length) return null;
    return (
      <div className="mb-3">
        <small className="text-muted d-block mb-2">Previous Attachments</small>
        <ul className="list-group">
          {finding.improvement.attachments.map((attachment) => {
            const busy = loadingAttachments.includes(
              `${finding.id}:${attachment.id}`,
            );
            const selected =
              editable &&
              drafts[String(finding.id)].attachments.some(
                (item) => item.sourceId === attachment.id,
              );
            return (
              <li
                key={attachment.id}
                className="list-group-item d-flex flex-wrap align-items-center justify-content-between"
                style={{ gap: ".5rem" }}
              >
                <span style={{ overflowWrap: "anywhere" }}>
                  {attachment.name}{" "}
                  <small className="text-muted">
                    ({formatFileSize(attachment.size)})
                  </small>
                </span>
                <span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary mr-2"
                    onClick={() =>
                      setPreview({ source: "server", file: attachment })
                    }
                    aria-label={`Preview ${attachment.name}`}
                  >
                    Preview
                  </button>
                  <a
                    className="btn btn-sm btn-outline-secondary mr-2"
                    href={getAuditAttachmentUrl(attachment.id, true)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download
                  </a>
                  {editable && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-info"
                      disabled={disabled || busy || selected || !isOnline}
                      onClick={() => {
                        const match = required.find(
                          (item) => item.id === finding.id,
                        );
                        if (match) void reuseAttachment(match, attachment);
                      }}
                    >
                      {busy
                        ? "Retrieving..."
                        : selected
                          ? "Selected"
                          : "Reuse File"}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <>
      <PageTitle />
      <style>{`.aldis-improvement-preview::backdrop { background: rgba(0, 0, 0, 0.55); }`}</style>
      {preview && (
        <AttachmentPreview preview={preview} onClose={() => setPreview(null)} />
      )}
      <div className="row mb-3">
        <div className="col-12">
          <div className="accordion-wrapper">
            <div className="card">
              <div className="card-header d-flex align-items-center">
                <button
                  type="button"
                  className="text-left m-0 p-0 btn btn-link btn-block d-flex align-items-center justify-content-between"
                  aria-expanded={isAuditInfoOpen}
                  aria-controls="improvement-audit-info"
                  onClick={() => setIsAuditInfoOpen((value) => !value)}
                >
                  <span className="card-title m-0">Audit Information</span>
                  <i
                    className={`lnr lnr-chevron-down aldis-accordion-chevron ${isAuditInfoOpen ? "is-open" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
              <div
                id="improvement-audit-info"
                className={`collapse ${isAuditInfoOpen ? "show" : ""}`}
              >
                <div className="card-body">
                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <InfoField label="Audit Title">{audit.title}</InfoField>
                    </div>
                    <div className="col-md-3 mb-3">
                      <InfoField label="Department">
                        {audit.department}
                      </InfoField>
                    </div>
                    <div className="col-md-3 mb-3">
                      <InfoField label="ISO Standard">
                        {audit.isoStandard}
                      </InfoField>
                    </div>
                    <div className="col-md-3 mb-3">
                      <InfoField label="Audit Date">
                        {formatDate(audit.auditDate)}
                      </InfoField>
                    </div>
                    <div className="col-md-3 mb-3">
                      <InfoField label="Audit Time">
                        {audit.auditTime?.slice(0, 5) || "—"}
                      </InfoField>
                    </div>
                    <div className="col-md-6 mb-3">
                      <InfoField label="Status">
                        {audit.displayStatus || audit.status}
                      </InfoField>
                    </div>
                    <div className="col-md-6">
                      <InfoField label="Auditor">
                        {audit.auditors
                          .map((person) => person.name)
                          .join(" & ") || "-"}
                      </InfoField>
                    </div>
                    <div className="col-md-6">
                      <InfoField label="Auditee">
                        {audit.auditees
                          .map((person) => person.name)
                          .join(" & ") || "-"}
                      </InfoField>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {initialRecovery.autoRecovered && (
        <div className="alert alert-info" role="status">
          Your previous draft was restored. Entries and attachments are saved on
          this device and have not been submitted.
        </div>
      )}
      {notice && (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      )}
      {storageError && (
        <div className="alert alert-warning" role="alert">
          {storageError}{" "}
          {!recoveryPending && (
            <button
              type="button"
              className="btn btn-sm btn-outline-warning ml-2"
              disabled={isSubmitting || isSubmitted}
              onClick={() => void persistDraft().catch(() => undefined)}
            >
              Retry Save
            </button>
          )}
        </div>
      )}
      {recoveryPending && candidate && (
        <div className="alert alert-warning" role="alert">
          <strong>Local Draft Found</strong>
          <p className="mb-2">
            Saved {new Date(candidate.snapshot.savedAt).toLocaleString("en-GB")}
            . {candidate.changedIds.length} findings have local entries or
            files.{" "}
            {candidate.conflictIds.length > 0 &&
              `${candidate.conflictIds.length} findings also changed on the server; review them after recovery.`}
          </p>
          <ul>
            {candidate.changedIds.map((id) => (
              <li key={id}>
                Check{" "}
                {required.find((finding) => finding.id === id)?.checkNumber}:{" "}
                {candidate.drafts[String(id)].attachments
                  .map((item) => item.file.name)
                  .join(", ") || "Entry changes"}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-primary btn-sm mr-2"
            disabled={isChoosingRecovery}
            onClick={() => void chooseRecovery(true)}
          >
            Restore Draft
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={isChoosingRecovery}
            onClick={() => void chooseRecovery(false)}
          >
            Use Server Data
          </button>
        </div>
      )}
      {!isOnline && (
        <div className="alert alert-warning" role="status">
          You are offline. Entries and files can be saved on this device and
          submitted when the connection is restored.
        </div>
      )}
      {submitError && (
        <div
          className="alert alert-danger"
          role="alert"
          style={{ whiteSpace: "pre-wrap" }}
        >
          {submitError}
        </div>
      )}
      <div className="row">
        <div className="col-12">
          <div className="main-card card mb-3">
            <div
              className="card-header d-flex flex-wrap align-items-center justify-content-between"
              style={{ height: "auto", minHeight: "3.5rem", gap: "0.5rem" }}
            >
              <span className="card-title m-0">Findings</span>
              <span
                className="badge badge-pill badge-primary"
                aria-live="polite"
              >
                {readyCount} / {required.length} Completed
              </span>
            </div>
            <div className="card-body">
              <div className="aldis-checksheet-accordion">
                {audit.checksheetItems
                  .filter((item) => isFindingCategory(item.category))
                  .map((finding, index) => {
                    const editable = isRequired(finding);
                    const draft = editable ? drafts[String(finding.id)] : null;
                    const category =
                      CATEGORY_CONFIG[finding.category as FindingCategory];
                    const isOfi = finding.category === "OFI";
                    const issues = draft
                      ? getDraftIssues(draft, finding as Finding)
                      : [];
                    const isOpen = openFindingId === finding.id;
                    const domId = `improvement-${finding.id}`;
                    const remainingFiles =
                      MAX_FILES - (draft?.attachments.length ?? 0);
                    return (
                      <div key={finding.id} className="card aldis-check-item">
                        <div
                          className="card-header aldis-check-header"
                          style={{ height: "auto", minHeight: "3.5rem" }}
                        >
                          <button
                            type="button"
                            id={`${domId}-heading`}
                            className="text-left m-0 p-0 btn btn-link btn-block aldis-check-toggle"
                            aria-expanded={isOpen}
                            aria-controls={`${domId}-content`}
                            onClick={() =>
                              setOpenFindingId((value) =>
                                value === finding.id ? null : finding.id,
                              )
                            }
                          >
                            <span
                              className="d-flex flex-wrap align-items-center justify-content-between w-100"
                              style={{ gap: ".5rem" }}
                            >
                              <span
                                className="d-flex flex-wrap align-items-center"
                                style={{ gap: "0.75rem" }}
                              >
                                <span className="aldis-check-number">
                                  Finding {String(index + 1).padStart(2, "0")}
                                </span>
                                <span className={`badge ${category.badge}`}>
                                  {category.label}
                                </span>
                                <small className="text-muted">
                                  Check{" "}
                                  {String(finding.checkNumber).padStart(2, "0")}
                                </small>
                              </span>
                              <span className="d-flex align-items-center">
                                <span
                                  className={`badge mr-3 ${statusBadgeClass(editable ? (issues.length ? "Incomplete" : "Ready to Submit") : finding.status)}`}
                                >
                                  {editable
                                    ? issues.length
                                      ? "Incomplete"
                                      : "Ready to Submit"
                                    : finding.status}
                                </span>
                                <i
                                  className={`lnr lnr-chevron-down aldis-accordion-chevron ${isOpen ? "is-open" : ""}`}
                                  aria-hidden="true"
                                />
                              </span>
                            </span>
                          </button>
                        </div>
                        <div
                          id={`${domId}-content`}
                          className={`collapse ${isOpen ? "show" : ""}`}
                          role="region"
                          aria-labelledby={`${domId}-heading`}
                        >
                          <div className="card-body">
                            <div className="row">
                              <div className="col-md-4 mb-3">
                                <InfoField label="Finding Category">
                                  <span className={`badge ${category.badge}`}>
                                    {category.label}
                                  </span>
                                </InfoField>
                              </div>
                              <div className="col-md-4 mb-3">
                                <InfoField label="PIC">
                                  <strong>
                                    {finding.picName || "Not assigned"}
                                  </strong>
                                </InfoField>
                              </div>
                              <div className="col-md-4 mb-3">
                                <InfoField label="Due Date">
                                  <strong>{formatDate(finding.dueDate)}</strong>
                                </InfoField>
                              </div>
                              <div className="col-md-6 mb-3">
                                <InfoField label="Standard Reference">
                                  {finding.standardReference || "—"}
                                </InfoField>
                              </div>
                              <div className="col-md-6 mb-3">
                                <InfoField label="Area / Department / Process">
                                  {finding.areaDepartmentProcess || "—"}
                                </InfoField>
                              </div>
                              <div className="col-12 mb-3">
                                <InfoField label="Audit Question">
                                  {finding.question || "—"}
                                </InfoField>
                              </div>
                              <div className="col-12 mb-3">
                                <InfoField
                                  label={
                                    isOfi
                                      ? "Opportunity for Improvement"
                                      : "Details of Non-Conformity"
                                  }
                                >
                                  {finding.objectiveEvidenceAndFinding ||
                                    "No finding details supplied."}
                                </InfoField>
                              </div>
                              <div className="col-12 mb-4">
                                <InfoField label="Audit Reference Document">
                                  {finding.referenceDocument || "—"}
                                </InfoField>
                              </div>
                            </div>
                            {draft ? (
                              <>
                                <fieldset
                                  disabled={disabled}
                                  className="m-0 p-0 border-0"
                                  style={{ minWidth: 0 }}
                                >
                                  <legend className="h6 border-top pt-3 mb-3">
                                    Improvement Details
                                  </legend>
                                  <div className="row">
                                    <div className="col-md-12">
                                      <div className="position-relative form-group">
                                        <label
                                          htmlFor={`${domId}-completion-date`}
                                          className="aldis-required-label"
                                        >
                                          Completion Date
                                        </label>
                                        <input
                                          id={`${domId}-completion-date`}
                                          name={`improvements[${String(finding.id)}][completion_date]`}
                                          type="date"
                                          className="form-control"
                                          value={draft.completionDate}
                                          onChange={(event) =>
                                            updateDraft(finding.id, {
                                              completionDate:
                                                event.target.value,
                                            })
                                          }
                                          required
                                        />
                                      </div>
                                    </div>
                                  </div>
                                  <div className="row">
                                    <div className="col-md-6">
                                      <div className="position-relative form-group">
                                        <label
                                          htmlFor={`${domId}-cause-analysis`}
                                          className="aldis-required-label"
                                        >
                                          {isOfi
                                            ? "Improvement Rationale"
                                            : "Cause Analysis"}
                                        </label>
                                        <textarea
                                          id={`${domId}-cause-analysis`}
                                          name={`improvements[${String(finding.id)}][cause_analysis]`}
                                          className="form-control aldis-textarea-standard-ref-question"
                                          rows={4}
                                          placeholder={
                                            isOfi
                                              ? "Explain the reason for this improvement..."
                                              : "Describe the cause of the non-conformity..."
                                          }
                                          value={draft.causeAnalysis}
                                          onChange={(event) =>
                                            updateDraft(finding.id, {
                                              causeAnalysis: event.target.value,
                                            })
                                          }
                                          required
                                        />
                                      </div>
                                    </div>
                                    <div className="col-md-6">
                                      <div className="position-relative form-group">
                                        <label
                                          htmlFor={`${domId}-corrective-action`}
                                          className="aldis-required-label"
                                        >
                                          {isOfi
                                            ? "Improvement Action"
                                            : "Corrective Action"}
                                        </label>
                                        <textarea
                                          id={`${domId}-corrective-action`}
                                          name={`improvements[${String(finding.id)}][corrective_action]`}
                                          className="form-control aldis-textarea-standard-ref-question"
                                          rows={4}
                                          placeholder="Describe the action taken and its result..."
                                          value={draft.correctiveAction}
                                          onChange={(event) =>
                                            updateDraft(finding.id, {
                                              correctiveAction:
                                                event.target.value,
                                            })
                                          }
                                          required
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <div className="border rounded bg-light p-3">
                                    <div
                                      className="d-flex flex-wrap justify-content-between align-items-center mb-2"
                                      style={{ gap: "0.5rem" }}
                                    >
                                      <label
                                        id={`${domId}-attachments-label`}
                                        htmlFor={`${domId}-attachments`}
                                        className="font-weight-bold mb-0 aldis-required-label"
                                      >
                                        Supporting Evidence
                                      </label>
                                      <span
                                        className={`badge badge-pill ${draft.attachments.length < 1 ? "badge-warning" : remainingFiles === 0 ? "badge-success" : "badge-secondary"}`}
                                        aria-live="polite"
                                      >
                                        {draft.attachments.length} / {MAX_FILES}{" "}
                                        files
                                      </span>
                                    </div>
                                    <p
                                      id={`${domId}-attachments-help`}
                                      className="small text-muted mb-3"
                                    >
                                      <strong>
                                        At least 1 file is required per finding.
                                        Maximum {MAX_FILES} files.
                                      </strong>{" "}
                                      PDF, JPG/JPEG, PNG, WEBP, GIF (max. 5 MB
                                      per file) only. Add files together or one
                                      at a time.
                                    </p>
                                    <input
                                      ref={(element) => {
                                        fileInputsRef.current[
                                          String(finding.id)
                                        ] = element;
                                      }}
                                      id={`${domId}-attachments`}
                                      name={`improvements[${String(finding.id)}][attachments][]`}
                                      type="file"
                                      accept={FILE_ACCEPT}
                                      multiple
                                      hidden
                                      aria-required="true"
                                      aria-describedby={`${domId}-attachments-help`}
                                      disabled={
                                        disabled || remainingFiles === 0
                                      }
                                      onChange={(event) => {
                                        const files = Array.from(
                                          event.currentTarget.files ?? [],
                                        );
                                        event.currentTarget.value = "";
                                        addAttachments(
                                          finding.id,
                                          files.map((file) => ({
                                            file,
                                            sourceId: null,
                                          })),
                                        );
                                      }}
                                    />
                                    <div
                                      className="d-flex flex-wrap align-items-center"
                                      style={{ gap: "0.75rem" }}
                                    >
                                      <button
                                        type="button"
                                        className="btn btn-outline-primary btn-sm"
                                        disabled={
                                          disabled || remainingFiles === 0
                                        }
                                        aria-describedby={`${domId}-attachments-help`}
                                        onClick={() =>
                                          fileInputsRef.current[
                                            String(finding.id)
                                          ]?.click()
                                        }
                                      >
                                        {remainingFiles === 0
                                          ? `${MAX_FILES} Files Added`
                                          : "Add Files"}
                                      </button>
                                      <small className="text-muted">
                                        {remainingFiles === 0
                                          ? "Limit reached. Remove a file to add another."
                                          : `${remainingFiles} ${remainingFiles === 1 ? "slot" : "slots"} available`}
                                      </small>
                                    </div>
                                    {attachmentErrors[String(finding.id)] && (
                                      <div
                                        className="alert alert-warning mt-3 mb-0 py-2"
                                        role="alert"
                                      >
                                        {attachmentErrors[String(finding.id)]}
                                      </div>
                                    )}
                                    {draft.attachments.length > 0 ? (
                                      <ul className="list-unstyled mt-3 mb-0">
                                        {draft.attachments.map((attachment) => (
                                          <LocalAttachmentRow
                                            key={attachmentKey(attachment)}
                                            attachment={attachment}
                                            onPreview={(file) =>
                                              setPreview({
                                                source: "local",
                                                file,
                                              })
                                            }
                                            disabled={disabled}
                                            onRemove={() => {
                                              const current =
                                                draftsRef.current[
                                                  String(finding.id)
                                                ];
                                              updateDraft(finding.id, {
                                                attachments:
                                                  current.attachments.filter(
                                                    (item) =>
                                                      attachmentKey(item) !==
                                                      attachmentKey(attachment),
                                                  ),
                                              });
                                              setAttachmentErrors(
                                                (previous) => ({
                                                  ...previous,
                                                  [String(finding.id)]: "",
                                                }),
                                              );
                                            }}
                                          />
                                        ))}
                                      </ul>
                                    ) : (
                                      <div className="small text-muted mt-3">
                                        No files added yet. Add at least 1 file
                                        to submit this finding.
                                      </div>
                                    )}
                                    <small className="text-muted d-block mt-3">
                                      Existing attachments will be replaced.
                                      Select Reuse File to include an existing
                                      file.
                                    </small>
                                    {renderServerAttachments(finding, true)}
                                  </div>
                                </fieldset>
                                {issues.length > 0 && (
                                  <small className="text-muted">
                                    Incomplete: {issues.join(", ")}.
                                  </small>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="alert alert-info">
                                  Finding with status {finding.status} is
                                  read-only and will not be submitted again.
                                </div>
                                <div className="row">
                                  <div className="col-md-4 mb-3">
                                    <InfoField label="Completion Date">
                                      {formatDate(
                                        finding.improvement?.completionDate ??
                                          null,
                                      )}
                                    </InfoField>
                                  </div>
                                  <div className="col-md-8 mb-3">
                                    <InfoField label="Review Decision">
                                      {finding.improvement?.reviewDecision ||
                                        "-"}
                                    </InfoField>
                                  </div>
                                  <div className="col-12 mb-3">
                                    <InfoField
                                      label={
                                        isOfi
                                          ? "Improvement Rationale"
                                          : "Cause Analysis"
                                      }
                                    >
                                      {finding.improvement?.causeAnalysis ||
                                        "-"}
                                    </InfoField>
                                  </div>
                                  <div className="col-12 mb-3">
                                    <InfoField
                                      label={
                                        isOfi
                                          ? "Improvement Action"
                                          : "Corrective Action"
                                      }
                                    >
                                      {finding.improvement?.correctiveAction ||
                                        "-"}
                                    </InfoField>
                                  </div>
                                </div>
                                {renderServerAttachments(finding, false)}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
            <div
              className="card-footer d-flex flex-wrap align-items-center justify-content-between"
              style={{ gap: "1rem" }}
            >
              <div
                role="status"
                aria-live="polite"
                className={
                  saveStatus === "error" ? "text-danger" : "text-muted"
                }
              >
                {isSubmitted
                  ? "The improvements have been submitted to the server."
                  : recoveryPending
                    ? "Choose how to recover the draft first."
                    : saveStatus === "pending" || saveStatus === "saving"
                      ? "Saving the draft on this device..."
                      : saveStatus === "error"
                        ? "The draft has not been saved on this device."
                        : saveStatus === "saved"
                          ? `Draft saved on this device${lastSavedAt ? ` (${new Date(lastSavedAt).toLocaleTimeString("en-GB")})` : ""}; not submitted yet.`
                          : "The draft is saved automatically on this device; not submitted yet."}
              </div>
              <div
                className="d-flex align-items-center"
                style={{ gap: "0.5rem" }}
              >
                <button
                  type="button"
                  className="btn-hover-shine btn btn-secondary"
                  disabled={isSubmitting}
                  onClick={() => void handleBack()}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn-hover-shine btn btn-primary"
                  disabled={Boolean(submitDisabledReason)}
                  title={submitDisabledReason || "Submit Improvements"}
                  onClick={() => void handleSubmitImprovement()}
                >
                  {isSubmitting && (
                    <span
                      className="spinner-border spinner-border-sm mr-2"
                      aria-hidden="true"
                    />
                  )}
                  Submit Improvements
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function FillImprovementClient() {
  return (
    <>
      <UiStandards />
      <FillImprovementClientContent />
    </>
  );
}
