export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

export interface UserProfile {
  id: number;
  employeeId: string;
  fullname: string;
  nickname: string | null;
  email: string;
  departmentId: number | null;
  departmentName: string | null;
  jobLevel: string | null;
  jobTitle: string | null;
  role: string | null;
  isActive: boolean;
}

export interface LoginResult {
  token: string;
  user: UserProfile;
}

export function saveAuthSession(token: string, user: UserProfile) {
  if (typeof window !== "undefined") {
    localStorage.setItem("aldis_token", token);
    localStorage.setItem("aldis_user", JSON.stringify(user));
    // Simpan juga di cookie agar bisa diakses oleh Next.js middleware jika diperlukan
    document.cookie = `aldis_token=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax`;
  }
}

export function getAuthToken(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("aldis_token");
  }
  return null;
}

export function getAuthUser(): UserProfile | null {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem("aldis_user");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return null;
}

export function clearAuthSession() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("aldis_token");
    localStorage.removeItem("aldis_user");
    document.cookie = "aldis_token=; path=/; max-age=0";
  }
}

export const ADMIN_ONLY_ROUTES = [
  "/user",
  "/department",
  "/category",
  "/standard",
] as const;

export function isAdministrator(user: UserProfile | null | undefined): boolean {
  return user?.role?.trim().toLowerCase() === "administrator";
}

export function isAdminOnlyRoute(pathname: string): boolean {
  return ADMIN_ONLY_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number") return true;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

export async function getMeApi(): Promise<UserProfile> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: "GET",
    headers,
  });

  if (res.status === 401) {
    clearAuthSession();
    throw new Error("Sesi Anda telah berakhir. Silakan login kembali.");
  }

  const json = await res.json();
  if (!res.ok || !json.success || !json.data) {
    throw new Error(json.message || "Gagal memverifikasi sesi pengguna.");
  }

  return json.data;
}

export async function loginApi(email: string, password: string): Promise<LoginResult> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Email atau password tidak sesuai.");
  }

  return json.data;
}

export async function forgotPasswordApi(email: string): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal mengirim kode verifikasi.");
  }

  return json.message || "Kode verifikasi telah dikirim.";
}

export async function verifyOtpApi(email: string, otp: string): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Kode verifikasi tidak sesuai atau sudah kadaluarsa.");
  }

  return true;
}

export async function resetPasswordApi(
  email: string,
  otp: string,
  newPassword: string,
  confirmPassword: string
): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp, newPassword, confirmPassword }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal mereset kata sandi.");
  }

  return json.message || "Password berhasil diubah.";
}

export async function changePasswordApi(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
    method: "POST",
    headers,
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });

  if (res.status === 401) {
    clearAuthSession();
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
    throw new Error("Sesi Anda telah berakhir. Silakan login kembali.");
  }

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal mengubah kata sandi.");
  }

  return json.message || "Password berhasil diubah.";
}
