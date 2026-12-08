export function displayTableValue(value: unknown): string | number {
  if (value === null || value === undefined) return "NA";
  if (typeof value === "number") return Number.isFinite(value) ? value : "NA";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const text = String(value).trim();
  return !text || text === "-" || text === "—" ? "NA" : text;
}

export const STATUS_COLORS: Record<string, string> = {
  draft: "#667085",
  notyetstarted: "#5257a3",
  notstarted: "#596579",
  open: "#006f9e",
  closed: "#28613a",
  improvementrequired: "#985200",
  improvementreview: "#7040a0",
  approved: "#12733b",
  returned: "#ad3636",
  notanswered: "#68614a",
  completed: "#00685b",
  inprogress: "#805b00",
  incomplete: "#765d4f",
  readytosubmit: "#346c21",
  notrequired: "#49636e",
  administrator: "#783b7d",
  auditor: "#0f766e",
  auditee: "#b45309",
  user: "#3e5e88",
  ok: "#20724a",
  ofi: "#006a80",
  ncminor: "#9a5c00",
  ncmajor: "#b12532",
  unknown: "#5b6472",
};

export function statusBadgeClass(value: string | null | undefined): string {
  let key = (value ?? "").trim().toLowerCase().replace(/[\s_-]/g, "");
  if (key === "approve" || key === "improvementapproved") key = "approved";
  if (key === "return" || key === "improvementreturned") key = "returned";
  if (key === "noimprovementrequired") key = "notrequired";
  if (!(key in STATUS_COLORS)) key = "unknown";
  return `aldis-status-badge aldis-status-${key}`;
}
