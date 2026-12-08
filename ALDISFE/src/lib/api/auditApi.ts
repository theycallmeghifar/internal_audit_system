import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getDepartmentsApi, type DepartmentItem } from "./departmentApi";
import { getUsersApi, type UserItem } from "./userApi";

export interface AuditParticipant {
  id: number;
  name: string;
}

export interface AuditPermissions {
  canEdit: boolean;
  canStart: boolean;
  canFillAudit: boolean;
  canFillImprovement: boolean;
  canReviewImprovement: boolean;
  canViewSummary: boolean;
}

export interface AuditListItem {
  id: number;
  title: string;
  isoStandardId: number | null;
  isoStandard: string | null;
  departmentId: number | null;
  department: string | null;
  auditors: AuditParticipant[];
  auditees: AuditParticipant[];
  auditDate: string;
  auditTime: string | null;
  status: string;
  displayStatus: string;
  isStarted: boolean;
  permissions: AuditPermissions;
}

export interface AuditAttachment {
  id: number;
  name: string;
  mimeType: string;
  size: number | null;
  url: string;
}

export interface AuditImprovement {
  id: number;
  completionDate: string | null;
  causeAnalysis: string | null;
  correctiveAction: string | null;
  attachments: AuditAttachment[];
  reviewDecision: AuditReviewDecision | null;
}

export interface AuditFindingItem {
  id: number;
  auditId: number;
  auditTitle: string;
  auditDate: string;
  departmentId: number | null;
  department: string | null;
  isoStandardId: number | null;
  isoStandard: string | null;
  category: string;
  finding: string;
  picId: number | null;
  auditee: string | null;
  auditor: string;
  status: string;
}

export interface AuditFindingFilters {
  startPeriod?: string;
  endPeriod?: string;
  departmentId?: number;
  isoStandardId?: number;
  category?: string;
  status?: string;
}

export interface AuditChecksheetItem {
  id: number;
  checkNumber: number;
  standardReference: string;
  question: string;
  objectiveEvidenceAndFinding: string | null;
  category: string | null;
  picId: number | null;
  picName: string | null;
  dueDate: string | null;
  areaDepartmentProcess: string | null;
  referenceDocument: string | null;
  status: string;
  improvement: AuditImprovement | null;
}

export interface AuditDetail extends AuditListItem {
  startedBy: string | null;
  startedDate: string | null;
  checksheetItems: AuditChecksheetItem[];
}

export interface AuditCategoryCounts {
  ok: number;
  ofi: number;
  ncMinor: number;
  ncMajor: number;
  total: number;
}

export interface AuditSummary extends AuditDetail {
  categoryCounts: AuditCategoryCounts;
}

export interface AuditIsoStandardOption {
  id: number;
  code: string;
  version: string | null;
  title: string;
  isActive: boolean;
}

export interface AuditFormOptions {
  departments: DepartmentItem[];
  users: UserItem[];
  standards: AuditIsoStandardOption[];
}

export interface AuditListFilters {
  status?: string;
  startPeriod?: string;
  endPeriod?: string;
  departmentId?: number;
  isoStandardId?: number;
}

export interface AuditQuestionData {
  standardReference: string;
  question: string;
}

export interface CreateAuditData {
  title: string;
  isoStandardId: number;
  departmentId: number;
  auditDate: string;
  auditTime: string;
  auditorIds: number[];
  auditeeIds: number[];
  questions: AuditQuestionData[];
  isDraft: boolean;
}

export type UpdateAuditData = CreateAuditData;

export interface AuditChecksheetItemData {
  id: number;
  objectiveEvidenceAndFinding: string;
  category: string;
  areaDepartmentProcess: string;
  referenceDocument: string;
  picId: number | null;
  dueDate: string | null;
}

export interface SaveAuditChecksheetData {
  items: AuditChecksheetItemData[];
}

export interface AuditImprovementFindingData {
  findingId: number;
  completionDate: string;
  causeAnalysis: string;
  correctiveAction: string;
  attachmentField: string;
  attachmentCount: number;
}

export type AuditReviewDecision = "APPROVE" | "RETURN";

export interface ReviewAuditImprovementData {
  findings: {
    findingId: number;
    improvementId: number;
    decision: AuditReviewDecision;
  }[];
}

const AUDIT_API_URL = `${API_BASE_URL.replace(/\/+$/, "")}/api/Audit`;

function validateId(id: number, label: string): void {
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new Error(`${label} tidak valid.`);
  }
}

