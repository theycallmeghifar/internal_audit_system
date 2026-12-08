"use client";

import UiStandards from "@/components/common/UiStandards";
import { statusBadgeClass } from "@/lib/ui/presentation";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getAuditAttachmentApi,
  getAuditAttachmentUrl,
  getAuditSummaryApi,
  type AuditAttachment,
  type AuditChecksheetItem,
  type AuditSummary,
} from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type SummaryAttachment = AuditAttachment;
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

type CheckCategory = "OK" | "OFI" | "NC_MINOR" | "NC_MAJOR";
type SummaryViewData = AuditSummary;
type SummaryCheck = AuditChecksheetItem & {
  checkId: string;
  categoryKey: CheckCategory | null;
};

const CATEGORY_CONFIG: Record<CheckCategory, { label: string; badge: string }> =
  {
    OK: { label: "OK", badge: statusBadgeClass("OK") },
    OFI: { label: "OFI", badge: statusBadgeClass("OFI") },
    NC_MINOR: { label: "NC Minor", badge: statusBadgeClass("NC_MINOR") },
    NC_MAJOR: { label: "NC Major", badge: statusBadgeClass("NC_MAJOR") },
  };

function normalizeCategory(value: string | null): CheckCategory | null {
  const category = value
    ?.trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  return category === "OK" ||
    category === "OFI" ||
    category === "NC_MINOR" ||
    category === "NC_MAJOR"
    ? category
    : null;
}

function requiresImprovement(category: CheckCategory | null): boolean {
  return (
    category === "OFI" || category === "NC_MINOR" || category === "NC_MAJOR"
  );
}

function createChecks(audit: SummaryViewData): SummaryCheck[] {
  return audit.checksheetItems.map((item) => ({
    ...item,
    checkId: String(item.id),
    categoryKey: normalizeCategory(item.category),
  }));
}

function getCategoryCounts(
  audit: SummaryViewData,
): Record<CheckCategory, number> {
  return {
    OK: audit.categoryCounts.ok,
    OFI: audit.categoryCounts.ofi,
    NC_MINOR: audit.categoryCounts.ncMinor,
    NC_MAJOR: audit.categoryCounts.ncMajor,
  };
}

function getCheckOutcome(check: SummaryCheck): {
  label: string;
  badge: string;
} {
  if (check.improvement?.reviewDecision === "APPROVE")
    return {
      label: "Improvement Approved",
      badge: statusBadgeClass("Approved"),
    };
  if (check.improvement?.reviewDecision === "RETURN")
    return {
      label: "Improvement Returned",
      badge: statusBadgeClass("Returned"),
    };
  if (check.categoryKey === "OK")
    return {
      label: "No Improvement Required",
      badge: statusBadgeClass("No Improvement Required"),
    };
  return {
    label: check.status || "Review result unavailable",
    badge: statusBadgeClass(check.status),
  };
}

