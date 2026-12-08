"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue } from "@/lib/ui/presentation";
import ModalPortal from "@/components/common/ModalPortal";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Swal from "@/lib/ui/alerts";
import {
  createAuditApi,
  getAuditByIdApi,
  getAuditFormOptionsApi,
  updateAuditApi,
  type AuditDetail,
  type AuditFormOptions,
  type CreateAuditData,
} from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type AuditFormValues = {
  title: string;
  isoStandardId: string;
  departmentId: string;
  auditDate: string;
  auditTime: string;
};
type StandardRefQuestionRow = {
  id: number;
  standard_ref: string;
  question: string;
};
type SelectOption = { id: number; label: string };
type JQuerySelect = (element: Element) => {
  trigger: (event: string) => unknown;
};
type Select2Window = Window & { jQuery?: JQuerySelect; $?: JQuerySelect };

const EMPTY_FORM: AuditFormValues = {
  title: "",
  isoStandardId: "",
  departmentId: "",
  auditDate: "",
  auditTime: "",
};
const MAX_EXCEL_FILE_SIZE_MB = 5;
const MAX_EXCEL_FILE_SIZE_BYTES = MAX_EXCEL_FILE_SIZE_MB * 1024 * 1024;

class AuditFormValidationError extends Error {}

function requireId(value: string, label: string): number {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647)
    throw new AuditFormValidationError(`${label} is invalid.`);
  return Number(value);
}

function parseAuditId(values: string[]): number | null {
  if (values.length === 0) return null;
  if (values.length !== 1)
    throw new AuditFormValidationError("The audit ID is invalid.");
  return requireId(values[0], "Audit ID");
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1)
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function buildAuditRequest(
  form: AuditFormValues,
  auditors: string[],
  auditees: string[],
  questions: StandardRefQuestionRow[],
  isDraft: boolean,
): CreateAuditData {
  const title = form.title.trim();
  if (!title)
    throw new AuditFormValidationError("The audit title is required.");
  const isoStandardId = requireId(form.isoStandardId, "ISO Standard");
  const departmentId = requireId(form.departmentId, "Department");
  if (!isValidDate(form.auditDate))
    throw new AuditFormValidationError("Enter a valid audit date.");
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(form.auditTime))
    throw new AuditFormValidationError("Enter a valid audit time.");

  const auditorIds = Array.from(
    new Set(auditors.map((id) => requireId(id, "Auditor"))),
  );
  const auditeeIds = Array.from(
    new Set(auditees.map((id) => requireId(id, "Auditee"))),
  );
  if (auditorIds.some((id) => auditeeIds.includes(id)))
    throw new AuditFormValidationError(
      "The same person cannot be assigned as both auditor and auditee.",
    );
  if (!isDraft && (!auditorIds.length || !auditeeIds.length))
    throw new AuditFormValidationError(
      "Select at least one auditor and one auditee before saving the audit.",
    );
  if (!isDraft && !questions.length)
    throw new AuditFormValidationError(
      "Add at least one question before saving the audit.",
    );
  if (
    questions.some((item) => !item.standard_ref.trim() || !item.question.trim())
  )
    throw new AuditFormValidationError(
      "Standard references and questions are required.",
    );

  return {
    title,
    isoStandardId,
    departmentId,
    auditDate: form.auditDate,
    auditTime:
      form.auditTime.length === 5 ? `${form.auditTime}:00` : form.auditTime,
    auditorIds,
    auditeeIds,
    questions: questions.map((item) => ({
      standardReference: item.standard_ref.trim(),
      question: item.question.trim(),
    })),
    isDraft,
  };
}

function getEditRestriction(audit: AuditDetail): string | null {
  if (
    audit.isStarted ||
    !["draft", "not yet started"].includes(audit.status.trim().toLowerCase())
  )
    return "An audit that has started or finished cannot be edited.";
  return audit.permissions.canEdit
    ? null
    : "You do not have permission to edit this audit.";
}

function getInitialValues(audit: AuditDetail): AuditFormValues {
  return {
    title: audit.title,
    isoStandardId: audit.isoStandardId ? String(audit.isoStandardId) : "",
    departmentId: audit.departmentId ? String(audit.departmentId) : "",
    auditDate: audit.auditDate,
    auditTime: audit.auditTime ?? "",
  };
}

