"use client";

import UiStandards from "@/components/common/UiStandards";
import { statusBadgeClass } from "@/lib/ui/presentation";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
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
  reviewAuditImprovementApi,
  type AuditAttachment,
  type AuditChecksheetItem,
  type AuditDetail,
  type AuditImprovement,
  type AuditReviewDecision,
  type ReviewAuditImprovementData,
} from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type FindingCategory = "OFI" | "NC_MINOR" | "NC_MAJOR";
type Finding = AuditChecksheetItem & {
  category: FindingCategory;
  findingId: string;
};
type ReviewableFinding = Finding & { improvement: AuditImprovement };
type Decisions = Record<string, AuditReviewDecision>;
type ReviewAttachment = AuditAttachment;
type AttachmentPreviewType = "pdf" | "image";

const CATEGORY_CONFIG: Record<
  FindingCategory,
  { label: string; badge: string }
> = {
  OFI: { label: "OFI", badge: statusBadgeClass("OFI") },
  NC_MINOR: { label: "NC Minor", badge: statusBadgeClass("NC_MINOR") },
  NC_MAJOR: { label: "NC Major", badge: statusBadgeClass("NC_MAJOR") },
};
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const FILE_MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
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
  ) {
    throw new Error(
      "The audit ID is invalid. Open the review from the audit list.",
    );
  }
  return Number(values[0]);
}

function normalizedStatus(value: string): string {
  return value.replace(/[\s_-]/g, "").toLowerCase();
}

function isWaitingForReview(item: AuditChecksheetItem): boolean {
  return normalizedStatus(item.status) === "improvementreview";
}

function isFindingCategory(value: string | null): value is FindingCategory {
  return value === "OFI" || value === "NC_MINOR" || value === "NC_MAJOR";
}

function createFindings(audit: AuditDetail): Finding[] {
  if (
    new Set(audit.checksheetItems.map((item) => item.id)).size !==
    audit.checksheetItems.length
  ) {
    throw new Error("The audit response contains duplicate finding IDs.");
  }
  return audit.checksheetItems.flatMap((item) => {
    if (
      isWaitingForReview(item) &&
      (!isFindingCategory(item.category) ||
        !item.improvement ||
        !isId(item.id) ||
        !isId(item.improvement.id))
    ) {
      throw new Error(
        `Improvement data for Check ${item.checkNumber} is incomplete. Reload the audit details.`,
      );
    }
    if (!isFindingCategory(item.category)) return [];
    return [{ ...item, category: item.category, findingId: String(item.id) }];
  });
}

function canReview(finding: Finding): finding is ReviewableFinding {
  return (
    isWaitingForReview(finding) &&
    finding.improvement !== null &&
    isId(finding.id) &&
    isId(finding.improvement.id)
  );
}

function getReviewRestriction(audit: AuditDetail): string | null {
  if (normalizedStatus(audit.status) !== "open")
    return "Improvements can only be reviewed while the audit is Open.";
  if (!audit.permissions.canReviewImprovement)
    return "You do not have permission to review improvements for this audit.";
  return createFindings(audit).some(canReview)
    ? null
    : "No improvements are waiting for review.";
}

function createDecisions(findings: Finding[]): Decisions {
  return Object.fromEntries(
    findings.filter(canReview).map((finding) => [finding.findingId, "RETURN"]),
  );
}

function createReviewSubmission(
  audit: AuditDetail,
  decisions: Decisions,
): ReviewAuditImprovementData {
  const restriction = getReviewRestriction(audit);
  if (restriction) throw new Error(restriction);
  return {
    findings: createFindings(audit)
      .filter(canReview)
      .map((finding) => {
        const decision = decisions[finding.findingId];
        if (decision !== "APPROVE" && decision !== "RETURN") {
          throw new Error(
            `Select a decision for Check ${finding.checkNumber}.`,
          );
        }
        return { findingId: finding.id, improvementId: finding.id, decision };
      }),
  };
}

function reviewSignature(finding: ReviewableFinding): string {
  const improvement = finding.improvement;
  return JSON.stringify([
    finding.id,
    finding.checkNumber,
    finding.standardReference,
    finding.question,
    finding.objectiveEvidenceAndFinding,
    finding.category,
    finding.picId,
    finding.picName,
    finding.dueDate,
    finding.areaDepartmentProcess,
    finding.referenceDocument,
    normalizedStatus(finding.status),
    improvement.id,
    improvement.completionDate,
    improvement.causeAnalysis,
    improvement.correctiveAction,
    improvement.reviewDecision,
    [...improvement.attachments]
      .sort((a, b) => a.id - b.id)
      .map((file) => [file.id, file.name, file.mimeType, file.size]),
  ]);
}

