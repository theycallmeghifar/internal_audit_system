import { API_BASE_URL, getAuthToken, getAuthUser } from "../auth";

export function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };

  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const user = getAuthUser();
  if (user?.id) {
    headers["X-User-Id"] = user.id.toString();
  }

  return headers;
}

export async function parseApiResponse<T>(res: Response, defaultErrorMsg: string): Promise<T> {
  let json: { success?: boolean; message?: string; data?: T } | null = null;
  try {
    json = await res.json();
  } catch {
    throw new Error(`${defaultErrorMsg} (HTTP ${res.status})`);
  }

  if (!res.ok || (json && json.success === false)) {
    throw new Error(json?.message || `${defaultErrorMsg} (HTTP ${res.status})`);
  }

  return (json?.data as T) ?? (null as unknown as T);
}

export { API_BASE_URL };
