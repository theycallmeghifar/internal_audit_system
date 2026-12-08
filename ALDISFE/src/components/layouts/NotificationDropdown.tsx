"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuditsApi, type AuditListItem } from "@/lib/api/auditApi";
import { getAuthUser } from "@/lib/auth";

type NotificationItem = {
  id: string;
  auditId: number;
  userName: string;
  title: string;
  description: string;
  time: string;
  href: string;
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function buildNotifications(audits: AuditListItem[]): NotificationItem[] {
  const items: NotificationItem[] = [];
  for (const audit of audits) {
    if (audit.permissions.canFillImprovement) {
      items.push({
        id: `imp-${audit.id}`,
        auditId: audit.id,
        userName: audit.auditors[0]?.name || "Auditor",
        title: "Improvement Required",
        description: `Audit "${audit.title}" membutuhkan tindakan perbaikan dari Auditee.`,
        time: audit.auditDate,
        href: `/audit/improvement/fill?id=${audit.id}`,
      });
    } else if (audit.permissions.canReviewImprovement) {
      items.push({
        id: `rev-${audit.id}`,
        auditId: audit.id,
        userName: audit.auditees[0]?.name || "Auditee",
        title: "Improvement Ready for Review",
        description: `Perbaikan pada audit "${audit.title}" siap direview oleh Auditor.`,
        time: audit.auditDate,
        href: `/audit/improvement/review?id=${audit.id}`,
      });
    } else if (audit.permissions.canStart || audit.permissions.canFillAudit) {
      items.push({
        id: `start-${audit.id}`,
        auditId: audit.id,
        userName: audit.department || "Audit Plan",
        title: audit.isStarted ? "Audit In Progress" : "Scheduled Audit Ready",
        description: `Audit "${audit.title}" siap untuk diisi checksheet.`,
        time: audit.auditDate,
        href: audit.isStarted ? `/audit/fill?id=${audit.id}` : `/audit`,
      });
    }
  }
  return items;
}

export default function NotificationDropdown() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const user = getAuthUser();
    if (!user?.id) return;

    const controller = new AbortController();
    getAuditsApi({}, controller.signal)
      .then((audits) => {
        setNotifications(buildNotifications(audits));
      })
      .catch(() => {
        // Silently ignore background notification fetch errors
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const visibleNotifications = notifications.filter(
    (item) => !dismissedIds.includes(item.id),
  );

  function handleMarkAsRead(id: string) {
    setDismissedIds((prev) => [...prev, id]);
  }

  function handleView(item: NotificationItem) {
    setIsOpen(false);
    router.push(item.href);
  }

  return (
    <div ref={dropdownRef} className={`dropdown ${isOpen ? "show" : ""}`}>
      <button
        type="button"
        className="notification-toggle p-0 mr-2 btn position-relative"
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="icon-wrapper icon-wrapper-alt rounded-circle">
          <span className="icon-wrapper-bg bg-light" />
          <i className="lnr lnr-alarm text-primary" />
        </span>
        {visibleNotifications.length > 0 && (
          <span
            className="badge badge-pill badge-danger position-absolute"
            style={{ top: -2, right: 0, fontSize: 10, padding: "2px 5px" }}
          >
            {visibleNotifications.length}
          </span>
        )}
      </button>

      <div
        tabIndex={-1}
        role="menu"
        aria-hidden={!isOpen}
        className={`dropdown-menu dropdown-menu-right dropdown-menu-lg rm-pointers notification-menu ${
          isOpen ? "show" : ""
        }`}
      >
        <div className="dropdown-menu-header">
          <div className="dropdown-menu-header-inner bg-primary">
            <div className="menu-header-content text-white">
              <h5 className="menu-header-title">Notifications</h5>
              <h6 className="menu-header-subtitle">
                {visibleNotifications.length} actionable notification
              </h6>
            </div>
          </div>
        </div>

        <div
          className="scroll-area-xs notification-scroll-area"
          style={{
            maxHeight: visibleNotifications.length > 0 ? 360 : "auto",
          }}
        >
          <div
            className="scrollbar-container p-2"
            style={{
              maxHeight: visibleNotifications.length > 0 ? 360 : "none",
              overflowY: visibleNotifications.length > 2 ? "auto" : "visible",
            }}
          >
            {visibleNotifications.map((item) => (
              <div
                key={item.id}
                className="card mb-2 shadow-sm border-0 notification-card"
              >
                <div className="card-body p-3">
                  <div className="d-flex align-items-start">
                    <div className="mr-3">
                      <div className="avatar-icon-wrapper avatar-icon-md">
                        <div className="avatar-icon rounded-circle bg-primary text-white d-flex align-items-center justify-content-center">
                          {getInitials(item.userName)}
                        </div>
                      </div>
                    </div>

                    <div className="flex-grow-1 notification-card-content">
                      <div className="d-flex align-items-start justify-content-between">
                        <div>
                          <div className="font-weight-bold text-dark">
                            {item.title}
                          </div>

                          <div className="text-muted" style={{ fontSize: 12 }}>
                            {item.userName}
                          </div>
                        </div>
                      </div>

                      <div className="text-muted small mt-2 mb-2">
                        {item.description}
                      </div>

                      <div className="d-flex align-items-center justify-content-between">
                        <div className="text-muted" style={{ fontSize: 11 }}>
                          {item.time}
                        </div>

                        <div className="notification-card-actions">
                          <button
                            type="button"
                            className="btn btn-light btn-sm mr-2"
                            onClick={() => handleMarkAsRead(item.id)}
                          >
                            Tandai dibaca
                          </button>

                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleView(item)}
                          >
                            View
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {visibleNotifications.length === 0 && (
              <div className="text-center text-muted p-3">
                Tidak ada notifikasi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
