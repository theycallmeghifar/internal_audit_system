"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Swal from "sweetalert2";
import { getAuditByIdApi, saveAuditChecksheetApi, submitAuditChecksheetApi, type AuditDetail, type AuditChecksheetItemData } from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type CheckCategory = "OK" | "OFI" | "NC_MINOR" | "NC_MAJOR" | "";
type ChecksheetRow = {
  id: number;
  checkNumber: number;
  standardReference: string;
  question: string;
  objectiveEvidenceAndFinding: string;
  category: CheckCategory;
  areaDepartmentProcess: string;
  referenceDocument: string;
  picId: string;
  dueDate: string;
};
type SyncStatus = "saved" | "pending" | "saving" | "offline" | "error";
type RecoverySource = { id: number; standardReference: string; question: string };
type RecoverySnapshot = {
  version: 2;
  userId: number;
  auditId: number;
  savedAt: string;
  source: RecoverySource[];
  baseItems: AuditChecksheetItemData[];
  pendingItems: AuditChecksheetItemData[];
  items: AuditChecksheetItemData[];
};
type RecoveryChange = { id: number; field: AnswerField; server: string | number | null; local: string | number | null; conflict: boolean };
type RecoveryPlan = { items: AuditChecksheetItemData[]; changes: RecoveryChange[]; conflicts: number };
type RecoveryCandidate = { raw: string; snapshot: RecoverySnapshot; plan: RecoveryPlan };
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type JQuerySelect = (element: Element) => { trigger: (event: string) => unknown };
type Select2Window = Window & { jQuery?: JQuerySelect; $?: JQuerySelect };

