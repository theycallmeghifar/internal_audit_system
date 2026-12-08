"use client";

import UiStandards from "@/components/common/UiStandards";
import { displayTableValue, statusBadgeClass } from "@/lib/ui/presentation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import Swal from "@/lib/ui/alerts";
import {
  getAuditsApi,
  startAuditApi,
  type AuditListItem,
} from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";
import {
  getDepartmentsApi,
  type DepartmentItem,
} from "@/lib/api/departmentApi";
import { getUsersApi, type UserItem } from "@/lib/api/userApi";

type AuditTab = "not-started" | "open" | "closed";
type AuditDisplayLabels = {
  departmentCodes: Record<number, string>;
  userNicknames: Record<number, string>;
};

function createAuditDisplayLabels(
  departments: DepartmentItem[],
  users: UserItem[],
): AuditDisplayLabels {
  return {
    departmentCodes: Object.fromEntries(
      departments.map((department) => [
        department.id,
        department.code?.trim() || "NA",
      ]),
    ),
    userNicknames: Object.fromEntries(
      users.map((user) => [user.id, user.nickname?.trim() || "NA"]),
    ),
  };
}

type AuditFilterValues = {
  startPeriod: string;
  endPeriod: string;
  departmentId: string;
  isoStandardId: string;
};
type FilterOption = { id: number; name: string };
type DataTableInstance = {
  destroy: () => void;
  columns: { adjust: () => DataTableInstance };
  responsive?: { recalc: () => void };
};
type JQueryElement = {
  DataTable: (options?: Record<string, unknown>) => DataTableInstance;
  trigger?: (event: string) => unknown;
};
type JQueryStatic = {
  (element: HTMLElement): JQueryElement;
  fn?: { dataTable?: { isDataTable?: (element: HTMLElement) => boolean } };
};
type DataTableWindow = Window & { jQuery?: JQueryStatic; $?: JQueryStatic };

const AUDIT_TABS: { key: AuditTab; label: string }[] = [
  { key: "not-started", label: "Not Yet Started" },
  { key: "open", label: "Open" },
  { key: "closed", label: "Closed" },
];

const AUDIT_ACTIONS = [
  {
    key: "edit",
    permission: "canEdit",
    label: "Edit Audit",
    route: "/audit/create",
    color: "warning",
  },
  {
    key: "start",
    permission: "canStart",
    label: "Start Audit",
    route: null,
    color: "success",
  },
  {
    key: "fill",
    permission: "canFillAudit",
    label: "Fill Audit",
    route: "/audit/fill",
    color: "primary",
  },
  {
    key: "improvement",
    permission: "canFillImprovement",
    label: "Fill Improvement",
    route: "/audit/improvement/fill",
    color: "warning",
  },
  {
    key: "review",
    permission: "canReviewImprovement",
    label: "Review Improvement",
    route: "/audit/improvement/review",
    color: "info",
  },
  {
    key: "summary",
    permission: "canViewSummary",
    label: "View Summary",
    route: "/audit/viewSummary",
    color: "success",
  },
] as const;

type AuditAction = (typeof AUDIT_ACTIONS)[number]["key"];
const EMPTY_FILTERS: AuditFilterValues = {
  startPeriod: "",
  endPeriod: "",
  departmentId: "",
  isoStandardId: "",
};

function getAuditTab(status: string): AuditTab | null {
  switch ((status ?? "").trim().toLowerCase()) {
    case "draft":
    case "not yet started":
      return "not-started";
    case "open":
      return "open";
    case "closed":
      return "closed";
    default:
      return null;
  }
}

async function getAuditListWithDrafts(
  includeDrafts: boolean,
  signal: AbortSignal,
): Promise<AuditListItem[]> {
  const [audits, drafts] = await Promise.all([
    getAuditsApi({}, signal),
    includeDrafts
      ? getAuditsApi({ status: "Draft" }, signal)
      : Promise.resolve([]),
  ]);
  return Array.from(
    new Map([...audits, ...drafts].map((audit) => [audit.id, audit])).values(),
  );
}