function getAuditHeaders(isMultipart = false): Headers {
  const headers = new Headers(getHeaders());
  const userId = Number(headers.get("X-User-Id"));

  if (!Number.isInteger(userId) || userId <= 0 || userId > 2147483647) {
    throw new Error(
      "Sesi pengguna tidak tersedia atau tidak valid. Silakan login kembali.",
    );
  }

  if (isMultipart) {
    headers.delete("Content-Type");
  }

  return headers;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNullablePositiveId(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" && Number.isInteger(value) && value > 0)
  );
}

function isAuditListItem(value: unknown): value is AuditListItem {
  if (!isRecord(value)) return false;

  if (
    ["title", "auditDate", "status", "displayStatus"].some(
      (field) => typeof value[field] !== "string",
    )
  )
    return false;
  if (
    ["isoStandard", "department", "auditTime"].some(
      (field) => !isNullableString(value[field]),
    )
  )
    return false;
  if (typeof value.id !== "number" || !Number.isInteger(value.id) || value.id <= 0)
    return false;
  if (
    !isNullablePositiveId(value.isoStandardId) ||
    !isNullablePositiveId(value.departmentId)
  )
    return false;
  if (typeof value.isStarted !== "boolean") return false;

  for (const participants of [value.auditors, value.auditees]) {
    if (!Array.isArray(participants)) return false;
    if (
      participants.some(
        (person) =>
          !isRecord(person) ||
          typeof person.id !== "number" ||
          !Number.isInteger(person.id) ||
          person.id <= 0 ||
          typeof person.name !== "string",
      )
    )
      return false;
  }

  const permissions = value.permissions;
  if (!isRecord(permissions)) return false;

  return [
    "canEdit",
    "canStart",
    "canFillAudit",
    "canFillImprovement",
    "canReviewImprovement",
    "canViewSummary",
  ].every((key) => typeof permissions[key] === "boolean");
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isAuditAttachment(value: unknown): value is AuditAttachment {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    typeof value.name === "string" &&
    typeof value.mimeType === "string" &&
    (value.size === null ||
      (typeof value.size === "number" &&
        Number.isFinite(value.size) &&
        value.size >= 0)) &&
    typeof value.url === "string"
  );
}

function isAuditImprovement(value: unknown): value is AuditImprovement | null {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    ["completionDate", "causeAnalysis", "correctiveAction"].every((key) =>
      isNullableString(value[key]),
    ) &&
    Array.isArray(value.attachments) &&
    value.attachments.every(isAuditAttachment) &&
    (value.reviewDecision === null ||
      value.reviewDecision === "APPROVE" ||
      value.reviewDecision === "RETURN")
  );
}

function isAuditChecksheetItem(value: unknown): value is AuditChecksheetItem {
  if (!isRecord(value)) return false;
  if (
    [value.id, value.checkNumber].some(
      (id) => typeof id !== "number" || !Number.isInteger(id) || id <= 0,
    )
  )
    return false;
  if (
    ["standardReference", "question", "status"].some(
      (key) => typeof value[key] !== "string",
    )
  )
    return false;
  if (
    [
      "objectiveEvidenceAndFinding",
      "category",
      "picName",
      "dueDate",
      "areaDepartmentProcess",
      "referenceDocument",
    ].some((key) => !isNullableString(value[key]))
  )
    return false;
  if (
    value.picId !== null &&
    (typeof value.picId !== "number" ||
      !Number.isInteger(value.picId) ||
      value.picId <= 0)
  )
    return false;
  return isAuditImprovement(value.improvement);
}

function isAuditDetail(value: unknown): value is AuditDetail {
  if (!isRecord(value)) return false;
  const { startedBy, startedDate, checksheetItems } = value;
  return (
    isAuditListItem(value) &&
    isNullableString(startedBy) &&
    isNullableString(startedDate) &&
    Array.isArray(checksheetItems) &&
    checksheetItems.every(isAuditChecksheetItem)
  );
}

function isAuditSummary(value: unknown): value is AuditSummary {
  if (!isRecord(value)) return false;
  const { categoryCounts } = value;
  if (!isAuditDetail(value) || !isRecord(categoryCounts)) return false;
  return ["ok", "ofi", "ncMinor", "ncMajor", "total"].every((key) => {
    const count = categoryCounts[key];
    return (
      typeof count === "number" && Number.isSafeInteger(count) && count >= 0
    );
  });
}