function validateReviewContext(
  initial: AuditDetail,
  latest: AuditDetail,
): void {
  if (initial.id !== latest.id)
    throw new Error("The loaded audit does not match the requested audit.");
  const restriction = getReviewRestriction(latest);
  if (restriction) throw new Error(restriction);
  const previous = createFindings(initial).filter(canReview);
  const current = createFindings(latest).filter(canReview);
  const currentById = new Map(current.map((finding) => [finding.id, finding]));
  if (
    previous.length !== current.length ||
    previous.some((finding) => {
      const match = currentById.get(finding.id);
      return !match || reviewSignature(finding) !== reviewSignature(match);
    })
  ) {
    throw new Error(
      "Improvement data has changed on the server. Your selections remain on this page. Reopen the review and check the latest improvements before submitting.",
    );
  }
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
  file: ReviewAttachment,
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

function getAttachmentUrl(file: ReviewAttachment, download = false): string {
  return getAuditAttachmentUrl(file.id, download);
}

function preparePreviewBlob(file: ReviewAttachment, blob: Blob): Blob {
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

function PageTitle() {
  return (
    <div className="app-page-title">
      <div className="page-title-wrapper">
        <div className="page-title-heading">
          <div className="page-title-icon">
            <i className="pe-7s-check icon-gradient bg-malibu-beach" />
          </div>
          <div>Review Improvement</div>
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

function AttachmentList({
  files,
  onPreview,
}: {
  files: ReviewAttachment[];
  onPreview: (file: ReviewAttachment) => void;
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
  file: ReviewAttachment;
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
      className="aldis-review-preview border-0 rounded p-0"
      aria-labelledby="review-preview-title"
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
              id="review-preview-title"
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

function ReviewImprovementClientContent() {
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
    <ReviewLoader
      key={`${userId}:${auditId}`}
      auditId={auditId}
      userId={userId}
    />
  );
}

function ReviewLoader({
  auditId,
  userId,
}: {
  auditId: number;
  userId: number;
}) {
  const [audit, setAudit] = useState<AuditDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        assertActor(userId);
        const detail = await getAuditByIdApi(auditId, controller.signal);
        if (!active) return;
        assertActor(userId);
        if (detail.id !== auditId)
          throw new Error(
            "The loaded audit does not match the requested audit.",
          );
        const restriction = getReviewRestriction(detail);
        if (restriction) throw new Error(restriction);
        setAudit(detail);
      } catch (requestError) {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the improvement review.",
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
  if (!audit)
    return (
      <>
        <PageTitle />
        <div className="text-center py-5" role="status">
          <span className="spinner-border spinner-border-sm mr-2" />
          Loading improvement review...
        </div>
      </>
    );
  return <ReviewForm audit={audit} userId={userId} />;
}

function ReviewForm({ audit, userId }: { audit: AuditDetail; userId: number }) {
  const router = useRouter();
  const isOnline = useSyncExternalStore(
    subscribeConnection,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const findings = useMemo(() => createFindings(audit), [audit]);
  const reviewableFindings = useMemo(
    () => findings.filter(canReview),
    [findings],
  );
  const initialDecisions = useMemo(() => createDecisions(findings), [findings]);
  const [decisions, setDecisions] = useState<Decisions>(initialDecisions);
  const [isAuditInfoOpen, setIsAuditInfoOpen] = useState(true);
  const [openFindingId, setOpenFindingId] = useState<string | null>(
    reviewableFindings[0]?.findingId ?? null,
  );
  const [previewFile, setPreviewFile] = useState<ReviewAttachment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const submittedRef = useRef(false);
  const mountedRef = useRef(false);
  const allowNavigationRef = useRef(false);
  const decisionsRef = useRef(initialDecisions);
  const approveCount = reviewableFindings.filter(
    (finding) => decisions[finding.findingId] === "APPROVE",
  ).length;
  const returnCount = reviewableFindings.length - approveCount;
  const hasChanges =
    JSON.stringify(decisions) !== JSON.stringify(initialDecisions);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (
        !allowNavigationRef.current &&
        (hasChanges || submittingRef.current)
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  function updateDecision(findingId: string, approved: boolean) {
    if (
      submittingRef.current ||
      submittedRef.current ||
      !reviewableFindings.some((finding) => finding.findingId === findingId)
    )
      return;
    const next: Decisions = {
      ...decisionsRef.current,
      [findingId]: approved ? "APPROVE" : "RETURN",
    };
    decisionsRef.current = next;
    setDecisions(next);
  }

  async function handleBack() {
    if (submittingRef.current) return;
    if (hasChanges && !submittedRef.current) {
      const result = await Swal.fire({
        title: "Leave without submitting?",
        text: "Your review decisions have not been submitted.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Leave Page",
        cancelButtonText: "Continue Review",
        focusCancel: true,
      });
      if (!result.isConfirmed || !mountedRef.current) return;
    }
    allowNavigationRef.current = true;
    if (mountedRef.current) router.push("/audit");
  }

  async function handleSubmitReview() {
    if (
      submittingRef.current ||
      submittedRef.current ||
      !reviewableFindings.length
    )
      return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      assertActor(userId);
      if (!navigator.onLine)
        throw new Error("Connect to the network before submitting the review.");
      const payload = createReviewSubmission(audit, decisionsRef.current);
      const approved = payload.findings.filter(
        (finding) => finding.decision === "APPROVE",
      ).length;
      const returned = payload.findings.length - approved;
      const result = await Swal.fire({
        title: "Submit Improvement Review?",
        text: `${approved} improvement(s) will be approved and ${returned} will be returned. Check every selection before continuing.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Submit Review",
        cancelButtonText: "Check Again",
        focusCancel: true,
      });
      if (!result.isConfirmed || !mountedRef.current) return;
      assertActor(userId);
      if (!navigator.onLine)
        throw new Error(
          "The connection was lost. Your review selections remain on this page.",
        );
      const latest = await getAuditByIdApi(audit.id);
      if (!mountedRef.current) return;
      validateReviewContext(audit, latest);
      assertActor(userId);
      await reviewAuditImprovementApi(
        audit.id,
        createReviewSubmission(latest, decisionsRef.current),
      );
      submittedRef.current = true;
      allowNavigationRef.current = true;
      if (!mountedRef.current) return;
      setIsSubmitted(true);
      await Swal.fire({
        text: "The review was submitted successfully. The audit list will load the latest status from the server.",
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
            : "Unable to submit the review. Your selections remain on this page.";
        setSubmitError(message);
        await Swal.fire({
          title: "Unable to Submit Review",
          text: message,
          icon: "error",
        });
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
    }
  }

  return (
    <>
      <style>{`
        .aldis-review-preview::backdrop { background: rgba(0, 0, 0, 0.55); }
        .aldis-review-switch .custom-control-input:checked ~ .custom-control-label::before { background-color: #218838; border-color: #218838; }
        .aldis-review-switch .custom-control-label { cursor: pointer; }
        .aldis-review-switch .custom-control-input:disabled ~ .custom-control-label { cursor: default; }
      `}</style>

      <PageTitle />
      {!isOnline && (
        <div className="alert alert-warning" role="status">
          You are offline. Your selections remain on this page. Reconnect before
          submitting.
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
      <div className="alert alert-info" role="status">
        Switch off to Return or on to Approve. Review every pending finding
        before submitting.
      </div>

      <div className="row mb-3">
        <div className="col-12">
          <div className="accordion-wrapper">
            <div className="card">
              <div className="card-header d-flex align-items-center">
                <button
                  type="button"
                  className="text-left m-0 p-0 btn btn-link btn-block d-flex align-items-center justify-content-between"
                  aria-expanded={isAuditInfoOpen}
                  aria-controls="review-audit-info"
                  onClick={() => setIsAuditInfoOpen((previous) => !previous)}
                >
                  <span className="card-title m-0">Audit Information</span>
                  <i
                    className={`lnr lnr-chevron-down aldis-accordion-chevron ${isAuditInfoOpen ? "is-open" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
              <div
                id="review-audit-info"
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
              <span className="card-title m-0">Findings</span>
              <span className="badge badge-pill badge-primary">
                {reviewableFindings.length} / {findings.length} Ready for Review
              </span>
            </div>
            <div className="card-body">
              {findings.length === 0 ? (
                <div className="alert alert-success mb-0">
                  No OFI, NC Minor, or NC Major findings require review for this
                  audit.
                </div>
              ) : (
                <div className="aldis-checksheet-accordion">
                  {findings.map((finding, index) => {
                    const improvement = finding.improvement;
                    const isReviewable = canReview(finding);
                    const decision = isReviewable
                      ? decisions[finding.findingId]
                      : improvement?.reviewDecision;
                    const isApproved = decision === "APPROVE";
                    const isOpen = openFindingId === finding.findingId;
                    const category = CATEGORY_CONFIG[finding.category];
                    const isOfi = finding.category === "OFI";
                    const domId = `review-${encodeURIComponent(finding.findingId)}`;
                    const findingNumber = String(index + 1).padStart(2, "0");

                    return (
                      <div
                        key={finding.findingId}
                        className="card aldis-check-item"
                      >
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
                              setOpenFindingId((previous) =>
                                previous === finding.findingId
                                  ? null
                                  : finding.findingId,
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
                                  Finding {findingNumber}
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
                                  className={`badge mr-3 ${statusBadgeClass(!isReviewable ? finding.status : isApproved ? "Approve" : "Return")}`}
                                >
                                  {!isReviewable
                                    ? finding.status
                                    : isApproved
                                      ? "Approve"
                                      : "Return"}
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
                                  {finding.objectiveEvidenceAndFinding || "—"}
                                </InfoField>
                              </div>
                              <div className="col-12 mb-4">
                                <InfoField label="Audit Reference Document">
                                  {finding.referenceDocument || "—"}
                                </InfoField>
                              </div>
                            </div>

                            <h6 className="border-top pt-3 mb-3">
                              Improvement Details
                            </h6>
                            {improvement ? (
                              <>
                                <div className="row">
                                  <div className="col-12 mb-3">
                                    <InfoField label="Completion Date">
                                      {formatDate(improvement.completionDate)}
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
                            ) : (
                              <div className="alert alert-secondary">
                                No submitted improvement is available for this
                                finding.
                              </div>
                            )}

                            <div className="border rounded bg-light p-3 mt-4">
                              <div
                                className="d-flex flex-wrap align-items-center justify-content-between"
                                style={{ gap: "1rem" }}
                              >
                                <div>
                                  <strong>Auditor Decision</strong>
                                  <div
                                    id={`${domId}-decision-help`}
                                    className="small text-muted mt-1"
                                  >
                                    {isReviewable
                                      ? "Switch off: Return. Switch on: Approve. Submit Review to confirm your decision."
                                      : `Finding with status ${finding.status} is read-only and will not be submitted again.`}
                                  </div>
                                </div>
                                <div className="custom-control custom-switch aldis-review-switch">
                                  <input
                                    id={`${domId}-decision`}
                                    name={`reviews[${finding.findingId}]`}
                                    type="checkbox"
                                    role="switch"
                                    className="custom-control-input"
                                    checked={isApproved}
                                    disabled={
                                      !isReviewable ||
                                      isSubmitting ||
                                      isSubmitted
                                    }
                                    aria-label={`Approve improvement for Finding ${findingNumber}`}
                                    aria-describedby={`${domId}-decision-help`}
                                    onChange={(event) =>
                                      updateDecision(
                                        finding.findingId,
                                        event.currentTarget.checked,
                                      )
                                    }
                                  />
                                  <label
                                    className={`custom-control-label font-weight-bold ${!isReviewable ? "text-muted" : isApproved ? "text-success" : "text-warning"}`}
                                    htmlFor={`${domId}-decision`}
                                  >
                                    {!isReviewable
                                      ? finding.status
                                      : isApproved
                                        ? "Approve"
                                        : "Return"}
                                  </label>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div
              className="card-footer d-flex flex-wrap align-items-center justify-content-between"
              style={{ gap: "1rem" }}
            >
              <div aria-live="polite">
                <div className="mb-1">
                  <span className="text-success mr-3">
                    <i
                      className="lnr-checkmark-circle mr-1"
                      aria-hidden="true"
                    />
                    {approveCount} Approve
                  </span>
                  <span className="text-warning">
                    <i className="lnr-undo mr-1" aria-hidden="true" />
                    {returnCount} Return
                  </span>
                </div>
                <small className={isSubmitted ? "text-success" : "text-muted"}>
                  {isSubmitted
                    ? "Review submitted successfully."
                    : !reviewableFindings.length
                      ? "No submitted improvements are ready for review."
                      : "Decisions are applied after you submit the review."}
                </small>
              </div>
              <div
                className="d-flex align-items-center"
                style={{ gap: "0.5rem" }}
              >
                <button
                  type="button"
                  className="btn-hover-shine btn btn-secondary"
                  disabled={isSubmitting}
                  onClick={handleBack}
                >
                  Back
                </button>
                {reviewableFindings.length > 0 && (
                  <button
                    type="button"
                    className="btn-hover-shine btn btn-primary"
                    disabled={isSubmitting || isSubmitted || !isOnline}
                    onClick={handleSubmitReview}
                  >
                    {isSubmitting && (
                      <span
                        className="spinner-border spinner-border-sm mr-2"
                        aria-hidden="true"
                      />
                    )}
                    {isSubmitting
                      ? "Please wait..."
                      : isSubmitted
                        ? "Review Submitted"
                        : "Submit Review"}
                  </button>
                )}
              </div>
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

export default function ReviewImprovementClient() {
  return (
    <>
      <UiStandards />
      <ReviewImprovementClientContent />
    </>
  );
}