function getReviewResult(decision: string | null): {
  label: string;
  badge: string;
} {
  if (decision === "APPROVE")
    return { label: "Approved", badge: statusBadgeClass("Approved") };
  if (decision === "RETURN")
    return { label: "Returned", badge: statusBadgeClass("Returned") };
  return { label: decision || "—", badge: "badge-secondary" };
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1)
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function formatDate(value: string | null): string {
  if (!value || !isValidDate(value)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatFileSize(size: number | null): string {
  if (size === null || !Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  return size < 1024 * 1024
    ? `${Math.round(size / 1024)} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function getAttachmentType(
  file: SummaryAttachment,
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

function getAttachmentUrl(file: SummaryAttachment, download = false): string {
  return getAuditAttachmentUrl(file.id, download);
}

function preparePreviewBlob(file: SummaryAttachment, blob: Blob): Blob {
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
  ) {
    throw new Error(
      "The audit ID is invalid. Open the summary from the audit list.",
    );
  }
  return Number(values[0]);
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
function assertActor(userId: number): void {
  if (getSessionUserId() !== userId)
    throw new Error(
      "Your user session has changed. Reopen the audit with the correct account.",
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

function AttachmentList({
  files,
  onPreview,
}: {
  files: SummaryAttachment[];
  onPreview: (file: SummaryAttachment) => void;
}) {
  return (
    <div className="border rounded bg-light p-3">
      <div
        className="d-flex flex-wrap align-items-center justify-content-between mb-2"
        style={{ gap: "0.5rem" }}
      >
        <strong>Supporting Evidence</strong>
        <span className="badge badge-pill badge-secondary">
          {files.length} / 3 files
        </span>
      </div>
      {files.length === 0 ? (
        <div className="text-muted small">No attachments were submitted.</div>
      ) : (
        <ul className="list-unstyled mb-0">
          {files.map((file) => {
            const previewType = getAttachmentType(file);
            const url = getAttachmentUrl(file);

            return (
              <li
                key={file.id}
                className="d-flex flex-wrap align-items-center bg-white border rounded p-2 mt-2"
                style={{ gap: "0.5rem" }}
              >
                <span className="badge badge-light">
                  {previewType === "pdf"
                    ? "PDF"
                    : previewType === "image"
                      ? "Image"
                      : "File"}
                </span>
                <div
                  className="flex-grow-1"
                  style={{ minWidth: 0, flexBasis: "160px" }}
                >
                  <div style={{ overflowWrap: "anywhere" }}>{file.name}</div>
                  <small className="text-muted">
                    {formatFileSize(file.size)}
                  </small>
                </div>
                <a
                  href={getAttachmentUrl(file, true)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-outline-secondary"
                >
                  Download
                </a>
                {url && previewType ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => onPreview(file)}
                    aria-label={`Preview ${file.name}`}
                  >
                    <i className="lnr-eye mr-1" aria-hidden="true" />
                    Preview
                  </button>
                ) : (
                  <small className="text-warning">Preview unavailable</small>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AttachmentPreview({
  file,
  onClose,
}: {
  file: SummaryAttachment;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hasError, setHasError] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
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
        const blob = await getAuditAttachmentApi(
          file.id,
          false,
          controller.signal,
        );
        if (!active) return;
        objectUrl = URL.createObjectURL(preparePreviewBlob(file, blob));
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
  }, [file]);

  return (
    <dialog
      ref={dialogRef}
      className="aldis-summary-preview border-0 rounded p-0"
      aria-labelledby="summary-preview-title"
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
              id="summary-preview-title"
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
            <a
              href={getAttachmentUrl(file, true)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-primary btn-sm"
            >
              Download
            </a>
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

function PageTitle() {
  return (
    <div className="app-page-title">
      <div className="page-title-wrapper">
        <div className="page-title-heading">
          <div className="page-title-icon">
            <i className="pe-7s-note2 icon-gradient bg-malibu-beach" />
          </div>
          <div>Audit Summary</div>
        </div>
      </div>
    </div>
  );
}

function ViewSummaryClientContent() {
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
        <div className="text-center py-5" role="status">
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
    <SummaryLoader
      key={`${userId}:${auditId}`}
      auditId={auditId}
      userId={userId}
    />
  );
}

function SummaryLoader({
  auditId,
  userId,
}: {
  auditId: number;
  userId: number;
}) {
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        assertActor(userId);
        const data = await getAuditSummaryApi(auditId, controller.signal);
        if (!active) return;
        assertActor(userId);
        if (data.id !== auditId)
          throw new Error(
            "The loaded summary does not match the requested audit.",
          );
        setSummary(data);
      } catch (requestError) {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the audit summary.",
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
  if (!summary)
    return (
      <>
        <PageTitle />
        <div className="text-center py-5" role="status">
          <span className="spinner-border spinner-border-sm mr-2" />
          Loading audit summary...
        </div>
      </>
    );
  return <SummaryView audit={summary} />;
}

function SummaryView({ audit }: { audit: SummaryViewData }) {
  const checks = useMemo(() => createChecks(audit), [audit]);
  const counts = useMemo(() => getCategoryCounts(audit), [audit]);
  const findingCount = counts.OFI + counts.NC_MINOR + counts.NC_MAJOR;
  const unknownCount = checks.filter(
    (check) => check.categoryKey === null,
  ).length;
  const [isAuditInfoOpen, setIsAuditInfoOpen] = useState(true);
  const [openCheckId, setOpenCheckId] = useState<string | null>(
    checks[0]?.checkId ?? null,
  );
  const [previewFile, setPreviewFile] = useState<SummaryAttachment | null>(
    null,
  );

  return (
    <>
      <style>{`.aldis-summary-preview::backdrop { background: rgba(0, 0, 0, 0.55); }`}</style>
      <PageTitle />

      <div className="row mb-3">
        <div className="col-12">
          <div className="accordion-wrapper">
            <div className="card">
              <div className="card-header d-flex align-items-center">
                <button
                  type="button"
                  className="text-left m-0 p-0 btn btn-link btn-block d-flex align-items-center justify-content-between"
                  aria-expanded={isAuditInfoOpen}
                  aria-controls="summary-audit-info"
                  onClick={() => setIsAuditInfoOpen((previous) => !previous)}
                >
                  <span
                    className="d-flex align-items-center"
                    style={{ gap: "0.75rem" }}
                  >
                    <span className="card-title m-0">Audit Information</span>
                    <span className={`badge ${statusBadgeClass(audit.status)}`}>
                      {audit.displayStatus || audit.status}
                    </span>
                  </span>
                  <i
                    className={`lnr lnr-chevron-down aldis-accordion-chevron ${isAuditInfoOpen ? "is-open" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
              <div
                id="summary-audit-info"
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
                      <InfoField label="Audit Date">
                        {formatDate(audit.auditDate)}
                      </InfoField>
                    </div>
                    <div className="col-md-6 mb-3">
                      <InfoField label="ISO Standard">
                        {audit.isoStandard}
                      </InfoField>
                    </div>
                    <div className="col-md-6 mb-3">
                      <InfoField label="Audit Time">
                        {audit.auditTime?.slice(0, 5) || "—"}
                      </InfoField>
                    </div>
                    <div className="col-md-6">
                      <InfoField label="Auditor">
                        {audit.auditors
                          .map((person) => person.name)
                          .join(" & ") || "—"}
                      </InfoField>
                    </div>
                    <div className="col-md-6">
                      <InfoField label="Auditee">
                        {audit.auditees
                          .map((person) => person.name)
                          .join(" & ") || "—"}
                      </InfoField>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="row">
        <div className="col-12">
          <div className="main-card card mb-3">
            <div
              className="card-header d-flex flex-wrap align-items-center justify-content-between"
              style={{ height: "auto", minHeight: "3.5rem", gap: "0.5rem" }}
            >
              <span className="card-title m-0">Checksheet Summary</span>
              <span className="badge badge-pill badge-primary">
                {audit.categoryCounts.total}{" "}
                {audit.categoryCounts.total === 1 ? "Check" : "Checks"}
              </span>
            </div>
            <div className="card-body">
              <div
                className="d-flex flex-wrap align-items-center border rounded bg-light p-3 mb-3"
                style={{ gap: "1rem" }}
                aria-label="Check category totals"
              >
                {(Object.keys(CATEGORY_CONFIG) as CheckCategory[]).map(
                  (categoryKey) => (
                    <span
                      key={categoryKey}
                      className="d-flex align-items-center"
                      style={{ gap: "0.4rem" }}
                    >
                      <span
                        className={`badge ${CATEGORY_CONFIG[categoryKey].badge}`}
                      >
                        {CATEGORY_CONFIG[categoryKey].label}
                      </span>
                      <strong>{counts[categoryKey]}</strong>
                    </span>
                  ),
                )}
                {unknownCount > 0 && (
                  <span className="text-muted">
                    Other / Uncategorized: <strong>{unknownCount}</strong>
                  </span>
                )}
              </div>

              {checks.length === 0 && (
                <div className="alert alert-info" role="status">
                  This audit summary has no checksheet items.
                </div>
              )}
              <div className="aldis-checksheet-accordion">
                {checks.map((check) => {
                  const isOpen = openCheckId === check.checkId;
                  const category = check.categoryKey
                    ? CATEGORY_CONFIG[check.categoryKey]
                    : {
                        label: check.category || "Uncategorized",
                        badge: "badge-secondary",
                      };
                  const needsImprovement = requiresImprovement(
                    check.categoryKey,
                  );
                  const improvement = check.improvement;
                  const outcome = getCheckOutcome(check);
                  const reviewResult = getReviewResult(
                    improvement?.reviewDecision ?? null,
                  );
                  const isOfi = check.categoryKey === "OFI";
                  const checkNumber = String(check.checkNumber).padStart(
                    2,
                    "0",
                  );
                  const domId = `summary-check-${encodeURIComponent(check.checkId)}`;

                  return (
                    <div key={check.checkId} className="card aldis-check-item">
                      <div
                        className="card-header aldis-check-header"
                        style={{ height: "auto", minHeight: "3.5rem" }}
                      >
                        <button
                          id={`${domId}-heading`}
                          type="button"
                          className="text-left m-0 p-0 btn btn-link btn-block aldis-check-toggle"
                          aria-expanded={isOpen}
                          aria-controls={`${domId}-content`}
                          onClick={() =>
                            setOpenCheckId((previous) =>
                              previous === check.checkId ? null : check.checkId,
                            )
                          }
                        >
                          <span
                            className="d-flex flex-wrap align-items-center justify-content-between w-100"
                            style={{ gap: "0.5rem" }}
                          >
                            <span
                              className="d-flex flex-wrap align-items-center"
                              style={{ gap: "0.75rem" }}
                            >
                              <span className="aldis-check-number">
                                Check {checkNumber}
                              </span>
                              <span className={`badge ${category.badge}`}>
                                {category.label}
                              </span>
                            </span>
                            <span className="d-flex align-items-center">
                              <span className={`badge mr-3 ${outcome.badge}`}>
                                {outcome.label}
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
                        role="region"
                        aria-labelledby={`${domId}-heading`}
                        className={`collapse ${isOpen ? "show" : ""}`}
                      >
                        <div className="card-body">
                          <div className="row">
                            <div
                              className={
                                needsImprovement
                                  ? "col-md-4 mb-3"
                                  : "col-12 mb-3"
                              }
                            >
                              <InfoField label="Check Category">
                                <span className={`badge ${category.badge}`}>
                                  {category.label}
                                </span>
                              </InfoField>
                            </div>
                            {needsImprovement && (
                              <>
                                <div className="col-md-4 mb-3">
                                  <InfoField label="PIC">
                                    <strong>
                                      {check.picName || "Not assigned"}
                                    </strong>
                                  </InfoField>
                                </div>
                                <div className="col-md-4 mb-3">
                                  <InfoField label="Due Date">
                                    <strong>{formatDate(check.dueDate)}</strong>
                                  </InfoField>
                                </div>
                              </>
                            )}
                            <div className="col-md-6 mb-3">
                              <InfoField label="Standard Reference">
                                {check.standardReference || "—"}
                              </InfoField>
                            </div>
                            <div className="col-md-6 mb-3">
                              <InfoField label="Area / Department / Process">
                                {check.areaDepartmentProcess || "—"}
                              </InfoField>
                            </div>
                            <div className="col-12 mb-3">
                              <InfoField label="Audit Question">
                                {check.question || "—"}
                              </InfoField>
                            </div>
                            <div className="col-12 mb-3">
                              <InfoField
                                label={
                                  !needsImprovement
                                    ? "Objective Evidence"
                                    : isOfi
                                      ? "Opportunity for Improvement"
                                      : "Details of Non-Conformity"
                                }
                              >
                                {check.objectiveEvidenceAndFinding || "—"}
                              </InfoField>
                            </div>
                            <div className="col-12 mb-3">
                              <InfoField label="Audit Reference Document">
                                {check.referenceDocument || "—"}
                              </InfoField>
                            </div>
                          </div>

                          {improvement && (
                            <>
                              <h6 className="border-top pt-3 mb-3">
                                Improvement Details
                              </h6>
                              <div className="row">
                                <div className="col-md-6 mb-3">
                                  <InfoField label="Completion Date">
                                    {formatDate(improvement.completionDate)}
                                  </InfoField>
                                </div>
                                <div className="col-md-6 mb-3">
                                  <InfoField label="Review Result">
                                    <span
                                      className={`badge ${reviewResult.badge}`}
                                    >
                                      {reviewResult.label}
                                    </span>
                                  </InfoField>
                                </div>
                                <div className="col-md-6 mb-3">
                                  <InfoField
                                    label={
                                      isOfi
                                        ? "Improvement Rationale"
                                        : "Cause Analysis"
                                    }
                                  >
                                    {improvement.causeAnalysis || "—"}
                                  </InfoField>
                                </div>
                                <div className="col-md-6 mb-3">
                                  <InfoField
                                    label={
                                      isOfi
                                        ? "Improvement Action"
                                        : "Corrective Action"
                                    }
                                  >
                                    {improvement.correctiveAction || "—"}
                                  </InfoField>
                                </div>
                              </div>
                              <AttachmentList
                                files={improvement.attachments}
                                onPreview={setPreviewFile}
                              />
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
              className="card-footer d-flex flex-wrap justify-content-between align-items-center"
              style={{ gap: ".75rem" }}
            >
              <small className="text-muted">
                {checks.length > 0 &&
                checks.every((check) => check.categoryKey === "OK")
                  ? "All checks are OK; no improvement is required."
                  : `${findingCount} finding(s) require improvement based on their categories. Review results are shown as reported by the server.`}
              </small>
              <Link href="/audit" className="btn btn-secondary">
                Back to Audit
              </Link>
            </div>
          </div>
        </div>
      </div>

      {previewFile && (
        <AttachmentPreview
          key={`${previewFile.id}:${previewFile.url}`}
          file={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </>
  );
}

export default function ViewSummaryClient() {
  return (
    <>
      <UiStandards />
      <ViewSummaryClientContent />
    </>
  );
}
