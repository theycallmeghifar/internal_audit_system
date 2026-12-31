import { API_BASE_URL, clearAuthSession, getAuthToken } from "../auth";

export function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };

  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

export async function parseApiResponse<T>(res: Response, defaultErrorMsg: string): Promise<T> {
  let json: { success?: boolean; message?: string; data?: T } | null = null;
  try {
    json = await res.json();
  } catch {
    if (res.status === 401) {
      clearAuthSession();
      if (typeof window !== "undefined") {
        window.location.replace("/login");
      }
      throw new Error("Sesi Anda telah berakhir. Silakan login kembali.");
    }
    throw new Error(`${defaultErrorMsg} (HTTP ${res.status})`);
  }

  if (res.status === 401) {
    clearAuthSession();
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
    throw new Error(json?.message || "Sesi Anda telah berakhir. Silakan login kembali.");
  }

  if (!res.ok || (json && json.success === false)) {
    throw new Error(json?.message || `${defaultErrorMsg} (HTTP ${res.status})`);
  }

  return (json?.data as T) ?? (null as unknown as T);
}

export { API_BASE_URL };
