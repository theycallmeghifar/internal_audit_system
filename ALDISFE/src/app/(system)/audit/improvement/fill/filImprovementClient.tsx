"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Swal from "sweetalert2";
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
  OFI: { label: "OFI", badge: "badge-info" },
  NC_MINOR: { label: "NC Minor", badge: "badge-warning" },
  NC_MAJOR: { label: "NC Major", badge: "badge-danger" },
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
      "ID audit tidak valid. Buka improvement melalui daftar audit.",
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
        `Kategori Check ${item.checkNumber} tidak sesuai untuk improvement.`,
      );
    return { ...item, category: item.category };
  });
}

function getImprovementRestriction(audit: AuditDetail): string | null {
  if (normalizedStatus(audit.status) !== "open")
    return "Improvement hanya dapat dikirim ketika audit berstatus Open.";
  if (!audit.permissions.canFillImprovement)
    return "Anda tidak memiliki izin untuk mengisi improvement audit ini.";
  return getRequiredFindings(audit).length
    ? null
    : "Tidak ada finding yang menunggu improvement.";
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
    throw new Error("Data audit yang dimuat tidak sesuai.");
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
      "Data finding berubah di server. Draft Anda dipertahankan. Buka ulang halaman dan periksa data terbaru sebelum submit.",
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
    issues.push("1–3 file PDF/gambar yang valid, maksimal 5 MB per file");
  if (!isId(finding.picId) || !finding.dueDate || !isValidDate(finding.dueDate))
    issues.push("penugasan PIC dan due date dari audit");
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
    throw new Error("ID finding audit terduplikasi.");
  const formData = new FormData();
  const findings: AuditImprovementFindingData[] = required.map(
    (finding, index) => {
      const draft = drafts[String(finding.id)];
      if (!draft)
        throw new Error(
          `Draft untuk Check ${finding.checkNumber} belum tersedia.`,
        );
      const issues = getDraftIssues(draft, finding);
      if (issues.length)
        throw new Error(
          `Lengkapi Check ${finding.checkNumber}: ${issues.join(", ")}.`,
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
      `"${invalid.file.name}" tidak dapat ditambahkan. Gunakan PDF, JPG/JPEG, PNG, WEBP, atau GIF, tidak kosong dan maksimal 5 MB.`,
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
      "Maksimal 3 file per finding. Hapus file lain terlebih dahulu.",
    );
  return {
    attachments: [...current, ...unique],
    notice:
      unique.length !== selected.length
        ? "File duplikat tidak ditambahkan."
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
        "Draft lokal tidak sesuai dengan pengguna atau audit ini dan tidak dipulihkan.",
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
      ? `${ignoredCount} finding pada draft lama sudah tidak menunggu improvement dan tidak dimasukkan ke submission ini.`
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
      reject(open.error ?? new Error("Penyimpanan draft tidak dapat dibuka."));
    open.onblocked = () => {
      blocked = true;
      reject(new Error("Penyimpanan draft diblokir oleh tab lain."));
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
              new Error("Penyimpanan draft dibatalkan."),
          );
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ??
              request.error ??
              new Error("Penyimpanan draft gagal."),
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
      "Sesi pengguna berubah. Buka kembali audit dari akun yang sesuai.",
    );
}
function formatDate(value: string | null): string {
  return value && isValidDate(value)
    ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";
}
function formatFileSize(size: number): string {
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
    <div>
      <small className="text-muted d-block mb-1">{label}</small>
      <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {children}
      </div>
    </div>
  );
}

function LocalAttachmentRow({
  attachment,
  disabled,
  onRemove,
}: {
  attachment: DraftAttachment;
  disabled: boolean;
  onRemove: () => void;
}) {
  const previewRef = useRef<{ file: File; url: string } | null>(null);
  const file = attachment.file;
  useEffect(
    () => () => {
      const preview = previewRef.current;
      if (preview?.file === file) {
        URL.revokeObjectURL(preview.url);
        previewRef.current = null;
      }
    },
    [file],
  );

  function previewFile() {
    if (!isAllowedFile(file)) return;
    if (previewRef.current?.file !== file) {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current.url);
      const blob = file.type
        ? file
        : new Blob([file], {
            type: FILE_TYPES[
              file.name.split(".").pop()?.toLowerCase() ?? ""
            ]?.[0],
          });
      previewRef.current = { file, url: URL.createObjectURL(blob) };
    }
    const url = previewRef.current?.url;
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <li
      className="list-group-item d-flex flex-wrap align-items-center justify-content-between"
      style={{ gap: ".5rem" }}
    >
      <span style={{ overflowWrap: "anywhere" }}>
        {file.name}{" "}
        <small className="text-muted">({formatFileSize(file.size)})</small>
        {attachment.sourceId !== null && (
          <small className="text-info ml-2">
            File lama akan diunggah ulang
          </small>
        )}
        {!isAllowedFile(file) && (
          <small className="text-danger d-block">
            Format atau ukuran file tidak valid. Hapus dan pilih file pengganti.
          </small>
        )}
      </span>
      <span>
        <button
          type="button"
          className="btn btn-sm btn-outline-primary mr-2"
          onClick={previewFile}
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

export default function FillImprovementClient() {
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
          {error instanceof Error ? error.message : "ID audit tidak valid."}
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
          Memuat sesi pengguna...
        </div>
      </>
    );
  if (userId === null)
    return (
      <>
        <PageTitle />
        <div className="alert alert-warning" role="alert">
          Sesi tidak tersedia. Silakan masuk kembali.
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
          throw new Error("Data audit yang dimuat tidak sesuai.");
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
              "Draft lokal tidak dapat dibaca. Anda tetap dapat mengisi dan mengirim improvement selama halaman ini terbuka.",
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
              : "Gagal memuat improvement audit.",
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
          Memuat improvement audit...
        </div>
      </>
    );
  return <ImprovementForm {...loaded} userId={userId} />;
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
  const isOnline = useSyncExternalStore(
    subscribeConnection,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const [drafts, setDrafts] = useState<Drafts>(() => createDrafts(required));
  const [recoveryPending, setRecoveryPending] = useState(Boolean(candidate));
  const [isChoosingRecovery, setIsChoosingRecovery] = useState(false);
  const [isAuditInfoOpen, setIsAuditInfoOpen] = useState(true);
  const [openFindingId, setOpenFindingId] = useState<number | null>(
    required[0]?.id ?? null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [attachmentErrors, setAttachmentErrors] = useState<
    Record<string, string>
  >({});
  const [loadingAttachments, setLoadingAttachments] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const draftsRef = useRef(drafts);
  const revisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);
  const resolvedRef = useRef(!candidate);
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
          "Draft dan file belum tersimpan di perangkat. Coba simpan kembali sebelum meninggalkan halaman.",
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
          title: "Data server telah berubah",
          text: "Draft lokal memiliki perubahan pada finding yang juga berubah di server. Pulihkan lalu periksa kembali setiap isian dan file sebelum submit.",
          icon: "warning",
          showCancelButton: true,
          confirmButtonText: "Pulihkan Draft",
          cancelButtonText: "Batal",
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
          "Draft lama belum dapat dihapus dari perangkat. Coba lagi atau pilih Pulihkan Draft.",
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
            : "File tidak dapat ditambahkan.",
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
              : "File lama gagal diambil. Pilih file dari perangkat Anda.",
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
    ? "Pilih pemulihan draft terlebih dahulu."
    : isSubmitting
      ? "Submission sedang diproses."
      : isSubmitted
        ? "Improvement sudah terkirim."
        : !isOnline
          ? "Hubungkan jaringan sebelum submit."
          : loadingAttachments.length
            ? "Tunggu pengambilan file lama selesai."
            : readyCount !== required.length
              ? "Lengkapi isian dan 1–3 file valid pada semua finding yang menunggu improvement."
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
          title: "Keluar tanpa menyimpan?",
          text: "Perubahan terakhir dan file belum tersimpan di perangkat.",
          icon: "warning",
          showCancelButton: true,
          confirmButtonText: "Keluar",
          cancelButtonText: "Tetap di Halaman",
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
        text: "Seluruh finding yang menunggu improvement akan dikirim untuk review. Lampiran lama pada finding tersebut akan diganti oleh file yang dipilih di form ini.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Submit",
        cancelButtonText: "Periksa Kembali",
      });
      if (!result.isConfirmed || !mountedRef.current) return;
      await persistDraft().catch(() => undefined);
      assertActor(userId);
      if (!navigator.onLine)
        throw new Error(
          "Jaringan terputus. Draft tetap tersedia di perangkat.",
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
        title: "Improvement berhasil dikirim",
        text: cleanupWarning
          ? "Data sudah dikirim untuk review. Salinan draft lokal belum dapat dihapus dan akan diperiksa saat halaman dibuka kembali."
          : "Data dan lampiran telah dikirim untuk review.",
        icon: "success",
        confirmButtonText: "Kembali ke Audit",
      });
      if (mountedRef.current) router.push("/audit");
    } catch (error) {
      if (mountedRef.current) {
        const message =
          error instanceof Error
            ? error.message
            : "Gagal mengirim improvement. Draft tetap tersedia di perangkat.";
        setSubmitError(message);
        await Swal.fire({
          title: "Improvement gagal dikirim",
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
        <small className="text-muted d-block mb-2">Lampiran sebelumnya</small>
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
                  <a
                    className="btn btn-sm btn-outline-primary mr-2"
                    href={getAuditAttachmentUrl(attachment.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Preview
                  </a>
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
                        ? "Mengambil..."
                        : selected
                          ? "Sudah Dipilih"
                          : "Gunakan Lagi"}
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
      <div className="row mb-3">
        <div className="col-12">
          <div className="accordion-wrapper">
            <div className="card">
              <div className="card-header">
                <button
                  type="button"
                  className="btn btn-link btn-block text-left p-0 d-flex justify-content-between align-items-center"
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
                        {audit.auditTime.slice(0, 5)}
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
              Simpan Ulang
            </button>
          )}
        </div>
      )}
      {recoveryPending && candidate && (
        <div className="alert alert-warning" role="alert">
          <strong>Draft lokal ditemukan</strong>
          <p className="mb-2">
            Tersimpan{" "}
            {new Date(candidate.snapshot.savedAt).toLocaleString("id-ID")}.{" "}
            {candidate.changedIds.length} finding memiliki isian atau file
            lokal.{" "}
            {candidate.conflictIds.length > 0 &&
              `${candidate.conflictIds.length} finding juga berubah di server; periksa kembali setelah pemulihan.`}
          </p>
          <ul>
            {candidate.changedIds.map((id) => (
              <li key={id}>
                Check{" "}
                {required.find((finding) => finding.id === id)?.checkNumber}:{" "}
                {candidate.drafts[String(id)].attachments
                  .map((item) => item.file.name)
                  .join(", ") || "Perubahan isian"}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-primary btn-sm mr-2"
            disabled={isChoosingRecovery}
            onClick={() => void chooseRecovery(true)}
          >
            Pulihkan Draft
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={isChoosingRecovery}
            onClick={() => void chooseRecovery(false)}
          >
            Gunakan Data Server
          </button>
        </div>
      )}
      {!isOnline && (
        <div className="alert alert-warning" role="status">
          Anda sedang offline. Isian dan file dapat disimpan di perangkat, lalu
          dikirim setelah jaringan tersambung.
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
      <div className="main-card mb-3 card">
        <div className="card-header d-flex justify-content-between">
          <span>Audit Findings &amp; Improvements</span>
          <span className="badge badge-info">
            {readyCount}/{required.length} Ready to Submit
          </span>
        </div>
        <div className="card-body">
          <p className="text-muted">
            Lengkapi semua finding berstatus ImprovementRequired. File: PDF,
            JPG/JPEG, PNG, WEBP, GIF; 1–3 file per finding, maksimal 5 MB per
            file. Lampiran lama akan diganti. Pilih Gunakan Lagi jika file lama
            tetap diperlukan.
          </p>
          <div className="accordion-wrapper aldis-checksheet-accordion">
            {audit.checksheetItems
              .filter((item) => isFindingCategory(item.category))
              .map((finding) => {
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
                return (
                  <div key={finding.id} className="card aldis-check-item">
                    <div
                      className="card-header aldis-check-header"
                      style={{ height: "auto", minHeight: "3.5rem" }}
                    >
                      <button
                        type="button"
                        id={`${domId}-heading`}
                        className="btn btn-link btn-block text-left p-0 aldis-check-toggle"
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
                          <span>
                            <span className="aldis-check-number mr-3">
                              Check{" "}
                              {String(finding.checkNumber).padStart(2, "0")}
                            </span>
                            <span className={`badge ${category.badge}`}>
                              {category.label}
                            </span>
                          </span>
                          <span>
                            <span
                              className={`badge mr-3 ${editable ? (issues.length ? "badge-warning" : "badge-success") : "badge-secondary"}`}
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
                            <InfoField label="PIC">
                              {finding.picName || "Not assigned"}
                            </InfoField>
                          </div>
                          <div className="col-md-4 mb-3">
                            <InfoField label="Due Date">
                              {formatDate(finding.dueDate)}
                            </InfoField>
                          </div>
                          <div className="col-md-4 mb-3">
                            <InfoField label="Standard Reference">
                              {finding.standardReference || "-"}
                            </InfoField>
                          </div>
                          <div className="col-md-6 mb-3">
                            <InfoField label="Area / Department / Process">
                              {finding.areaDepartmentProcess || "-"}
                            </InfoField>
                          </div>
                          <div className="col-md-6 mb-3">
                            <InfoField label="Audit Reference Document">
                              {finding.referenceDocument || "-"}
                            </InfoField>
                          </div>
                          <div className="col-12 mb-3">
                            <InfoField label="Audit Question">
                              {finding.question}
                            </InfoField>
                          </div>
                          <div className="col-12 mb-4">
                            <InfoField
                              label={
                                isOfi
                                  ? "Opportunity for Improvement"
                                  : "Details of Non-Conformity"
                              }
                            >
                              {finding.objectiveEvidenceAndFinding || "-"}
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
                              <div className="form-group">
                                <label htmlFor={`${domId}-date`}>
                                  Completion Date{" "}
                                  <span className="text-danger">*</span>
                                </label>
                                <input
                                  id={`${domId}-date`}
                                  type="date"
                                  className="form-control"
                                  required
                                  value={draft.completionDate}
                                  onChange={(event) =>
                                    updateDraft(finding.id, {
                                      completionDate: event.target.value,
                                    })
                                  }
                                />
                              </div>
                              <div className="form-group">
                                <label htmlFor={`${domId}-analysis`}>
                                  {isOfi
                                    ? "Improvement Rationale"
                                    : "Cause Analysis"}{" "}
                                  <span className="text-danger">*</span>
                                </label>
                                <textarea
                                  id={`${domId}-analysis`}
                                  className="form-control"
                                  rows={4}
                                  required
                                  value={draft.causeAnalysis}
                                  onChange={(event) =>
                                    updateDraft(finding.id, {
                                      causeAnalysis: event.target.value,
                                    })
                                  }
                                />
                              </div>
                              <div className="form-group">
                                <label htmlFor={`${domId}-action`}>
                                  {isOfi
                                    ? "Improvement Action"
                                    : "Corrective Action"}{" "}
                                  <span className="text-danger">*</span>
                                </label>
                                <textarea
                                  id={`${domId}-action`}
                                  className="form-control"
                                  rows={4}
                                  required
                                  value={draft.correctiveAction}
                                  onChange={(event) =>
                                    updateDraft(finding.id, {
                                      correctiveAction: event.target.value,
                                    })
                                  }
                                />
                              </div>
                            </fieldset>
                            {renderServerAttachments(finding, true)}
                            <div className="form-group">
                              <label htmlFor={`${domId}-files`}>
                                Files to Upload{" "}
                                <span className="text-danger">*</span> (
                                {draft.attachments.length}/3)
                              </label>
                              <input
                                id={`${domId}-files`}
                                type="file"
                                className="form-control-file"
                                accept={FILE_ACCEPT}
                                multiple
                                disabled={disabled}
                                onChange={(event) => {
                                  const files = Array.from(
                                    event.target.files ?? [],
                                  );
                                  event.target.value = "";
                                  addAttachments(
                                    finding.id,
                                    files.map((file) => ({
                                      file,
                                      sourceId: null,
                                    })),
                                  );
                                }}
                              />
                              <small className="text-muted d-block mt-1">
                                File lama hanya disertakan setelah Anda memilih
                                Gunakan Lagi.
                              </small>
                            </div>
                            {attachmentErrors[String(finding.id)] && (
                              <div className="alert alert-warning" role="alert">
                                {attachmentErrors[String(finding.id)]}
                              </div>
                            )}
                            <ul className="list-group mb-3">
                              {draft.attachments.map((attachment) => (
                                <LocalAttachmentRow
                                  key={attachmentKey(attachment)}
                                  attachment={attachment}
                                  disabled={disabled}
                                  onRemove={() => {
                                    const current =
                                      draftsRef.current[String(finding.id)];
                                    updateDraft(finding.id, {
                                      attachments: current.attachments.filter(
                                        (item) =>
                                          attachmentKey(item) !==
                                          attachmentKey(attachment),
                                      ),
                                    });
                                    setAttachmentErrors((previous) => ({
                                      ...previous,
                                      [String(finding.id)]: "",
                                    }));
                                  }}
                                />
                              ))}
                            </ul>
                            {issues.length > 0 && (
                              <small className="text-muted">
                                Belum lengkap: {issues.join(", ")}.
                              </small>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="alert alert-info">
                              Finding berstatus {finding.status} hanya
                              ditampilkan dan tidak dikirim ulang.
                            </div>
                            <div className="row">
                              <div className="col-md-4 mb-3">
                                <InfoField label="Completion Date">
                                  {formatDate(
                                    finding.improvement?.completionDate ?? null,
                                  )}
                                </InfoField>
                              </div>
                              <div className="col-md-8 mb-3">
                                <InfoField label="Review Decision">
                                  {finding.improvement?.reviewDecision || "-"}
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
                                  {finding.improvement?.causeAnalysis || "-"}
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
                                  {finding.improvement?.correctiveAction || "-"}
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
          className="card-footer d-flex flex-wrap justify-content-between align-items-center"
          style={{ gap: ".75rem" }}
        >
          <div
            role="status"
            aria-live="polite"
            className={saveStatus === "error" ? "text-danger" : "text-muted"}
          >
            {isSubmitted
              ? "Improvement sudah dikirim ke server."
              : recoveryPending
                ? "Pilih pemulihan draft terlebih dahulu."
                : saveStatus === "pending" || saveStatus === "saving"
                  ? "Menyimpan draft di perangkat..."
                  : saveStatus === "error"
                    ? "Draft belum tersimpan di perangkat."
                    : saveStatus === "saved"
                      ? `Draft tersimpan di perangkat${lastSavedAt ? ` (${new Date(lastSavedAt).toLocaleTimeString("id-ID")})` : ""}; belum dikirim.`
                      : "Draft otomatis disimpan di perangkat; belum dikirim."}
          </div>
          <div>
            <button
              type="button"
              className="btn btn-secondary mr-2"
              disabled={isSubmitting}
              onClick={() => void handleBack()}
            >
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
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
    </>
  );
}