const AUTOSAVE_DELAY = 1200;
const CATEGORIES: CheckCategory[] = ["", "OK", "OFI", "NC_MINOR", "NC_MAJOR"];
const ANSWER_FIELDS = ["objectiveEvidenceAndFinding", "category", "areaDepartmentProcess", "referenceDocument", "picId", "dueDate"] as const;
type AnswerField = (typeof ANSWER_FIELDS)[number];
const FIELD_LABELS: Record<AnswerField, string> = {
  objectiveEvidenceAndFinding: "Objective Evidence & Finding", category: "Category", areaDepartmentProcess: "Area / Department / Process",
  referenceDocument: "Reference Document", picId: "PIC", dueDate: "Due Date",
};

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function parseAuditId(values: string[]): number {
  if (values.length !== 1 || !/^[1-9]\d*$/.test(values[0]) || !isId(Number(values[0]))) throw new Error("ID audit tidak valid. Buka audit melalui daftar audit.");
  return Number(values[0]);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function requiresFollowUp(category: string): boolean {
  return category === "OFI" || category === "NC_MINOR" || category === "NC_MAJOR";
}

function parseCategory(value: string | null): CheckCategory {
  if (value === null || value === "") return "";
  const category = CATEGORIES.find((item) => item === value);
  if (category === undefined) throw new Error(`Kategori checksheet tidak dikenal: ${value}.`);
  return category;
}

function normalizeRow(row: ChecksheetRow): ChecksheetRow {
  return requiresFollowUp(row.category) ? row : { ...row, picId: "", dueDate: "" };
}

function getServerRows(audit: AuditDetail): ChecksheetRow[] {
  return audit.checksheetItems.map((item) => normalizeRow({
    id: item.id, checkNumber: item.checkNumber, standardReference: item.standardReference, question: item.question,
    objectiveEvidenceAndFinding: item.objectiveEvidenceAndFinding ?? "", category: parseCategory(item.category),
    areaDepartmentProcess: item.areaDepartmentProcess ?? "", referenceDocument: item.referenceDocument ?? "",
    picId: item.picId === null ? "" : String(item.picId), dueDate: item.dueDate ?? "",
  }));
}

function toRequestItems(rows: ChecksheetRow[]): AuditChecksheetItemData[] {
  return rows.map((row) => {
    const followUp = requiresFollowUp(row.category);
    const picId = followUp && row.picId ? Number(row.picId) : null;
    if (picId !== null && (!/^[1-9]\d*$/.test(row.picId) || !isId(picId))) throw new Error("PIC tidak valid.");
    const dueDate = followUp && row.dueDate ? row.dueDate : null;
    if (dueDate !== null && !isValidDate(dueDate)) throw new Error("Due date tidak valid.");
    return {
      id: row.id, objectiveEvidenceAndFinding: row.objectiveEvidenceAndFinding.trim(), category: row.category,
      areaDepartmentProcess: row.areaDepartmentProcess.trim(), referenceDocument: row.referenceDocument.trim(), picId, dueDate,
    };
  });
}

function applyRequestItems(rows: ChecksheetRow[], items: AuditChecksheetItemData[]): ChecksheetRow[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return rows.map((row) => {
    const item = byId.get(row.id);
    return item ? normalizeRow({ ...row, ...item, category: parseCategory(item.category), picId: item.picId === null ? "" : String(item.picId), dueDate: item.dueDate ?? "" }) : row;
  });
}

function itemFingerprint(item: AuditChecksheetItemData): string {
  return JSON.stringify([item.id, ...ANSWER_FIELDS.map((field) => item[field])]);
}

function itemsFingerprint(items: AuditChecksheetItemData[]): string {
  return JSON.stringify([...items].sort((a, b) => a.id - b.id).map(itemFingerprint));
}

function getDirtyItems(current: AuditChecksheetItemData[], baseline: AuditChecksheetItemData[], pending: AuditChecksheetItemData[]): AuditChecksheetItemData[] {
  const baseById = new Map(baseline.map((item) => [item.id, itemFingerprint(item)]));
  const pendingById = new Map(pending.map((item) => [item.id, itemFingerprint(item)]));
  return current.filter((item) => itemFingerprint(item) !== baseById.get(item.id)
    || (pendingById.has(item.id) && itemFingerprint(item) !== pendingById.get(item.id)));
}

function getRowIssues(row: ChecksheetRow, audit: AuditDetail): string[] {
  const issues: string[] = [];
  if (!row.objectiveEvidenceAndFinding.trim()) issues.push("Objective Evidence & Finding");
  if (!row.category) issues.push("Category");
  if (!row.areaDepartmentProcess.trim()) issues.push("Area / Department / Process");
  if (!row.referenceDocument.trim()) issues.push("Reference Document");
  if (requiresFollowUp(row.category)) {
    if (!row.picId || !audit.auditees.some((person) => String(person.id) === row.picId)) issues.push("PIC dari auditee audit");
    if (!isValidDate(row.dueDate)) issues.push("Due Date");
  }
  return issues;
}

function getCheckStatus(row: ChecksheetRow, audit: AuditDetail): string {
  if (getRowIssues(row, audit).length === 0) return "Completed";
  return ANSWER_FIELDS.some((field) => String(row[field] ?? "").trim()) ? "In Progress" : "Not Answered";
}

function getFillRestriction(audit: AuditDetail): string | null {
  if (!audit.isStarted) return audit.permissions.canStart ? "Audit belum dimulai. Gunakan Start Audit pada daftar audit." : "Anda belum dapat memulai atau mengisi audit ini.";
  if (audit.status.trim().toLowerCase() !== "not yet started" || !audit.permissions.canFillAudit) return "Anda tidak dapat mengisi checksheet pada status atau penugasan audit ini.";
  return audit.checksheetItems.length ? null : "Audit belum memiliki pertanyaan checksheet.";
}

function recoveryKey(userId: number, auditId: number): string {
  return `aldis-fill-audit-recovery:v2:${userId}:${auditId}`;
}

function sourceFingerprint(source: RecoverySource[]): string {
  return JSON.stringify([...source].sort((a, b) => a.id - b.id).map((row) => [row.id, row.standardReference, row.question]));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRequestItem(value: unknown): value is AuditChecksheetItemData {
  if (!isRecord(value) || !isId(value.id)) return false;
  if (["objectiveEvidenceAndFinding", "category", "areaDepartmentProcess", "referenceDocument"].some((key) => typeof value[key] !== "string")) return false;
  if (!CATEGORIES.some((category) => category === value.category)) return false;
  if (value.picId !== null && !isId(value.picId)) return false;
  if (value.dueDate !== null && (typeof value.dueDate !== "string" || !isValidDate(value.dueDate))) return false;
  return requiresFollowUp(String(value.category)) || (value.picId === null && value.dueDate === null);
}

function isRecoverySource(value: unknown): value is RecoverySource {
  return isRecord(value) && isId(value.id) && typeof value.standardReference === "string" && typeof value.question === "string";
}

function isRecoverySnapshot(value: unknown, userId: number, auditId: number, rows: ChecksheetRow[]): value is RecoverySnapshot {
  if (!isRecord(value) || value.version !== 2 || value.userId !== userId || value.auditId !== auditId) return false;
  if (typeof value.savedAt !== "string" || Number.isNaN(Date.parse(value.savedAt))) return false;
  if (!Array.isArray(value.source) || !value.source.every(isRecoverySource) || sourceFingerprint(value.source) !== sourceFingerprint(rows)) return false;
  const expectedIds = rows.map((row) => row.id).sort((a, b) => a - b);
  for (const items of [value.baseItems, value.items]) {
    if (!Array.isArray(items) || !items.every(isRequestItem)) return false;
    if (JSON.stringify(items.map((item) => item.id).sort((a, b) => a - b)) !== JSON.stringify(expectedIds)) return false;
  }
  return Array.isArray(value.pendingItems) && value.pendingItems.every(isRequestItem)
    && new Set(value.pendingItems.map((item) => item.id)).size === value.pendingItems.length
    && value.pendingItems.every((item) => expectedIds.includes(item.id));
}

function buildRecoveryPlan(serverItems: AuditChecksheetItemData[], snapshot: RecoverySnapshot): RecoveryPlan {
  const baseById = new Map(snapshot.baseItems.map((item) => [item.id, item]));
  const localById = new Map(snapshot.items.map((item) => [item.id, item]));
  const pendingById = new Map(snapshot.pendingItems.map((item) => [item.id, item]));
  const changes: RecoveryChange[] = [];
  const items = serverItems.map((server) => {
    const base = baseById.get(server.id);
    const local = localById.get(server.id);
    const pending = pendingById.get(server.id);
    if (!base || !local) throw new Error("Draft lokal tidak sesuai dengan checksheet audit.");
    const merged = { ...server };
    const followUpFields: AnswerField[] = ["category", "picId", "dueDate"];
    const restoreFollowUpGroup = server.category !== local.category && followUpFields.some((field) => local[field] !== base[field] || (pending !== undefined && local[field] !== pending[field]));
    for (const field of ANSWER_FIELDS) {
      const localChanged = local[field] !== base[field] || (pending !== undefined && local[field] !== pending[field]) || (restoreFollowUpGroup && followUpFields.includes(field));
      if (!localChanged || local[field] === server[field]) continue;
      const conflict = server[field] !== base[field] && (pending === undefined || server[field] !== pending[field]);
      changes.push({ id: server.id, field, server: server[field], local: local[field], conflict });
      Object.assign(merged, { [field]: local[field] });
    }
    return merged;
  });
  return { items, changes, conflicts: changes.filter((change) => change.conflict).length };
}

function readRecovery(storage: StorageAccess, key: string, userId: number, auditId: number, rows: ChecksheetRow[]): { candidate: RecoveryCandidate | null; notice: string | null } {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { candidate: null, notice: null };
    const snapshot: unknown = JSON.parse(raw);
    if (!isRecoverySnapshot(snapshot, userId, auditId, rows)) return { candidate: null, notice: "Draft lokal tidak cocok dengan pertanyaan atau pengguna audit ini dan tidak dipulihkan." };
    const plan = buildRecoveryPlan(toRequestItems(rows), snapshot);
    if (!plan.changes.length) {
      if (storage.getItem(key) === raw) storage.removeItem(key);
      return { candidate: null, notice: null };
    }
    return { candidate: { raw, snapshot, plan }, notice: null };
  } catch {
    return { candidate: null, notice: "Draft lokal tidak dapat dibaca. Perubahan tetap dapat dikirim ke server, tetapi pemulihan pada perangkat ini belum tersedia." };
  }
}

function clearMatchingRecovery(storage: StorageAccess, key: string, items: AuditChecksheetItemData[]): void {
  const raw = storage.getItem(key);
  if (!raw) return;
  const snapshot: unknown = JSON.parse(raw);
  if (isRecord(snapshot) && Array.isArray(snapshot.items) && snapshot.items.every(isRequestItem)
    && itemsFingerprint(snapshot.items) === itemsFingerprint(items) && storage.getItem(key) === raw) storage.removeItem(key);
}

type AutosaveConfig = {
  getCurrent: () => AuditChecksheetItemData[];
  getBaseline: () => AuditChecksheetItemData[];
  getPending: () => AuditChecksheetItemData[];
  canSave: () => boolean;
  isOnline: () => boolean;
  save: (items: AuditChecksheetItemData[]) => Promise<unknown>;
  onSaving: (items: AuditChecksheetItemData[]) => void;
  onSaved: (items: AuditChecksheetItemData[]) => void;
  onError: (error: unknown) => void;
};

class ChecksheetSaveQueue {
  private config: AutosaveConfig;
  private tail: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private paused = false;
  private closed = false;
  private running = false;

  constructor(config: AutosaveConfig) { this.config = config; }

  get isRunning(): boolean { return this.running; }

  schedule(): void {
    this.clearTimer();
    if (this.closed || this.paused || !this.config.canSave() || !this.config.isOnline()) return;
    if (!getDirtyItems(this.config.getCurrent(), this.config.getBaseline(), this.config.getPending()).length) return;
    this.timer = setTimeout(() => { this.timer = undefined; void this.flush().catch(() => undefined); }, AUTOSAVE_DELAY);
  }

  flush(): Promise<void> {
    this.clearTimer();
    if (this.closed || this.paused) return Promise.resolve();
    const task = this.tail.catch(() => undefined).then(async () => {
      if (this.closed || this.paused || !this.config.canSave()) return;
      const items = getDirtyItems(this.config.getCurrent(), this.config.getBaseline(), this.config.getPending());
      if (!items.length) return;
      try {
        if (!this.config.isOnline()) throw new Error("Koneksi terputus. Sambungkan kembali untuk menyimpan ke server.");
        this.running = true;
        this.config.onSaving(items);
        await this.config.save(items);
        if (!this.closed) this.config.onSaved(items);
      } catch (error) {
        if (!this.closed) this.config.onError(error);
        throw error;
      } finally {
        this.running = false;
      }
    });
    this.tail = task;
    return task;
  }

  pause(): void { this.paused = true; this.clearTimer(); }
  async drain(): Promise<void> { await this.tail.catch(() => undefined); }
  resume(): void { if (!this.closed) { this.paused = false; this.schedule(); } }
  close(): void { this.closed = true; this.paused = true; this.clearTimer(); }
  private clearTimer(): void { clearTimeout(this.timer); this.timer = undefined; }
}

function subscribeSession(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function getSessionUserId(): number | null {
  const id = getAuthUser()?.id;
  return isId(id) ? id : null;
}

function getServerUserId(): undefined { return undefined; }
function getOnlineSnapshot(): boolean { return navigator.onLine; }
function getServerOnlineSnapshot(): boolean { return true; }

function subscribeConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => { window.removeEventListener("online", onChange); window.removeEventListener("offline", onChange); };
}

function assertActor(userId: number): void {
  if (getSessionUserId() !== userId) throw new Error("Sesi pengguna berubah. Buka kembali audit dari akun yang sesuai.");
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

function PageTitle() {
  return (
    <div className="app-page-title">
      <div className="page-title-wrapper"><div className="page-title-heading">
        <div className="page-title-icon"><i className="pe-7s-copy-file icon-gradient bg-malibu-beach" /></div>
        <div>Fill Audit</div>
      </div></div>
    </div>
  );
}

function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="aldis-check-context"><div className="aldis-check-context-label text-muted small mb-1">{label}</div><div className="aldis-check-context-value" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</div></div>;
}

export default function FillAuditClient() {
  const searchParams = useSearchParams();
  const userId = useSyncExternalStore<number | null | undefined>(subscribeSession, getSessionUserId, getServerUserId);
  let auditId: number;
  try {
    auditId = parseAuditId(searchParams.getAll("id"));
  } catch (error) {
    return <><PageTitle /><div className="alert alert-danger" role="alert">{error instanceof Error ? error.message : "ID audit tidak valid."}</div><Link href="/audit" className="btn btn-secondary">Back to Audit</Link></>;
  }
  if (userId === undefined) return <><PageTitle /><div className="text-center py-5" role="status">Memuat sesi pengguna...</div></>;
  if (userId === null) return <><PageTitle /><div className="alert alert-warning" role="alert">Sesi pengguna belum tersedia. Pastikan Anda sudah login.</div></>;
  return <AuditLoader key={`${userId}:${auditId}`} userId={userId} auditId={auditId} />;
}

type LoadedAudit = { audit: AuditDetail; rows: ChecksheetRow[]; candidate: RecoveryCandidate | null; notice: string | null };

function AuditLoader({ userId, auditId }: { userId: number; auditId: number }) {
  const [loaded, setLoaded] = useState<LoadedAudit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getAuditByIdApi(auditId, controller.signal)
      .then((audit) => {
        if (!active) return;
        assertActor(userId);
        const restriction = getFillRestriction(audit);
        if (restriction) throw new Error(restriction);
        const rows = getServerRows(audit);
        toRequestItems(rows);
        let recovery: { candidate: RecoveryCandidate | null; notice: string | null };
        try {
          recovery = readRecovery(window.localStorage, recoveryKey(userId, auditId), userId, auditId, rows);
        } catch {
          recovery = { candidate: null, notice: "Penyimpanan lokal tidak tersedia. Pertahankan halaman ini sampai perubahan berhasil tersimpan di server." };
        }
        setLoaded({ audit, rows, ...recovery });
      })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : "Gagal memuat audit."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [userId, auditId, loadVersion]);

  function retryLoad() {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setLoadVersion((previous) => previous + 1);
  }

  if (isLoading) return <><PageTitle /><div className="main-card card"><div className="card-body text-center py-5" role="status"><div className="spinner-border text-primary" /><p className="mt-2 mb-0">Memuat checksheet audit...</p></div></div></>;
  if (error || !loaded) return <><PageTitle /><div className="alert alert-danger" role="alert">{error || "Data audit tidak tersedia."}</div><Link href="/audit" className="btn btn-secondary mr-2">Back to Audit</Link><button type="button" className="btn btn-primary" onClick={retryLoad}>Coba Lagi</button></>;
  return <AuditChecksheetForm key={loadVersion} userId={userId} loaded={loaded} />;
}

