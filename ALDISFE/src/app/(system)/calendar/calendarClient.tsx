"use client";

import UiStandards from "@/components/common/UiStandards";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAuditsApi, type AuditListItem } from "@/lib/api/auditApi";
import Swal from "@/lib/ui/alerts";

type CalendarEvent = {
  id: number;
  title: string;
  start: string;
  color: string;
  textColor: string;
  extendedProps: {
    audit: AuditListItem;
  };
};

type JQueryCalendarElement = {
  fullCalendar?: (
    optionsOrMethod?: Record<string, unknown> | string,
    ...args: unknown[]
  ) => JQueryCalendarElement;
};

type JQueryStatic = {
  (element: HTMLElement | string): JQueryCalendarElement;
};

type CalendarWindow = Window & {
  jQuery?: JQueryStatic;
  $?: JQueryStatic;
};

function getEventColors(status: string): { color: string; textColor: string } {
  const key = status.trim().toLowerCase();
  if (key === "closed") return { color: "#28613a", textColor: "#ffffff" };
  if (key === "open") return { color: "#006f9e", textColor: "#ffffff" };
  return { color: "#5257a3", textColor: "#ffffff" };
}

function getTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function CalendarClientContent() {
  const calendarRef = useRef<HTMLDivElement>(null);
  const [audits, setAudits] = useState<AuditListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshVersion((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    getAuditsApi({}, controller.signal)
      .then((data) => {
        if (!active) return;
        setAudits(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError"))
          return;
        setError(
          err instanceof Error ? err.message : "Unable to load audit calendar.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshVersion]);

  useEffect(() => {
    if (loading) return;

    let retryCount = 0;
    let retryTimer: number | null = null;
    let isMounted = true;

    const events: CalendarEvent[] = audits.map((audit) => {
      const colors = getEventColors(audit.status);
      const timePart = audit.auditTime ? `T${audit.auditTime.slice(0, 8)}` : "";
      const deptSuffix = audit.department ? ` (${audit.department})` : "";
      return {
        id: audit.id,
        title: `${audit.title}${deptSuffix}`,
        start: `${audit.auditDate}${timePart}`,
        color: colors.color,
        textColor: colors.textColor,
        extendedProps: { audit },
      };
    });

    function initCalendar() {
      if (!isMounted) return;

      const calendarElement = calendarRef.current;
      const calendarWindow = window as CalendarWindow;
      const jq = calendarWindow.jQuery ?? calendarWindow.$;

      if (!calendarElement || !jq) {
        retry();
        return;
      }

      const calendar = jq(calendarElement);

      if (typeof calendar.fullCalendar !== "function") {
        retry();
        return;
      }

      calendar.fullCalendar("destroy");

      calendar.fullCalendar({
        themeSystem: "bootstrap4",
        height: "auto",
        contentHeight: "auto",
        editable: false,
        eventStartEditable: false,
        eventDurationEditable: false,
        droppable: false,
        eventLimit: true,
        header: {
          left: "prev,next today",
          center: "title",
          right: "month,agendaWeek,listMonth",
        },
        defaultDate: getTodayString(),
        events,
        eventClick: (calEvent: CalendarEvent) => {
          const audit = calEvent?.extendedProps?.audit;
          if (!audit) return;
          const auditors =
            audit.auditors.map((a) => a.name).join(", ") || "NA";
          const auditees =
            audit.auditees.map((a) => a.name).join(", ") || "NA";
          void Swal.fire({
            title: audit.title,
            html: `
              <div class="text-left small">
                <p class="mb-1"><strong>Status:</strong> ${audit.displayStatus || audit.status}</p>
                <p class="mb-1"><strong>Department:</strong> ${audit.department || "NA"}</p>
                <p class="mb-1"><strong>ISO Standard:</strong> ${audit.isoStandard || "NA"}</p>
                <p class="mb-1"><strong>Schedule:</strong> ${audit.auditDate}${audit.auditTime ? ` ${audit.auditTime.slice(0, 5)}` : ""}</p>
                <p class="mb-1"><strong>Auditor:</strong> ${auditors}</p>
                <p class="mb-0"><strong>Auditee:</strong> ${auditees}</p>
              </div>
            `,
            icon: "info",
            confirmButtonText: "Close",
          });
        },
      });
    }

    function retry() {
      if (retryCount >= 50) {
        console.warn("FullCalendar gagal di-init: plugin belum tersedia.");
        return;
      }

      retryCount += 1;
      retryTimer = window.setTimeout(initCalendar, 100);
    }

    retryTimer = window.setTimeout(initCalendar, 0);

    return () => {
      isMounted = false;

      if (retryTimer) {
        window.clearTimeout(retryTimer);
      }

      const calendarWindow = window as CalendarWindow;
      const jq = calendarWindow.jQuery ?? calendarWindow.$;

      if (jq) {
        const el = calendarRef.current;
        if (el) {
          const calendar = jq(el);
          if (typeof calendar.fullCalendar === "function") {
            calendar.fullCalendar("destroy");
          }
        }
      }
    };
  }, [audits, loading]);

  return (
    <>
      <div className="app-page-title">
        <div className="page-title-wrapper">
          <div className="page-title-heading">
            <div className="page-title-icon">
              <i className="pe-7s-date icon-gradient bg-malibu-beach" />
            </div>

            <div>
              Calendar
              <div className="page-title-subheading">
                Internal Audit Schedule Calendar
              </div>
            </div>
          </div>
          <div className="page-title-actions">
            <button
              type="button"
              className="mb-2 btn btn-outline-primary"
              onClick={handleRefresh}
              disabled={loading}
            >
              <i className="pe-7s-refresh mr-1"></i> Refresh
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          className="alert alert-danger d-flex align-items-center justify-content-between mb-3"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger ml-2"
            onClick={handleRefresh}
          >
            Try Again
          </button>
        </div>
      )}

      <div className="row">
        <div className="col">
          <div className="main-card card">
            <div className="card-body">
              <div className="d-flex flex-wrap align-items-center mb-3" style={{ gap: 16 }}>
                <span className="small text-muted font-weight-bold">Legend:</span>
                <span className="badge badge-pill aldis-status-badge aldis-status-notyetstarted">
                  Not Yet Started
                </span>
                <span className="badge badge-pill aldis-status-badge aldis-status-open">
                  Open
                </span>
                <span className="badge badge-pill aldis-status-badge aldis-status-closed">
                  Closed
                </span>
              </div>

              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="sr-only">Loading...</span>
                  </div>
                  <p className="mt-2 text-muted">Loading audit schedule...</p>
                </div>
              ) : (
                <div ref={calendarRef} id="calendar" />
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function CalendarClient() {
  return (
    <>
      <UiStandards />
      <CalendarClientContent />
    </>
  );
}