function getAuditStartTime(audit: AuditListItem): number | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(audit.auditDate) ||
    !audit.auditTime ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,7})?)?$/.test(
      audit.auditTime,
    )
  )
    return null;
  const date = new Date(`${audit.auditDate}T${audit.auditTime}`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getFullYear() !== Number(audit.auditDate.slice(0, 4)) ||
    date.getMonth() + 1 !== Number(audit.auditDate.slice(5, 7)) ||
    date.getDate() !== Number(audit.auditDate.slice(8, 10))
  )
    return null;
  return date.getTime();
}

function getAuditActions(audit: AuditListItem, now: number) {
  if ((audit.status ?? "").trim().toLowerCase() === "draft") {
    return AUDIT_ACTIONS.filter(
      (action) => action.key === "edit" && audit.permissions.canEdit,
    );
  }
  if ((audit.status ?? "").trim().toLowerCase() === "not yet started") {
    const startTime = getAuditStartTime(audit);
    const canEnter = audit.isStarted
      ? audit.permissions.canFillAudit
      : audit.permissions.canStart;
    return AUDIT_ACTIONS.filter(
      (action) =>
        action.key === "start" &&
        canEnter &&
        startTime !== null &&
        now >= startTime,
    ).map((action) => ({
      ...action,
      label: audit.isStarted ? "Resume Audit" : action.label,
    }));
  }
  return AUDIT_ACTIONS.filter(
    (action) => audit.permissions[action.permission] === true,
  );
}

function getAuditAvailability(audit: AuditListItem, now: number): string {
  if ((audit.status ?? "").trim().toLowerCase() !== "not yet started") {
    return "No actions available";
  }
  const permitted = audit.isStarted
    ? audit.permissions.canFillAudit
    : audit.permissions.canStart;
  if (!permitted) return "No actions available";
  const startTime = getAuditStartTime(audit);
  if (startTime === null) return "Schedule unavailable";
  if (now >= startTime) return "No actions available";
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(startTime));
  return `Available on ${date}`;
}

function useAuditClock(audits: AuditListItem[]): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      const current = Date.now();
      const upcoming = audits
        .filter(
          (audit) =>
            (audit.status ?? "").trim().toLowerCase() === "not yet started",
        )
        .map(getAuditStartTime)
        .filter((time): time is number => time !== null && time > current);
      if (upcoming.length) {
        timer = window.setTimeout(
          () => {
            setNow(Date.now());
            schedule();
          },
          Math.min(Math.min(...upcoming) - current + 10, 2147483647),
        );
      }
    }
    function updateClock() {
      setNow(Date.now());
      schedule();
    }
    timer = window.setTimeout(updateClock, 0);
    window.addEventListener("focus", updateClock);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", updateClock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [audits]);

  return now;
}