function isAuditIsoStandardOption(
  value: unknown,
): value is AuditIsoStandardOption {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    ["code", "title"].every((key) => typeof value[key] === "string") &&
    isNullableString(value.version) &&
    typeof value.isActive === "boolean"
  );
}

export async function getAuditsApi(
  filters: AuditListFilters = {},
  signal?: AbortSignal,
): Promise<AuditListItem[]> {
  const params = new URLSearchParams();

  if (filters.status?.trim()) params.set("Status", filters.status.trim());
  if (filters.startPeriod?.trim())
    params.set("StartPeriod", filters.startPeriod.trim());
  if (filters.endPeriod?.trim())
    params.set("EndPeriod", filters.endPeriod.trim());

  if (filters.departmentId !== undefined) {
    validateId(filters.departmentId, "ID department");
    params.set("DepartmentId", String(filters.departmentId));
  }

  if (filters.isoStandardId !== undefined) {
    validateId(filters.isoStandardId, "ID standar ISO");
    params.set("IsoStandardId", String(filters.isoStandardId));
  }

  const query = params.toString();
  const res = await fetch(`${AUDIT_API_URL}${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: getAuditHeaders(),
    cache: "no-store",
    signal,
  });

  const data = await parseApiResponse<unknown>(
    res,
    "Gagal memuat daftar audit.",
  );

  if (!Array.isArray(data) || !data.every(isAuditListItem)) {
    throw new Error(
      "Format respons daftar audit tidak sesuai dengan kontrak API.",
    );
  }

  return data;
}

export async function getAuditFindingsApi(
  filters: AuditFindingFilters = {},
  signal?: AbortSignal,
): Promise<AuditFindingItem[]> {
  const params = new URLSearchParams();

  if (filters.startPeriod?.trim())
    params.set("StartPeriod", filters.startPeriod.trim());
  if (filters.endPeriod?.trim())
    params.set("EndPeriod", filters.endPeriod.trim());
  if (filters.departmentId !== undefined) {
    validateId(filters.departmentId, "ID department");
    params.set("DepartmentId", String(filters.departmentId));
  }
  if (filters.isoStandardId !== undefined) {
    validateId(filters.isoStandardId, "ID standar ISO");
    params.set("IsoStandardId", String(filters.isoStandardId));
  }
  if (filters.category?.trim())
    params.set("Category", filters.category.trim());
  if (filters.status?.trim()) params.set("Status", filters.status.trim());

  const query = params.toString();
  const res = await fetch(
    `${AUDIT_API_URL}/findings${query ? `?${query}` : ""}`,
    {
      method: "GET",
      headers: getAuditHeaders(),
      cache: "no-store",
      signal,
    },
  );

  return parseApiResponse<AuditFindingItem[]>(
    res,
    "Gagal memuat daftar temuan audit.",
  );
}

export async function getAuditByIdApi(
  id: number,
  signal?: AbortSignal,
): Promise<AuditDetail> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}`, {
    method: "GET",
    headers: getAuditHeaders(),
    cache: "no-store",
    signal,
  });

  const data = await parseApiResponse<unknown>(
    res,
    "Gagal memuat detail audit.",
  );
  if (!isAuditDetail(data) || data.id !== id) {
    throw new Error(
      "Format respons detail audit tidak sesuai dengan kontrak API.",
    );
  }
  return data;
}

export async function getAuditFormOptionsApi(
  signal?: AbortSignal,
): Promise<AuditFormOptions> {
  const standardsRequest = fetch(
    `${API_BASE_URL.replace(/\/+$/, "")}/api/IsoStandard`,
    {
      method: "GET",
      headers: getAuditHeaders(),
      cache: "no-store",
      signal,
    },
  ).then((res) => parseApiResponse<unknown>(res, "Gagal memuat standar ISO."));

  const [departments, users, standards] = await Promise.all([
    getDepartmentsApi(),
    getUsersApi(),
    standardsRequest,
  ]);
  if (
    !Array.isArray(departments) ||
    !Array.isArray(users) ||
    !Array.isArray(standards) ||
    !standards.every(isAuditIsoStandardOption)
  ) {
    throw new Error(
      "Format data master untuk form audit tidak sesuai dengan kontrak API.",
    );
  }

  return { departments, users, standards };
}

export async function createAuditApi(data: CreateAuditData): Promise<unknown> {
  const res = await fetch(AUDIT_API_URL, {
    method: "POST",
    headers: getAuditHeaders(),
    body: JSON.stringify(data),
  });

  return parseApiResponse<unknown>(res, "Gagal membuat audit.");
}

