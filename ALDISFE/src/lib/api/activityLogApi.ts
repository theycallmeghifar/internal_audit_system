import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getAuthUser } from "../auth";

export interface ActivityLogItem {
  id: number;
  userId: number | null;
  userEmail: string;
  userName: string;
  activity: string;
  logDatetime: string;
  isActive: boolean;
}

export async function getActivityLogsApi(from?: string, to?: string): Promise<ActivityLogItem[]> {
  const query = new URLSearchParams();
  if (from) query.append("from", from);
  if (to) query.append("to", to);

  const url = `${API_BASE_URL}/api/activitylog${query.toString() ? `?${query.toString()}` : ""}`;
  const res = await fetch(url, {
    method: "GET",
    headers: getHeaders(),
  });

  return parseApiResponse<ActivityLogItem[]>(res, "Gagal memuat log aktivitas.");
}

export async function createActivityLogApi(activity: string): Promise<number> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/activitylog`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      userId: user?.id ?? null,
      activity,
      createdBy: user?.fullname ?? "system",
    }),
  });

  return parseApiResponse<number>(res, "Gagal mencatat log aktivitas.");
}