function getFilterOptions(
  audits: AuditListItem[],
  type: "department" | "isoStandard",
): FilterOption[] {
  const options = new Map<number, string>();
  for (const audit of audits) {
    const id = type === "department" ? audit.departmentId : audit.isoStandardId;
    const name = audit[type];
    if (id && name) {
      options.set(id, name);
    }
  }
  return Array.from(options, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

function isPeriodInvalid(filters: AuditFilterValues): boolean {
  return Boolean(
    filters.startPeriod &&
    filters.endPeriod &&
    filters.startPeriod > filters.endPeriod,
  );
}

function filterAudits(
  audits: AuditListItem[],
  tab: AuditTab,
  filters: AuditFilterValues,
): AuditListItem[] {
  if (isPeriodInvalid(filters)) return [];
  return audits.filter((audit) => {
    const period = audit.auditDate.slice(0, 7);
    return (
      getAuditTab(audit.status) === tab &&
      (!filters.startPeriod || period >= filters.startPeriod) &&
      (!filters.endPeriod || period <= filters.endPeriod) &&
      (!filters.departmentId ||
        audit.departmentId === Number(filters.departmentId)) &&
      (!filters.isoStandardId ||
        audit.isoStandardId === Number(filters.isoStandardId))
    );
  });
}

function formatAuditDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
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

function CardLoader() {
  return (
    <div
      className="aldis-card-loader"
      role="status"
      aria-label="Loading audit list"
    >
      <div className="aldis-card-loader-content">
        <div className="page-loader-bars">
          <span className="page-loader-bar" />
          <span className="page-loader-bar" />
          <span className="page-loader-bar" />
        </div>
      </div>
    </div>
  );
}

function AuditFilter({
  tab,
  values,
  departments,
  standards,
  onChange,
  onReset,
}: {
  tab: AuditTab;
  values: AuditFilterValues;
  departments: FilterOption[];
  standards: FilterOption[];
  onChange: (field: keyof AuditFilterValues, value: string) => void;
  onReset: () => void;
}) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const filterId = `audit-filter-${tab}`;

  useEffect(() => {
    const browser = window as DataTableWindow;
    const jq = browser.jQuery ?? browser.$;
    if (!jq) return;
    filterRef.current
      ?.querySelectorAll<HTMLSelectElement>("select.aldis-select2")
      .forEach((select) => {
        jq(select).trigger?.("change.select2");
      });
  }, [values.departmentId, values.isoStandardId, departments, standards, tab]);

  return (
    <div ref={filterRef} className="accordion-wrapper mb-3">
      <div className="card">
        <div className="card-header d-flex align-items-center">
          <button
            type="button"
            className="text-left m-0 p-0 btn btn-link btn-block d-flex align-items-center justify-content-between"
            aria-expanded={isFilterOpen}
            aria-controls={`${filterId}-content`}
            onClick={() => setIsFilterOpen((previous) => !previous)}
          >
            <span className="card-title m-0 p-0">Filter</span>
            <i
              className={`lnr lnr-chevron-down aldis-accordion-chevron ${isFilterOpen ? "is-open" : ""}`}
            />
          </button>
        </div>
        <div
          id={`${filterId}-content`}
          className={`collapse ${isFilterOpen ? "show" : ""}`}
        >
          <div className="card-body">
            <div className="form-row align-items-end">
              <div className="col-md-2 col-sm-6">
                <div className="position-relative form-group mb-md-0">
                  <label htmlFor={`${filterId}-start`}>From Audit Period</label>
                  <input
                    id={`${filterId}-start`}
                    type="month"
                    className="form-control"
                    value={values.startPeriod}
                    max={values.endPeriod || undefined}
                    onChange={(event) =>
                      onChange("startPeriod", event.target.value)
                    }
                  />
                </div>
              </div>
              <div className="col-md-2 col-sm-6">
                <div className="position-relative form-group mb-md-0">
                  <label htmlFor={`${filterId}-end`}>To Audit Period</label>
                  <input
                    id={`${filterId}-end`}
                    type="month"
                    className="form-control"
                    value={values.endPeriod}
                    min={values.startPeriod || undefined}
                    onChange={(event) =>
                      onChange("endPeriod", event.target.value)
                    }
                  />
                </div>
              </div>
              <div className="col-md-3 col-sm-6">
                <div className="position-relative form-group mb-md-0">
                  <label htmlFor={`${filterId}-department`}>Department</label>
                  <select
                    data-hide-search="false"
                    id={`${filterId}-department`}
                    className="form-control aldis-select2"
                    style={{ width: "100%" }}
                    data-placeholder="Select Department"
                    data-allow-clear="false"
                    value={values.departmentId}
                    onChange={(event) =>
                      onChange("departmentId", event.target.value)
                    }
                  >
                    <option value="" />
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-md-3 col-sm-6">
                <div className="position-relative form-group mb-md-0">
                  <label htmlFor={`${filterId}-standard`}>ISO Standard</label>
                  <select
                    data-hide-search="false"
                    id={`${filterId}-standard`}
                    className="form-control aldis-select2"
                    style={{ width: "100%" }}
                    data-placeholder="Select ISO Standard"
                    data-allow-clear="false"
                    value={values.isoStandardId}
                    onChange={(event) =>
                      onChange("isoStandardId", event.target.value)
                    }
                  >
                    <option value="" />
                    {standards.map((standard) => (
                      <option key={standard.id} value={standard.id}>
                        {standard.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="col-md-2 col-sm-12">
                <button
                  type="button"
                  className="btn-hover-shine btn btn-shadow btn-secondary"
                  onClick={onReset}
                >
                  <i className="lnr-undo mr-2" />
                  Reset Filter
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AuditTable({
  audits,
  displayLabels,
  now,
  startingAuditId,
  onAction,
}: {
  audits: AuditListItem[];
  displayLabels: AuditDisplayLabels;
  now: number;
  startingAuditId: number | null;
  onAction: (action: AuditAction, audit: AuditListItem) => void;
}) {
  const tableRef = useRef<HTMLTableElement>(null);

  useEffect(() => {
    let active = true;
    let attempts = 0;
    let timer: number | undefined;
    let adjustTimer: number | undefined;
    let instance: DataTableInstance | null = null;

    function initialize() {
      if (!active) return;
      const table = tableRef.current;
      const browser = window as DataTableWindow;
      const jq = browser.jQuery ?? browser.$;

      if (
        !table ||
        !jq ||
        !jq.fn?.dataTable?.isDataTable ||
        typeof jq(table).DataTable !== "function"
      ) {
        if (attempts++ < 50) timer = window.setTimeout(initialize, 100);
        return;
      }

      try {
        instance = jq.fn.dataTable.isDataTable(table)
          ? jq(table).DataTable()
          : jq(table).DataTable({
              pageLength: 10,
              lengthMenu: [10, 25, 50, 100],
              autoWidth: false,
              responsive: true,
              language: {
                emptyTable: "No audits match this tab and its filters.",
                zeroRecords: "No audits match your search.",
              },
            });
        adjustTimer = window.setTimeout(() => {
          if (!active || !instance) return;
          instance.columns.adjust();
          instance.responsive?.recalc();
        }, 150);
      } catch (error) {
        console.error("Failed to initialize audit table.", error);
      }
    }

    timer = window.setTimeout(initialize, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(adjustTimer);
      try {
        instance?.destroy();
      } catch (error) {
        console.error("Failed to clean up audit table.", error);
      }
    };
  }, []);

  function handleTableClick(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>(
      "button[data-audit-action]",
    );
    if (
      !button ||
      !event.currentTarget.contains(button) ||
      button.disabled ||
      startingAuditId !== null
    )
      return;
    const action = AUDIT_ACTIONS.find(
      (item) => item.key === button.dataset.auditAction,
    );
    const audit = audits.find(
      (item) => item.id === Number(button.dataset.auditId),
    );
    if (
      !action ||
      !audit ||
      !getAuditActions(audit, Date.now()).some(
        (item) => item.key === action.key,
      )
    )
      return;
    onAction(action.key, audit);
  }

  return (
    <div className="table-responsive" onClick={handleTableClick}>
      <table
        ref={tableRef}
        className="table table-hover table-striped table-bordered"
        style={{ width: "100%" }}
      >
        <thead>
          <tr>
            <th>No</th>
            <th>Audit Title</th>
            <th>ISO Standard</th>
            <th>Department</th>
            <th>Auditor</th>
            <th>Auditee</th>
            <th>Date</th>
            <th>Time</th>
            <th className="text-center">Status</th>
            <th className="text-center">Action</th>
          </tr>
        </thead>
        <tbody>
          {audits.map((audit, index) => {
            const actions = getAuditActions(audit, now);
            return (
              <tr key={audit.id}>
                <td>{displayTableValue(index + 1)}</td>
                <td>{displayTableValue(audit.title)}</td>
                <td>{displayTableValue(audit.isoStandard)}</td>
                <td>
                  {displayTableValue(
                    (audit.departmentId &&
                      displayLabels.departmentCodes[audit.departmentId]) ||
                      "-",
                  )}
                </td>
                <td>
                  {displayTableValue(
                    (audit.auditors ?? [])
                      .map(
                        (person) =>
                          displayLabels.userNicknames[person.id] || "NA",
                      )
                      .join(", ") || "-",
                  )}
                </td>
                <td>
                  {displayTableValue(
                    (audit.auditees ?? [])
                      .map(
                        (person) =>
                          displayLabels.userNicknames[person.id] || "NA",
                      )
                      .join(", ") || "-",
                  )}
                </td>
                <td>{displayTableValue(formatAuditDate(audit.auditDate))}</td>
                <td>
                  {displayTableValue(audit.auditTime?.slice(0, 5) || "-")}
                </td>
                <td className="text-center">
                  <span
                    className={`badge badge-pill ${statusBadgeClass(audit.displayStatus || audit.status)}`}
                  >
                    {displayTableValue(audit.displayStatus || audit.status)}
                  </span>
                </td>
                <td className="text-center">
                  <div className="d-flex flex-wrap justify-content-center align-items-center aldis-gap-1">
                    {actions.length === 0 && (
                      <span className="text-muted small" role="status">
                        {getAuditAvailability(audit, now)}
                      </span>
                    )}
                    {actions.map((action) => (
                      <button
                        key={action.key}
                        type="button"
                        data-audit-action={action.key}
                        data-audit-id={audit.id}
                        className={`btn-hover-shine btn btn-shadow btn-${action.color} btn-sm`}
                        disabled={startingAuditId !== null}
                      >
                        {action.key === "start" &&
                        startingAuditId === audit.id ? (
                          <>
                            <span
                              className="spinner-border spinner-border-sm mr-1"
                              aria-hidden="true"
                            />
                            Starting...
                          </>
                        ) : (
                          action.label
                        )}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AuditClientContent() {
  const router = useRouter();
  const [audits, setAudits] = useState<AuditListItem[]>([]);
  const [displayLabels, setDisplayLabels] = useState<AuditDisplayLabels>({
    departmentCodes: {},
    userNicknames: {},
  });
  const [activeTab, setActiveTab] = useState<AuditTab>("not-started");
  const [filtersByTab, setFiltersByTab] = useState<
    Record<AuditTab, AuditFilterValues>
  >({
    "not-started": { ...EMPTY_FILTERS },
    open: { ...EMPTY_FILTERS },
    closed: { ...EMPTY_FILTERS },
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [dataVersion, setDataVersion] = useState(0);
  const [startingAuditId, setStartingAuditId] = useState<number | null>(null);
  const canCreateAudit = useSyncExternalStore(
    subscribeAuthSession,
    getCanCreateAuditSnapshot,
    getServerCanCreateAuditSnapshot,
  );
  const startingRef = useRef(false);
  const mountedRef = useRef(false);
  const filters = filtersByTab[activeTab];
  const departments = useMemo(
    () => getFilterOptions(audits, "department"),
    [audits],
  );
  const standards = useMemo(
    () => getFilterOptions(audits, "isoStandard"),
    [audits],
  );
  const visibleAudits = useMemo(
    () => filterAudits(audits, activeTab, filters),
    [audits, activeTab, filters],
  );
  const now = useAuditClock(audits);
  const invalidPeriod = isPeriodInvalid(filters);
  const unknownStatuses = useMemo(
    () =>
      Array.from(
        new Set(
          audits
            .filter((audit) => getAuditTab(audit.status) === null)
            .map((audit) => audit.status),
        ),
      ),
    [audits],
  );
  const tableKey = JSON.stringify([
    activeTab,
    dataVersion,
    filters,
    visibleAudits.map((audit) =>
      getAuditActions(audit, now).map((action) => action.key),
    ),
  ]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      getAuditListWithDrafts(canCreateAudit, controller.signal),
      getDepartmentsApi(),
      getUsersApi(),
    ])
      .then(([data, departmentData, userData]) => {
        if (!active) return;
        setAudits(data);
        setDisplayLabels(createAuditDisplayLabels(departmentData, userData));
        setError(null);
        setDataVersion((previous) => previous + 1);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the audit list.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshVersion, canCreateAudit]);

  function refreshAudits() {
    if (isLoading || startingRef.current) return;
    setIsLoading(true);
    setError(null);
    setRefreshVersion((previous) => previous + 1);
  }

  function updateFilter(field: keyof AuditFilterValues, value: string) {
    setFiltersByTab((previous) => ({
      ...previous,
      [activeTab]: { ...previous[activeTab], [field]: value },
    }));
  }

  function resetFilters() {
    setFiltersByTab((previous) => ({
      ...previous,
      [activeTab]: { ...EMPTY_FILTERS },
    }));
  }

  async function handleAction(actionKey: AuditAction, audit: AuditListItem) {
    if (startingRef.current) return;
    const action = getAuditActions(audit, Date.now()).find(
      (item) => item.key === actionKey,
    );
    if (!action) return;

    if (action.key === "start" && audit.isStarted) {
      router.push(`/audit/fill?id=${audit.id}`);
      return;
    }

    if (action.key !== "start") {
      router.push(`${action.route}?id=${audit.id}`);
      return;
    }

    startingRef.current = true;
    setStartingAuditId(audit.id);

    try {
      const confirmation = await Swal.fire({
        title: "Start Audit?",
        text: `Start audit "${audit.title}"?`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Start Audit",
        cancelButtonText: "Cancel",
      });
      if (!confirmation.isConfirmed || !mountedRef.current) return;
      if (
        !getAuditActions(audit, Date.now()).some((item) => item.key === "start")
      )
        return;
      if (!audit.isStarted) await startAuditApi(audit.id);
      if (mountedRef.current) router.push(`/audit/fill?id=${audit.id}`);
    } catch (requestError) {
      if (mountedRef.current)
        await Swal.fire(
          "Unable to Start Audit",
          requestError instanceof Error
            ? requestError.message
            : "Please try again.",
          "error",
        );
    } finally {
      startingRef.current = false;
      if (mountedRef.current) setStartingAuditId(null);
    }
  }

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-note2 icon-gradient bg-malibu-beach" />
            </div>
            <div>Audit</div>
          </div>
          <div className="page-title-actions">
            {canCreateAudit && (
              <Link
                href="/audit/create"
                className="mb-2 mr-2 btn-hover-shine btn btn-shadow btn-primary"
              >
                <i className="ion-android-add mr-2" />
                Create Audit
              </Link>
            )}
            <button
              type="button"
              className="mb-2 btn btn-outline-primary"
              onClick={refreshAudits}
              disabled={isLoading || startingAuditId !== null}
            >
              <i className="pe-7s-refresh mr-1" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <ul
        className="body-tabs body-tabs-layout tabs-animated body-tabs-animated nav"
        role="tablist"
        aria-label="Audit status"
      >
        {AUDIT_TABS.map((tab) => (
          <li key={tab.key} className="nav-item" role="presentation">
            <button
              id={`audit-tab-${tab.key}`}
              type="button"
              role="tab"
              className={`nav-link ${activeTab === tab.key ? "show active" : ""}`}
              aria-selected={activeTab === tab.key}
              aria-controls="audit-panel"
              style={{
                border: 0,
                background: "transparent",
                appearance: "none",
              }}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div
        id="audit-panel"
        role="tabpanel"
        aria-labelledby={`audit-tab-${activeTab}`}
      >
        <AuditFilter
          key={activeTab}
          tab={activeTab}
          values={filters}
          departments={departments}
          standards={standards}
          onChange={updateFilter}
          onReset={resetFilters}
        />
        {invalidPeriod && (
          <div className="alert alert-warning" role="alert">
            The start period must not be later than the end period.
          </div>
        )}
        {unknownStatuses.length > 0 && (
          <div className="alert alert-warning" role="alert">
            The following audit statuses cannot be displayed in the tabs:{" "}
            {unknownStatuses.join(", ")}.
          </div>
        )}
        {error && (
          <div
            className="alert alert-danger d-flex align-items-center justify-content-between"
            role="alert"
          >
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-danger ml-2"
              disabled={isLoading || startingAuditId !== null}
              onClick={refreshAudits}
            >
              Try Again
            </button>
          </div>
        )}

        <div
          className="main-card card aldis-card-loading-wrapper"
          aria-busy={isLoading}
          style={{ minHeight: 180 }}
        >
          {isLoading && <CardLoader />}
          <div className="card-body">
            <AuditTable
              key={tableKey}
              audits={visibleAudits}
              displayLabels={displayLabels}
              now={now}
              startingAuditId={startingAuditId}
              onAction={handleAction}
            />
          </div>
        </div>
      </div>
    </>
  );
}

export default function AuditClient() {
  return (
    <>
      <UiStandards />
      <AuditClientContent />
    </>
  );
}