export async function updateAuditApi(
  id: number,
  data: UpdateAuditData,
): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}`, {
    method: "PUT",
    headers: getAuditHeaders(),
    body: JSON.stringify(data),
  });

  return parseApiResponse<unknown>(res, "Gagal memperbarui audit.");
}

export async function startAuditApi(id: number): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/start`, {
    method: "POST",
    headers: getAuditHeaders(),
  });

  return parseApiResponse<unknown>(res, "Gagal memulai audit.");
}

export async function saveAuditChecksheetApi(
  id: number,
  data: SaveAuditChecksheetData,
): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/checksheet`, {
    method: "PUT",
    headers: getAuditHeaders(),
    body: JSON.stringify(data),
  });

  return parseApiResponse<unknown>(res, "Gagal menyimpan checksheet audit.");
}

export async function submitAuditChecksheetApi(
  id: number,
  data?: SaveAuditChecksheetData | null,
): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/checksheet/submit`, {
    method: "POST",
    headers: getAuditHeaders(),
    body: data == null ? undefined : JSON.stringify(data),
  });

  return parseApiResponse<unknown>(res, "Gagal mengirim checksheet audit.");
}

export async function submitAuditImprovementApi(
  id: number,
  data: FormData,
): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/improvement`, {
    method: "POST",
    headers: getAuditHeaders(true),
    body: data,
  });

  const body: unknown = await res
    .clone()
    .json()
    .catch(() => null);
  if (
    isRecord(body) &&
    (!res.ok || body.success === false) &&
    Array.isArray(body.errors)
  ) {
    const errors = body.errors.filter(
      (message): message is string =>
        typeof message === "string" && Boolean(message.trim()),
    );
    if (errors.length) {
      const message =
        typeof body.message === "string" && body.message.trim()
          ? body.message
          : "Gagal mengirim improvement audit.";
      throw new Error([message, ...errors].join("\n"));
    }
  }

  return parseApiResponse<unknown>(res, "Gagal mengirim improvement audit.");
}

export async function reviewAuditImprovementApi(
  id: number,
  data: ReviewAuditImprovementData,
): Promise<unknown> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/improvement/review`, {
    method: "POST",
    headers: getAuditHeaders(),
    body: JSON.stringify(data),
  });

  const body: unknown = await res
    .clone()
    .json()
    .catch(() => null);
  if (
    isRecord(body) &&
    (!res.ok || body.success === false) &&
    Array.isArray(body.errors)
  ) {
    const errors = body.errors.filter(
      (message): message is string =>
        typeof message === "string" && Boolean(message.trim()),
    );
    if (errors.length) {
      const message =
        typeof body.message === "string" && body.message.trim()
          ? body.message
          : "Gagal mengirim review improvement.";
      throw new Error([message, ...errors].join("\n"));
    }
  }

  return parseApiResponse<unknown>(res, "Gagal mengirim review improvement.");
}

export async function getAuditSummaryApi(
  id: number,
  signal?: AbortSignal,
): Promise<AuditSummary> {
  validateId(id, "ID audit");
  const res = await fetch(`${AUDIT_API_URL}/${id}/summary`, {
    method: "GET",
    headers: getAuditHeaders(),
    cache: "no-store",
    signal,
  });

  const data = await parseApiResponse<unknown>(
    res,
    "Gagal memuat summary audit.",
  );
  if (!isAuditSummary(data) || data.id !== id) {
    throw new Error(
      "Format respons summary audit tidak sesuai dengan kontrak API.",
    );
  }
  return data;
}

export function getAuditAttachmentUrl(
  attachmentId: number,
  download = false,
): string {
  validateId(attachmentId, "ID lampiran");
  return `${AUDIT_API_URL}/attachments/${attachmentId}?download=${download}`;
}

export async function getAuditAttachmentApi(
  attachmentId: number,
  download = false,
  signal?: AbortSignal,
): Promise<Blob> {
  const headers = new Headers(getHeaders());
  headers.delete("Content-Type");

  const res = await fetch(getAuditAttachmentUrl(attachmentId, download), {
    method: "GET",
    headers,
    cache: "no-store",
    signal,
  });

  if (!res.ok) {
    await parseApiResponse<unknown>(res, "Gagal memuat lampiran audit.");
  }

  return res.blob();
}