function getQuestionRows(audit: AuditDetail): StandardRefQuestionRow[] {
  return audit.checksheetItems.map((item) => ({
    id: item.id,
    standard_ref: item.standardReference,
    question: item.question,
  }));
}

function getFormSnapshot(
  form: AuditFormValues,
  auditors: string[],
  auditees: string[],
  questions: StandardRefQuestionRow[],
): string {
  return JSON.stringify({ form, auditors, auditees, questions });
}

function withStoredOptions(
  options: SelectOption[],
  stored: SelectOption[],
): SelectOption[] {
  const result = new Map<number, SelectOption>(
    options.map((option) => [option.id, option]),
  );
  for (const option of stored)
    if (!result.has(option.id)) result.set(option.id, option);
  return Array.from(result.values());
}

function getStandardLabel(standard: {
  code: string;
  version: string | null;
  title: string;
}): string {
  return `${standard.code}${standard.version ? ` ${standard.version}` : ""} — ${standard.title}`;
}

function subscribeAuthSession(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function getCanCreateAuditSnapshot(): boolean {
  return getAuthUser()?.role?.trim().toLowerCase() === "administrator";
}

function getServerCanCreateAuditSnapshot(): boolean {
  return false;
}

function PageTitle({ title }: { title: string }) {
  return (
    <div className="app-page-title">
      <div className="page-title-wrapper">
        <div className="page-title-heading">
          <div className="page-title-icon">
            <i className="pe-7s-note2 icon-gradient bg-malibu-beach" />
          </div>
          <div>{title}</div>
        </div>
      </div>
    </div>
  );
}

function CreateAuditClientContent() {
  const searchParams = useSearchParams();
  let auditId: number | null;
  try {
    auditId = parseAuditId(searchParams.getAll("id"));
  } catch (error) {
    return (
      <>
        <PageTitle title="Audit" />
        <div className="alert alert-danger" role="alert">
          {error instanceof Error ? error.message : "The audit ID is invalid."}
        </div>
        <Link href="/audit" className="btn btn-secondary">
          Back to Audit
        </Link>
      </>
    );
  }
  return <AuditForm key={auditId ?? "create"} auditId={auditId} />;
}

function AuditForm({ auditId }: { auditId: number | null }) {
  const router = useRouter();
  const canCreateAudit = useSyncExternalStore(
    subscribeAuthSession,
    getCanCreateAuditSnapshot,
    getServerCanCreateAuditSnapshot,
  );
  const [form, setForm] = useState<AuditFormValues>({ ...EMPTY_FORM });
  const [auditors, setAuditors] = useState<string[]>([]);
  const [auditees, setAuditees] = useState<string[]>([]);
  const [standardRefQuestions, setStandardRefQuestions] = useState<
    StandardRefQuestionRow[]
  >([]);
  const [standardRefDraft, setStandardRefDraft] = useState("");
  const [questionDraft, setQuestionDraft] = useState("");
  const [editingStandardQuestionId, setEditingStandardQuestionId] = useState<
    number | null
  >(null);
  const [options, setOptions] = useState<AuditFormOptions | null>(null);
  const [audit, setAudit] = useState<AuditDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [savingAction, setSavingAction] = useState<"draft" | "publish" | null>(
    null,
  );
  const [isSaved, setIsSaved] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState(() =>
    getFormSnapshot(EMPTY_FORM, [], [], []),
  );
  const [isUploadExcelOpen, setIsUploadExcelOpen] = useState(false);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [uploadExcelError, setUploadExcelError] = useState("");
  const standardRefQuestionIdRef = useRef(0);
  const standardQuestionComposerRef = useRef<HTMLDivElement>(null);
  const standardRefTextareaRef = useRef<HTMLTextAreaElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);
  const savingRef = useRef(false);
  const savedRef = useRef(false);
  const questionFocusTimerRef = useRef<number | undefined>(undefined);
  const isSaving = savingAction !== null;
  const restriction = audit ? getEditRestriction(audit) : null;
  const isDirty =
    initialSnapshot !==
      getFormSnapshot(form, auditors, auditees, standardRefQuestions) ||
    Boolean(standardRefDraft || questionDraft);
  const canSave =
    !isLoading &&
    !loadError &&
    !restriction &&
    !isSaving &&
    !isSaved &&
    (auditId !== null || canCreateAudit);
  const title = auditId === null ? "Create Audit" : "Edit Audit";

  const departments = useMemo(
    () =>
      withStoredOptions(
        (options?.departments ?? [])
          .filter((item) => item.isActive)
          .map((item) => ({ id: item.id, label: item.name })),
        audit && audit.departmentId && audit.department
          ? [{ id: audit.departmentId, label: audit.department }]
          : [],
      ),
    [options, audit],
  );
  const standards = useMemo(
    () =>
      withStoredOptions(
        (options?.standards ?? [])
          .filter((item) => item.isActive)
          .map((item) => ({ id: item.id, label: getStandardLabel(item) })),
        audit && audit.isoStandardId && audit.isoStandard
          ? [{ id: audit.isoStandardId, label: audit.isoStandard }]
          : [],
      ),
    [options, audit],
  );
  const people = useMemo(
    () =>
      withStoredOptions(
        (options?.users ?? [])
          .filter((item) => item.isActive)
          .map((item) => ({
            id: item.id,
            label: `${item.fullname} (${item.employeeId})`,
          })),
        audit
          ? [...audit.auditors, ...audit.auditees].map((person) => ({
              id: person.id,
              label: person.name,
            }))
          : [],
      ),
    [options, audit],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(questionFocusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadFormData() {
      try {
        const detail = await (auditId === null
          ? null
          : getAuditByIdApi(auditId, controller.signal));
        if (!active) return;
        if (detail && getEditRestriction(detail)) {
          setAudit(detail);
          return;
        }
        const masterOptions = await getAuditFormOptionsApi(controller.signal);
        if (!active) return;
        setOptions(masterOptions);
        setAudit(detail);
        if (detail) {
          const initialForm = getInitialValues(detail);
          const initialAuditors = detail.auditors.map((person) =>
            String(person.id),
          );
          const initialAuditees = detail.auditees.map((person) =>
            String(person.id),
          );
          const questions = getQuestionRows(detail);
          standardRefQuestionIdRef.current = questions.reduce(
            (max, item) => Math.max(max, item.id),
            0,
          );
          setForm(initialForm);
          setAuditors(initialAuditors);
          setAuditees(initialAuditees);
          setStandardRefQuestions(questions);
          setInitialSnapshot(
            getFormSnapshot(
              initialForm,
              initialAuditors,
              initialAuditees,
              questions,
            ),
          );
        }
      } catch (error) {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load the audit form.",
          );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadFormData();
    return () => {
      active = false;
      controller.abort();
    };
  }, [auditId, loadVersion]);

  useEffect(() => {
    const browser = window as Select2Window;
    const jq = browser.jQuery ?? browser.$;
    if (!jq) return;
    formRef.current
      ?.querySelectorAll("select.aldis-select2")
      .forEach((select) => jq(select).trigger("change.select2"));
  }, [
    form.isoStandardId,
    form.departmentId,
    auditors,
    auditees,
    options,
    isSaving,
  ]);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (savedRef.current || (!isDirty && !savingRef.current)) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function updateForm(field: keyof AuditFormValues, value: string) {
    if (!savingRef.current)
      setForm((previous) => ({ ...previous, [field]: value }));
  }

  function handleAuditorsChange(select: HTMLSelectElement) {
    if (savingRef.current) return;
    setAuditors(
      Array.from(select.selectedOptions, (option) => option.value).filter(
        (id) => !auditees.includes(id),
      ),
    );
  }

  function handleAuditeesChange(select: HTMLSelectElement) {
    if (savingRef.current) return;
    setAuditees(
      Array.from(select.selectedOptions, (option) => option.value).filter(
        (id) => !auditors.includes(id),
      ),
    );
  }

  function resetStandardQuestionDraft() {
    if (savingRef.current) return;
    setStandardRefDraft("");
    setQuestionDraft("");
    setEditingStandardQuestionId(null);
  }

  function saveStandardRefQuestion() {
    if (savingRef.current || !standardRefDraft.trim() || !questionDraft.trim())
      return;
    const question = {
      standard_ref: standardRefDraft.trim(),
      question: questionDraft.trim(),
    };
    if (editingStandardQuestionId !== null) {
      setStandardRefQuestions((previous) =>
        previous.map((item) =>
          item.id === editingStandardQuestionId
            ? { ...item, ...question }
            : item,
        ),
      );
    } else {
      standardRefQuestionIdRef.current += 1;
      const id = standardRefQuestionIdRef.current;
      setStandardRefQuestions((previous) => [...previous, { id, ...question }]);
    }
    resetStandardQuestionDraft();
  }

  function editStandardRefQuestion(item: StandardRefQuestionRow) {
    if (savingRef.current) return;
    setStandardRefDraft(item.standard_ref);
    setQuestionDraft(item.question);
    setEditingStandardQuestionId(item.id);
    window.clearTimeout(questionFocusTimerRef.current);
    standardQuestionComposerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    questionFocusTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current)
        standardRefTextareaRef.current?.focus({ preventScroll: true });
    }, 350);
  }

  function deleteStandardRefQuestion(id: number) {
    if (savingRef.current) return;
    setStandardRefQuestions((previous) =>
      previous.filter((item) => item.id !== id),
    );
    if (editingStandardQuestionId === id) resetStandardQuestionDraft();
  }

  async function handleBack() {
    if (savingRef.current) return;
    if (isDirty && !savedRef.current) {
      const confirmation = await Swal.fire({
        icon: "warning",
        title: "Leave This Form?",
        text: "Unsaved changes will be lost.",
        showCancelButton: true,
        confirmButtonText: "Leave Page",
        cancelButtonText: "Continue Editing",
      });
      if (!confirmation.isConfirmed || !mountedRef.current) return;
    }
    router.push("/audit");
  }

  async function handleSave(isDraft: boolean) {
    if (savingRef.current || savedRef.current || !canSave) return;
    savingRef.current = true;
    setSavingAction(isDraft ? "draft" : "publish");
    try {
      if (
        editingStandardQuestionId !== null ||
        standardRefDraft.trim() ||
        questionDraft.trim()
      )
        throw new AuditFormValidationError(
          "Save the question using Add Question or Update Question first.",
        );
      const payload = buildAuditRequest(
        form,
        auditors,
        auditees,
        standardRefQuestions,
        isDraft,
      );
      if (auditId === null) await createAuditApi(payload);
      else await updateAuditApi(auditId, payload);
      savedRef.current = true;
      if (!mountedRef.current) return;
      setIsSaved(true);
      await Swal.fire({
        icon: "success",
        text: isDraft
          ? "The audit draft was saved successfully."
          : "The audit was saved successfully.",
        title: "Success",
        timer: 1600,
        timerProgressBar: true,
        showConfirmButton: false,
        showCancelButton: false,
        showDenyButton: false,
      });
      if (mountedRef.current) router.push("/audit");
    } catch (error) {
      if (!mountedRef.current) return;
      await Swal.fire({
        icon: error instanceof AuditFormValidationError ? "warning" : "error",
        title:
          error instanceof AuditFormValidationError
            ? "Check Required Fields"
            : "Unable to Save",
        text:
          error instanceof Error
            ? error.message
            : "An error occurred while saving the audit.",
      });
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSavingAction(null);
    }
  }

  function retryLoad() {
    if (isLoading || savingRef.current) return;
    setIsLoading(true);
    setLoadError(null);
    setLoadVersion((previous) => previous + 1);
  }

  function openUploadExcelModal() {
    if (savingRef.current) return;
    setExcelFile(null);
    setUploadExcelError("");
    setIsUploadExcelOpen(true);
  }

  function closeUploadExcelModal() {
    setIsUploadExcelOpen(false);
    setExcelFile(null);
    setUploadExcelError("");
    if (excelInputRef.current) excelInputRef.current.value = "";
  }

  function handleExcelFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setExcelFile(null);
    setUploadExcelError("");
    if (!file) return;
    if (
      !file.name.toLowerCase().endsWith(".xlsx") ||
      file.size > MAX_EXCEL_FILE_SIZE_BYTES
    ) {
      setUploadExcelError(
        `Use an .xlsx file up to ${MAX_EXCEL_FILE_SIZE_MB} MB.`,
      );
      event.target.value = "";
      return;
    }
    setExcelFile(file);
  }

  function handleUploadExcel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploadExcelError(
      "Excel import is not available yet. Add standard references and questions manually.",
    );
  }

  if (isLoading)
    return (
      <>
        <PageTitle title={title} />
        <div className="main-card card">
          <div className="card-body text-center py-5" role="status">
            <div className="spinner-border text-primary" />
            <p className="mt-2 mb-0">Loading audit form...</p>
          </div>
        </div>
      </>
    );
  if (loadError)
    return (
      <>
        <PageTitle title={title} />
        <div className="alert alert-danger" role="alert">
          {loadError}
        </div>
        <button
          type="button"
          className="btn btn-secondary mr-2"
          onClick={handleBack}
        >
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={retryLoad}>
          Try Again
        </button>
      </>
    );
  if (restriction || (auditId === null && !canCreateAudit))
    return (
      <>
        <PageTitle title={title} />
        <div className="alert alert-warning" role="alert">
          {restriction || "Only administrators can create audits."}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleBack}
        >
          Back to Audit
        </button>
      </>
    );

  return (
    <>
      <PageTitle title={title} />
      <div ref={formRef} className="row">
        <div className="col-md-12">
          <fieldset
            disabled={isSaving || isSaved}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <div className="main-card card mb-3">
              <div className="card-header">
                <h6 className="card-title m-0 p-0">General information</h6>
              </div>
              <div className="card-body">
                <div className="form-row">
                  <div className="col-md-6">
                    <div className="position-relative form-group">
                      <label htmlFor="title" className="aldis-required-label">
                        Title
                      </label>
                      <input
                        id="title"
                        name="title"
                        type="text"
                        className="form-control"
                        placeholder="Title here..."
                        value={form.title}
                        onChange={(event) =>
                          updateForm("title", event.target.value)
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="position-relative form-group">
                      <label
                        htmlFor="iso_standard"
                        className="aldis-required-label"
                      >
                        ISO
                      </label>
                      <select
                        data-hide-search="false"
                        data-allow-clear="false"
                        id="iso_standard"
                        name="iso_standard"
                        className="form-control aldis-select2"
                        data-placeholder="Select ISO standard"
                        style={{ width: "100%" }}
                        value={form.isoStandardId}
                        onChange={(event) =>
                          updateForm("isoStandardId", event.target.value)
                        }
                        disabled={isSaving || isSaved}
                        required
                      >
                        <option value="" />
                        {standards.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="position-relative form-group">
                      <label
                        htmlFor="department"
                        className="aldis-required-label"
                      >
                        Department
                      </label>
                      <select
                        data-hide-search="false"
                        data-allow-clear="false"
                        id="department"
                        name="department"
                        className="form-control aldis-select2"
                        data-placeholder="Select department"
                        style={{ width: "100%" }}
                        value={form.departmentId}
                        onChange={(event) =>
                          updateForm("departmentId", event.target.value)
                        }
                        disabled={isSaving || isSaved}
                        required
                      >
                        <option value="" />
                        {departments.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="position-relative form-group">
                      <label htmlFor="date" className="aldis-required-label">
                        Date
                      </label>
                      <input
                        id="date"
                        name="date"
                        type="date"
                        className="form-control"
                        value={form.auditDate}
                        onChange={(event) =>
                          updateForm("auditDate", event.target.value)
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="position-relative form-group">
                      <label htmlFor="time" className="aldis-required-label">
                        Time
                      </label>
                      <input
                        id="time"
                        name="time"
                        type="time"
                        step="1"
                        className="form-control"
                        value={form.auditTime}
                        onChange={(event) =>
                          updateForm("auditTime", event.target.value)
                        }
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="main-card card mb-3">
              <div className="card-header">
                <h6 className="card-title m-0 p-0">Auditor And Auditee</h6>
              </div>
              <div className="card-body">
                <div className="form-row">
                  <div className="col-md-6">
                    <div className="position-relative form-group">
                      <label
                        htmlFor="auditors"
                        className="aldis-required-label"
                      >
                        Auditor
                      </label>
                      <select
                        id="auditors"
                        name="auditors[]"
                        className="form-control aldis-select2"
                        data-placeholder="Select auditor"
                        data-allow-clear="true"
                        style={{ width: "100%" }}
                        multiple
                        value={auditors}
                        onChange={(event) => handleAuditorsChange(event.target)}
                        disabled={isSaving || isSaved}
                      >
                        {people.map((person) => (
                          <option
                            key={person.id}
                            value={person.id}
                            disabled={auditees.includes(String(person.id))}
                          >
                            {person.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="position-relative form-group">
                      <label
                        htmlFor="auditees"
                        className="aldis-required-label"
                      >
                        Auditee
                      </label>
                      <select
                        id="auditees"
                        name="auditees[]"
                        className="form-control aldis-select2"
                        data-placeholder="Select auditee"
                        data-allow-clear="true"
                        style={{ width: "100%" }}
                        multiple
                        value={auditees}
                        onChange={(event) => handleAuditeesChange(event.target)}
                        disabled={isSaving || isSaved}
                      >
                        {people.map((person) => (
                          <option
                            key={person.id}
                            value={person.id}
                            disabled={auditors.includes(String(person.id))}
                          >
                            {person.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="main-card card">
              <div className="card-header d-flex justify-content-between">
                <h6 className="card-title m-0 p-0">
                  Standard References And Questions
                </h6>
                <button
                  type="button"
                  className="btn-hover-shine btn btn-success"
                  onClick={openUploadExcelModal}
                >
                  <i className="ion-android-arrow-up mr-2" />
                  Upload Excel
                </button>
              </div>
              <div className="card-body">
                <div
                  ref={standardQuestionComposerRef}
                  className={`standard-question-composer ${editingStandardQuestionId !== null ? "is-editing" : ""}`}
                >
                  {editingStandardQuestionId !== null && (
                    <div className="aldis-editing-indicator mb-3">
                      <div className="d-flex align-items-center">
                        <div className="aldis-editing-indicator-icon mr-2">
                          <i className="lnr-pencil" />
                        </div>
                        <div>
                          <div className="font-weight-bold">
                            Editing Standard Reference & Question
                          </div>
                          <div className="aldis-editing-indicator-text">
                            Update the fields below, then click Update Question
                            to save your changes.
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="form-row">
                    <div className="col-md-5">
                      <div className="position-relative form-group">
                        <label htmlFor="standard_ref">Standard Reference</label>
                        <textarea
                          ref={standardRefTextareaRef}
                          id="standard_ref"
                          name="standard_ref"
                          className="form-control aldis-textarea-standard-ref-question"
                          placeholder="Standard reference here..."
                          value={standardRefDraft}
                          onChange={(event) =>
                            setStandardRefDraft(event.target.value)
                          }
                        />
                      </div>
                    </div>
                    <div className="col-md-7">
                      <div className="position-relative form-group">
                        <label htmlFor="question">Question</label>
                        <textarea
                          id="question"
                          name="question"
                          className="form-control aldis-textarea-standard-ref-question"
                          placeholder="Question here..."
                          value={questionDraft}
                          onChange={(event) =>
                            setQuestionDraft(event.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                  <div className="d-flex justify-content-end">
                    {editingStandardQuestionId !== null && (
                      <button
                        type="button"
                        className="btn-hover-shine btn btn-secondary mr-2"
                        onClick={resetStandardQuestionDraft}
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-hover-shine btn btn-primary"
                      onClick={saveStandardRefQuestion}
                      disabled={
                        !standardRefDraft.trim() || !questionDraft.trim()
                      }
                    >
                      <i
                        className={`${editingStandardQuestionId !== null ? "lnr-checkmark-circle" : "ion-android-add"} mr-2`}
                      />
                      {editingStandardQuestionId !== null
                        ? "Update Question"
                        : "Add Question"}
                    </button>
                  </div>
                </div>

                {standardRefQuestions.length > 0 && (
                  <>
                    <div className="divider mt-4" />
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="mb-0 font-weight-bold">Added Questions</h6>
                      <span className="badge badge-pill badge-primary">
                        {standardRefQuestions.length}
                      </span>
                    </div>
                    <div className="table-responsive">
                      <table className="table table-hover table-bordered mb-0">
                        <thead>
                          <tr>
                            <th className="text-center" style={{ width: 60 }}>
                              No
                            </th>
                            <th style={{ width: "35%" }}>Standard Reference</th>
                            <th>Question</th>
                            <th className="text-center" style={{ width: 110 }}>
                              Action
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {standardRefQuestions.map((item, index) => (
                            <tr key={item.id}>
                              <td className="text-center align-middle">
                                {displayTableValue(index + 1)}
                              </td>
                              <td className="align-middle">
                                {displayTableValue(item.standard_ref)}
                              </td>
                              <td className="align-middle">
                                {displayTableValue(item.question)}
                              </td>
                              <td className="text-center align-middle">
                                <div className="d-flex justify-content-center align-items-center">
                                  <button
                                    type="button"
                                    className="btn-icon btn-icon-only btn-hover-shine btn btn-warning btn-sm mr-2"
                                    onClick={() =>
                                      editStandardRefQuestion(item)
                                    }
                                    title="Edit"
                                    aria-label="Edit"
                                  >
                                    <i className="lnr-pencil" />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-icon btn-icon-only btn-hover-shine btn btn-danger btn-sm"
                                    onClick={() =>
                                      deleteStandardRefQuestion(item.id)
                                    }
                                    title="Delete"
                                    aria-label="Delete"
                                  >
                                    <i className="lnr-trash" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
              <div className="card-footer d-flex justify-content-end aldis-gap-2">
                <button
                  type="button"
                  className="btn-hover-shine btn btn-secondary"
                  onClick={handleBack}
                >
                  Back
                </button>
                <div
                  className="aldis-tooltip-wrapper"
                  data-tooltip="Save as a draft. You can continue editing this data later."
                >
                  <button
                    type="button"
                    className="btn-hover-shine btn btn-success"
                    onClick={() => handleSave(true)}
                    disabled={!canSave}
                  >
                    {savingAction === "draft" ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm mr-1"
                          aria-hidden="true"
                        />
                        Saving...
                      </>
                    ) : (
                      "Save Draft"
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-hover-shine btn btn-primary"
                  onClick={() => handleSave(false)}
                  disabled={!canSave}
                >
                  {savingAction === "publish" ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm mr-1"
                        aria-hidden="true"
                      />
                      Saving...
                    </>
                  ) : (
                    "Save"
                  )}
                </button>
              </div>
            </div>
          </fieldset>
        </div>
      </div>

      {isUploadExcelOpen && (
        <ModalPortal>
          <div
            className="aldis-modal-backdrop"
            onClick={closeUploadExcelModal}
          />
          <div
            className="modal aldis-modal show"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="excel-modal-title"
          >
            <div className="modal-dialog aldis-modal-dialog aldis-modal-md">
              <form className="modal-content" onSubmit={handleUploadExcel}>
                <div className="modal-header">
                  <h5 id="excel-modal-title" className="modal-title">
                    Upload Excel
                  </h5>
                  <button
                    type="button"
                    className="close"
                    aria-label="Close"
                    onClick={closeUploadExcelModal}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>
                <div className="modal-body">
                  <div className="alert alert-warning mb-3">
                    Only <strong>.xlsx</strong> files are allowed, with a
                    maximum file size of{" "}
                    <strong>{MAX_EXCEL_FILE_SIZE_MB} MB</strong>.
                  </div>
                  <div className="position-relative form-group">
                    <label htmlFor="excel_file">Excel File</label>
                    <div className="aldis-file-upload">
                      <input
                        ref={excelInputRef}
                        id="excel_file"
                        name="excel_file"
                        type="file"
                        className="aldis-file-upload-input"
                        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        onChange={handleExcelFileChange}
                        required
                      />
                      <label
                        htmlFor="excel_file"
                        className="aldis-file-upload-control"
                      >
                        <span className="aldis-file-upload-button">
                          <i className="lnr-upload mr-2" />
                          Browse
                        </span>
                        <span
                          className={`aldis-file-upload-name ${excelFile ? "has-file" : ""}`}
                        >
                          {excelFile ? excelFile.name : "No file selected"}
                        </span>
                      </label>
                    </div>
                    <small className="form-text text-muted mt-2">
                      Please use the provided Excel template to ensure the data
                      format is correct.
                    </small>
                  </div>
                  {uploadExcelError && (
                    <div className="alert alert-danger mb-3" role="alert">
                      {uploadExcelError}
                    </div>
                  )}
                  <a
                    href="/templates/audit-standard-question-template.xlsx"
                    download
                    className="btn-hover-shine btn btn-outline-success"
                  >
                    <i className="lnr-download mr-2" />
                    Download Template Excel
                  </a>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-hover-shine btn btn-secondary"
                    onClick={closeUploadExcelModal}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-hover-shine btn btn-primary"
                    disabled={!excelFile}
                  >
                    Upload
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}

export default function CreateAuditClient() {
  return (
    <>
      <UiStandards />
      <CreateAuditClientContent />
    </>
  );
}