function AuditChecksheetForm({ userId, loaded }: { userId: number; loaded: LoadedAudit }) {
  const { audit, rows: initialRows, candidate } = loaded;
  const router = useRouter();
  const isOnline = useSyncExternalStore(subscribeConnection, getOnlineSnapshot, getServerOnlineSnapshot);
  const [rows, setRows] = useState<ChecksheetRow[]>(initialRows);
  const [isAuditInfoOpen, setIsAuditInfoOpen] = useState(true);
  const [openCheckId, setOpenCheckId] = useState<number | null>(initialRows[0]?.id ?? null);
  const [recoveryPending, setRecoveryPending] = useState(Boolean(candidate));
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [hasRecoveredSession, setHasRecoveredSession] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const [autoSaveError, setAutoSaveError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(loaded.notice);
  const [hasLocalBackup, setHasLocalBackup] = useState(Boolean(candidate));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const itemsRef = useRef(initialRows);
  const baselineRef = useRef(toRequestItems(initialRows));
  const pendingRef = useRef(new Map<number, AuditChecksheetItemData>());
  const mountedRef = useRef(false);
  const resolvedRef = useRef(!candidate);
  const choosingRef = useRef(false);
  const submittingRef = useRef(false);
  const submittedRef = useRef(false);
  const queueRef = useRef<ChecksheetSaveQueue | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const key = recoveryKey(userId, audit.id);
  const formLocked = recoveryPending || recoveryBusy || isSubmitting || isSubmitted;
  const completedCount = rows.filter((row) => getRowIssues(row, audit).length === 0).length;
  const isComplete = rows.length > 0 && completedCount === rows.length;
  const selectionVersion = JSON.stringify(rows.map((row) => [row.id, row.category, row.picId]));

  const getCurrentItems = useCallback(() => toRequestItems(itemsRef.current), []);
  const getDirtyCurrent = useCallback(() => getDirtyItems(getCurrentItems(), baselineRef.current, Array.from(pendingRef.current.values())), [getCurrentItems]);
  const persistLocal = useCallback(() => {
    try {
      const snapshot: RecoverySnapshot = {
        version: 2, userId, auditId: audit.id, savedAt: new Date().toISOString(),
        source: initialRows.map((row) => ({ id: row.id, standardReference: row.standardReference, question: row.question })),
        baseItems: baselineRef.current, pendingItems: Array.from(pendingRef.current.values()), items: getCurrentItems(),
      };
      window.localStorage.setItem(key, JSON.stringify(snapshot));
      setHasLocalBackup(true);
      setStorageNotice(null);
    } catch {
      setHasLocalBackup(false);
      setStorageNotice("Perubahan terbaru belum dapat disimpan di perangkat ini. Pertahankan halaman sampai penyimpanan ke server berhasil.");
    }
  }, [userId, audit.id, initialRows, key, getCurrentItems]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    const queue = new ChecksheetSaveQueue({
      getCurrent: getCurrentItems,
      getBaseline: () => baselineRef.current,
      getPending: () => Array.from(pendingRef.current.values()),
      canSave: () => resolvedRef.current && !submittingRef.current && !submittedRef.current,
      isOnline: () => navigator.onLine,
      save: (items) => { assertActor(userId); return saveAuditChecksheetApi(audit.id, { items }); },
      onSaving: (items) => {
        for (const item of items) pendingRef.current.set(item.id, item);
        persistLocal();
        setSyncStatus("saving");
        setAutoSaveError(null);
      },
      onSaved: (items) => {
        const updates = new Map(items.map((item) => [item.id, item]));
        baselineRef.current = baselineRef.current.map((item) => updates.get(item.id) ?? item);
        for (const item of items) pendingRef.current.delete(item.id);
        const dirty = getDirtyCurrent().length > 0;
        setHasUnsavedChanges(dirty);
        setLastSavedAt(new Date().toISOString());
        setSyncStatus(dirty ? (navigator.onLine ? "pending" : "offline") : "saved");
        if (dirty) persistLocal();
        else {
          try { clearMatchingRecovery(window.localStorage, key, getCurrentItems()); setHasLocalBackup(false); }
          catch { setStorageNotice("Data tersimpan di server, tetapi draft lokal belum dapat dibersihkan."); }
        }
      },
      onError: (error) => {
        persistLocal();
        setHasUnsavedChanges(getDirtyCurrent().length > 0);
        setAutoSaveError(error instanceof Error ? error.message : "Gagal menyimpan checksheet ke server.");
        setSyncStatus(navigator.onLine ? "error" : "offline");
      },
    });
    queueRef.current = queue;

    function handleConnection() {
      if (!mountedRef.current || !resolvedRef.current || submittingRef.current || submittedRef.current) return;
      const dirty = getDirtyCurrent().length > 0;
      setHasUnsavedChanges(dirty);
      setSyncStatus(dirty ? (navigator.onLine ? "pending" : "offline") : "saved");
      if (dirty) queue.schedule();
    }
    window.addEventListener("online", handleConnection);
    window.addEventListener("offline", handleConnection);
    return () => {
      queue.close();
      if (queueRef.current === queue) queueRef.current = null;
      window.removeEventListener("online", handleConnection);
      window.removeEventListener("offline", handleConnection);
    };
  }, [userId, audit.id, key, getCurrentItems, getDirtyCurrent, persistLocal]);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (submittedRef.current || (!submittingRef.current && resolvedRef.current && getDirtyCurrent().length === 0)) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [getDirtyCurrent]);

  useEffect(() => {
    const browser = window as Select2Window;
    const jq = browser.jQuery ?? browser.$;
    if (!jq) return;
    formRef.current?.querySelectorAll("select.aldis-select2").forEach((select) => jq(select).trigger("change.select2"));
  }, [selectionVersion, formLocked]);

  function acceptRows(nextRows: ChecksheetRow[]) {
    itemsRef.current = nextRows;
    setRows(nextRows);
    const dirty = getDirtyCurrent().length > 0;
    setHasUnsavedChanges(dirty);
    setAutoSaveError(null);
    persistLocal();
    setSyncStatus(dirty ? (navigator.onLine ? (queueRef.current?.isRunning ? "saving" : "pending") : "offline") : "saved");
    if (!dirty) {
      try { clearMatchingRecovery(window.localStorage, key, getCurrentItems()); setHasLocalBackup(false); }
      catch { setStorageNotice("Data server sudah sesuai, tetapi draft lokal belum dapat dibersihkan."); }
    }
    queueRef.current?.schedule();
  }

  function updateCheckField(id: number, field: AnswerField, value: string) {
    if (!resolvedRef.current || submittingRef.current || submittedRef.current) return;
    try {
      const nextRows = itemsRef.current.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: value };
        return normalizeRow({ ...updated, category: parseCategory(updated.category) });
      });
      toRequestItems(nextRows);
      acceptRows(nextRows);
    } catch (error) {
      setAutoSaveError(error instanceof Error ? error.message : "Nilai checksheet tidak valid.");
    }
  }

  async function restoreRecovery() {
    if (!candidate || choosingRef.current || submittingRef.current) return;
    choosingRef.current = true;
    setRecoveryBusy(true);
    try {
      if (candidate.plan.conflicts) {
        const confirmation = await Swal.fire({ icon: "warning", title: "Pulihkan perubahan lokal?", text: `${candidate.plan.conflicts} field juga berubah di server. Field tersebut akan menggunakan nilai lokal yang ditampilkan pada perbandingan.`, showCancelButton: true, confirmButtonText: "Gunakan Perubahan Lokal", cancelButtonText: "Batal" });
        if (!confirmation.isConfirmed || !mountedRef.current) return;
      }
      const nextRows = applyRequestItems(initialRows, candidate.plan.items);
      resolvedRef.current = true;
      setRecoveryPending(false);
      setHasRecoveredSession(true);
      setOpenCheckId(candidate.plan.changes[0]?.id ?? initialRows[0]?.id ?? null);
      acceptRows(nextRows);
    } finally {
      choosingRef.current = false;
      if (mountedRef.current) setRecoveryBusy(false);
    }
  }

  function discardRecovery() {
    if (!candidate || choosingRef.current || submittingRef.current) return;
    try {
      if (window.localStorage.getItem(key) === candidate.raw) window.localStorage.removeItem(key);
      else setStorageNotice("Draft lokal berubah pada tab lain dan dipertahankan. Form ini menggunakan data dari server.");
      setHasLocalBackup(false);
    } catch {
      setStorageNotice("Form menggunakan data server, tetapi draft lokal belum dapat dibersihkan.");
    }
    resolvedRef.current = true;
    setRecoveryPending(false);
    setSyncStatus("saved");
  }

  async function saveNow() {
    if (!resolvedRef.current || submittingRef.current || submittedRef.current || !navigator.onLine) return;
    await queueRef.current?.flush().catch(() => undefined);
  }

  async function handleBack() {
    if (submittingRef.current) return;
    if (!submittedRef.current && (!resolvedRef.current || getDirtyCurrent().length > 0)) {
      const confirmation = await Swal.fire({ icon: "warning", title: "Kembali ke daftar audit?", text: "Masih ada draft lokal atau perubahan yang belum tersimpan di server.", showCancelButton: true, confirmButtonText: "Kembali", cancelButtonText: "Lanjut Mengisi" });
      if (!confirmation.isConfirmed || !mountedRef.current) return;
    }
    router.push("/audit");
  }

  async function handleSubmitAudit() {
    const queue = queueRef.current;
    if (!queue || !resolvedRef.current || submittingRef.current || submittedRef.current || !navigator.onLine) return;
    const incomplete = itemsRef.current.find((row) => getRowIssues(row, audit).length > 0);
    if (incomplete || !itemsRef.current.length) {
      if (incomplete) setOpenCheckId(incomplete.id);
      await Swal.fire("Checksheet belum lengkap", incomplete ? `Lengkapi ${getRowIssues(incomplete, audit).join(", ")} pada Check ${incomplete.checkNumber}.` : "Audit belum memiliki pertanyaan.", "warning");
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    queue.pause();
    try {
      const confirmation = await Swal.fire({ icon: "question", title: "Submit Audit?", text: "Periksa seluruh jawaban sebelum mengirim audit. Perubahan terakhir akan dikirim bersama submission.", showCancelButton: true, confirmButtonText: "Submit Audit", cancelButtonText: "Periksa Lagi" });
      if (!confirmation.isConfirmed || !mountedRef.current) return;
      await queue.drain();
      if (!mountedRef.current) return;
      assertActor(userId);
      if (!navigator.onLine) throw new Error("Koneksi terputus. Sambungkan kembali sebelum submit audit.");
      const latestItems = getCurrentItems();
      await submitAuditChecksheetApi(audit.id, { items: latestItems });
      submittedRef.current = true;
      queue.close();
      try { clearMatchingRecovery(window.localStorage, key, latestItems); }
      catch { if (mountedRef.current) setStorageNotice("Audit sudah disubmit, tetapi draft lokal belum dapat dibersihkan."); }
      if (!mountedRef.current) return;
      setIsSubmitted(true);
      setHasUnsavedChanges(false);
      setHasLocalBackup(false);
      setSyncStatus("saved");
      setAutoSaveError(null);
      await Swal.fire({ icon: "success", title: "Audit berhasil disubmit", timer: 1600, timerProgressBar: true, showConfirmButton: false });
      if (mountedRef.current) router.push("/audit");
    } catch (error) {
      if (!mountedRef.current) return;
      persistLocal();
      setSubmitError(error instanceof Error ? error.message : "Gagal submit audit.");
      await Swal.fire("Gagal submit audit", error instanceof Error ? error.message : "Jawaban Anda tetap dipertahankan.", "error");
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setIsSubmitting(false);
        if (!submittedRef.current) queue.resume();
      }
    }
  }

  function renderSyncStatus(): string {
    if (recoveryPending) return "Periksa draft lokal sebelum melanjutkan.";
    if (isSubmitting) return "Mengirim audit...";
    if (!isOnline && hasUnsavedChanges) return hasLocalBackup ? "Offline — perubahan tersimpan pada perangkat ini." : "Offline — perubahan terbaru belum tersimpan. Pertahankan halaman ini.";
    if (syncStatus === "saving") return "Menyimpan ke server...";
    if (syncStatus === "pending") return "Menunggu penyimpanan ke server...";
    if (syncStatus === "error") return "Perubahan belum berhasil tersimpan di server.";
    if (hasUnsavedChanges) return "Masih ada perubahan yang belum tersimpan di server.";
    return lastSavedAt ? `Tersimpan di server pukul ${new Date(lastSavedAt).toLocaleTimeString("id-ID")}.` : "Data dimuat dari server.";
  }

  return (
    <>
      <PageTitle />
      <div className="accordion-wrapper mb-3">
        <div className="card">
          <div className="card-header">
            <button type="button" className="text-left m-0 p-0 btn btn-link btn-block d-flex align-items-center justify-content-between"
              aria-expanded={isAuditInfoOpen} aria-controls="fill-audit-info" onClick={() => setIsAuditInfoOpen((previous) => !previous)}>
              <span className="card-title m-0">Audit Information</span>
              <i className={`lnr lnr-chevron-down aldis-accordion-chevron ${isAuditInfoOpen ? "is-open" : ""}`} />
            </button>
          </div>
          <div id="fill-audit-info" className={`collapse ${isAuditInfoOpen ? "show" : ""}`}>
            <div className="card-body"><div className="row">
              <div className="col-md-6 mb-3"><InfoField label="Audit Title">{audit.title}</InfoField></div>
              <div className="col-md-3 mb-3"><InfoField label="Department">{audit.department}</InfoField></div>
              <div className="col-md-3 mb-3"><InfoField label="ISO Standard">{audit.isoStandard}</InfoField></div>
              <div className="col-md-3 mb-3"><InfoField label="Audit Date">{formatDate(audit.auditDate)}</InfoField></div>
              <div className="col-md-3 mb-3"><InfoField label="Audit Time">{audit.auditTime.slice(0, 5)}</InfoField></div>
              <div className="col-md-6 mb-3"><InfoField label="Auditor">{audit.auditors.map((person) => person.name).join(" & ") || "-"}</InfoField></div>
              <div className="col-md-6"><InfoField label="Auditee">{audit.auditees.map((person) => person.name).join(" & ") || "-"}</InfoField></div>
              <div className="col-md-6"><InfoField label="Status">{audit.displayStatus || audit.status}</InfoField></div>
            </div></div>
          </div>
        </div>
      </div>

      {recoveryPending && candidate && (
        <div className="main-card card mb-3 border-warning">
          <div className="card-body">
            <h5 className="card-title">Draft lokal ditemukan</h5>
            <p>Ada perubahan dari {new Date(candidate.snapshot.savedAt).toLocaleString("id-ID")} yang belum sama dengan data server.</p>
            {candidate.plan.conflicts > 0 && <div className="alert alert-warning">{candidate.plan.conflicts} field juga berubah di server. Periksa perbandingan sebelum memilih data yang akan dipakai.</div>}
            <details className="mb-3">
              <summary>Perbandingan {candidate.plan.changes.length} perubahan</summary>
              <div className="table-responsive mt-2">
                <table className="table table-sm table-bordered">
                  <thead><tr><th>Check</th><th>Field</th><th>Data Server</th><th>Draft Lokal</th><th>Status</th></tr></thead>
                  <tbody>{candidate.plan.changes.map((change) => (
                    <tr key={`${change.id}:${change.field}`}>
                      <td>{initialRows.find((row) => row.id === change.id)?.checkNumber}</td>
                      <td>{FIELD_LABELS[change.field]}</td>
                      <td style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{String(change.server ?? "") || "-"}</td>
                      <td style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{String(change.local ?? "") || "-"}</td>
                      <td>{change.conflict ? "Konflik" : "Perubahan lokal"}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
            <div className="d-flex aldis-gap-2">
              <button type="button" className="btn btn-primary" onClick={restoreRecovery} disabled={recoveryBusy}>Pulihkan Draft Lokal</button>
              <button type="button" className="btn btn-outline-secondary" onClick={discardRecovery} disabled={recoveryBusy}>Gunakan Data Server</button>
              <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={recoveryBusy}>Back</button>
            </div>
          </div>
        </div>
      )}
      {hasRecoveredSession && <div className="alert alert-info" role="status">Draft lokal dipulihkan. Periksa status penyimpanan di bawah.</div>}
      {storageNotice && <div className="alert alert-warning" role="alert">{storageNotice}</div>}
      {submitError && <div className="alert alert-danger" role="alert">Audit belum berhasil disubmit: {submitError}</div>}
      {autoSaveError && <div className="alert alert-danger d-flex align-items-center justify-content-between" role="alert">
        <span>{autoSaveError}</span>
        <button type="button" className="btn btn-sm btn-outline-danger ml-2" onClick={saveNow} disabled={!isOnline || formLocked}>Coba Simpan Lagi</button>
      </div>}

      <div ref={formRef} className="main-card card mb-3">
        <div className="card-header d-flex align-items-center justify-content-between">
          <h6 className="card-title m-0 p-0">Checksheet</h6>
          <span className="badge badge-pill badge-primary">{completedCount} / {rows.length} Completed</span>
        </div>
        <div className="card-body">
          <fieldset disabled={formLocked} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="aldis-checksheet-accordion">
              {rows.map((item) => {
                const isOpen = openCheckId === item.id;
                const status = getCheckStatus(item, audit);
                const badge = status === "Completed" ? "badge-success" : status === "In Progress" ? "badge-warning" : "badge-secondary";
                return (
                  <div key={item.id} className="card aldis-check-card">
                    <div id={`check-heading-${item.id}`} className="card-header">
                      <button type="button" className="btn btn-link btn-block text-left m-0 p-0" aria-expanded={isOpen}
                        aria-controls={`check-collapse-${item.id}`} onClick={() => setOpenCheckId((previous) => previous === item.id ? null : item.id)}>
                        <div className="d-flex justify-content-between align-items-center w-100">
                          <div className="d-flex align-items-center aldis-check-header-main">
                            <span className="aldis-check-number">Check {String(item.checkNumber).padStart(2, "0")}</span>
                            <span className="aldis-check-reference ml-3">{item.standardReference}</span>
                          </div>
                          <div className="d-flex align-items-center ml-3"><span className={`badge mr-3 ${badge}`}>{status}</span><i className={`lnr lnr-chevron-down aldis-accordion-chevron ${isOpen ? "is-open" : ""}`} /></div>
                        </div>
                      </button>
                    </div>
                    <div id={`check-collapse-${item.id}`} aria-labelledby={`check-heading-${item.id}`} className={`collapse ${isOpen ? "show" : ""}`}>
                      <div className="card-body">
                        <div className="row mb-4">
                          <div className="col-md-5"><InfoField label="Standard Reference">{item.standardReference}</InfoField></div>
                          <div className="col-md-7"><InfoField label="Question">{item.question}</InfoField></div>
                        </div>
                        <div className="position-relative form-group">
                          <label htmlFor={`evidence-${item.id}`} className="aldis-required-label">Objective Evidence & Finding</label>
                          <textarea id={`evidence-${item.id}`} className="form-control aldis-textarea-standard-ref-question" placeholder="Enter objective evidence and findings..."
                            value={item.objectiveEvidenceAndFinding} onChange={(event) => updateCheckField(item.id, "objectiveEvidenceAndFinding", event.target.value)} required />
                        </div>
                        <div className="row">
                          <div className="col-md-6"><div className="position-relative form-group">
                            <label htmlFor={`category-${item.id}`} className="aldis-required-label">Category</label>
                            <select id={`category-${item.id}`} className="form-control aldis-select2" style={{ width: "100%" }} data-hide-search="true"
                              value={item.category} onChange={(event) => updateCheckField(item.id, "category", event.target.value)} disabled={formLocked} required>
                              <option value="">Select category</option>
                              <option value="OK">OK</option>
                              <option value="OFI">OFI (Opportunity for Improvement)</option>
                              <option value="NC_MINOR">NC Minor (Minor Non-Conformity)</option>
                              <option value="NC_MAJOR">NC Major (Major Non-Conformity)</option>
                            </select>
                          </div></div>
                          <div className="col-md-6"><div className="position-relative form-group">
                            <label htmlFor={`area-${item.id}`} className="aldis-required-label">Area / Department / Process</label>
                            <input id={`area-${item.id}`} type="text" className="form-control" placeholder="Enter area, department, or process..."
                              value={item.areaDepartmentProcess} onChange={(event) => updateCheckField(item.id, "areaDepartmentProcess", event.target.value)} required />
                          </div></div>
                        </div>
                        <div className="position-relative form-group">
                          <label htmlFor={`reference-${item.id}`} className="aldis-required-label">Reference Document</label>
                          <input id={`reference-${item.id}`} type="text" className="form-control" placeholder="Enter reference document..."
                            value={item.referenceDocument} onChange={(event) => updateCheckField(item.id, "referenceDocument", event.target.value)} required />
                        </div>
                        {requiresFollowUp(item.category) && <div className="row">
                          <div className="col-md-6"><div className="position-relative form-group">
                            <label htmlFor={`pic-${item.id}`} className="aldis-required-label">PIC</label>
                            <select id={`pic-${item.id}`} className="form-control aldis-select2" style={{ width: "100%" }} data-hide-search="true"
                              value={item.picId} onChange={(event) => updateCheckField(item.id, "picId", event.target.value)} disabled={formLocked} required>
                              <option value="">Select PIC</option>
                              {item.picId && !audit.auditees.some((person) => String(person.id) === item.picId) && <option value={item.picId}>PIC tersimpan (ID {item.picId})</option>}
                              {audit.auditees.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                            </select>
                          </div></div>
                          <div className="col-md-6"><div className="position-relative form-group">
                            <label htmlFor={`due-${item.id}`} className="aldis-required-label">Due Date</label>
                            <input id={`due-${item.id}`} type="date" className="form-control" value={item.dueDate} onChange={(event) => updateCheckField(item.id, "dueDate", event.target.value)} required />
                          </div></div>
                        </div>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="card-footer d-flex align-items-center justify-content-between">
          <div>
            <div className="mb-1" role="status" aria-live="polite">{renderSyncStatus()}</div>
            <small className={isComplete ? "text-success" : "text-muted"}>{isComplete ? "All checks are complete and ready for submission." : `${rows.length - completedCount} check(s) remaining before submission.`}</small>
          </div>
          <div className="d-flex align-items-center aldis-gap-2">
            <button type="button" className="btn-hover-shine btn btn-secondary" onClick={handleBack} disabled={isSubmitting || recoveryBusy}>Back</button>
            {hasUnsavedChanges && <button type="button" className="btn btn-outline-primary" onClick={saveNow} disabled={!isOnline || formLocked}>Simpan Sekarang</button>}
            <div className="aldis-tooltip-wrapper" data-tooltip={!isOnline ? "Reconnect before submitting." : !isComplete ? "Complete all required checks before submitting." : "Submit the completed audit, including its latest changes."}>
              <button type="button" className="btn-hover-shine btn btn-primary" onClick={handleSubmitAudit} disabled={!isOnline || !isComplete || formLocked}>
                {isSubmitting ? <><span className="spinner-border spinner-border-sm mr-1" aria-hidden="true" />Submitting...</> : "Submit Audit"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}


