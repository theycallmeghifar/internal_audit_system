import { API_BASE_URL, getAuthToken, getAuthUser } from "./auth";

function getHeaders(): HeadersInit {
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

// ==========================================
// 1. ACTIVITY LOGS
// ==========================================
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

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memuat log aktivitas.");
  }

  return json.data ?? [];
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

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal mencatat log aktivitas.");
  }

  return json.data;
}

// ==========================================
// 2. USERS
// ==========================================
export interface UserItem {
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
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
}

export interface CreateUserData {
  employeeId: string;
  fullname: string;
  nickname?: string;
  email: string;
  departmentId?: number | null;
  jobLevel?: string;
  jobTitle?: string;
  role?: string;
  createdBy?: string;
}

export interface UpdateUserData {
  employeeId: string;
  fullname: string;
  nickname?: string;
  email: string;
  departmentId?: number | null;
  jobLevel?: string;
  jobTitle?: string;
  role?: string;
  updateBy?: string;
}

export async function getUsersApi(): Promise<UserItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/user`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memuat data user.");
  }

  return json.data ?? [];
}

export async function getUserByIdApi(id: number): Promise<UserItem> {
  const res = await fetch(`${API_BASE_URL}/api/user/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "User tidak ditemukan.");
  }

  return json.data;
}

export async function createUserApi(data: CreateUserData): Promise<number> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/user`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      createdBy: data.createdBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menambahkan user baru.");
  }

  return json.data;
}

export async function updateUserApi(id: number, data: UpdateUserData): Promise<boolean> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/user/${id}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      updateBy: data.updateBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memperbarui user.");
  }

  return json.data;
}

export async function deleteUserApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/user/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menghapus user.");
  }

  return json.data;
}

// ==========================================
// 3. DEPARTMENTS
// ==========================================
export interface DepartmentItem {
  id: number;
  code: string;
  name: string;
  headUserId: number | null;
  headUserName: string | null;
  headUserEmail: string | null;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
}

export interface CreateDepartmentData {
  code: string;
  name: string;
  headUserId?: number | null;
  createdBy?: string;
}

export interface UpdateDepartmentData {
  code: string;
  name: string;
  headUserId?: number | null;
  updateBy?: string;
}

export async function getDepartmentsApi(): Promise<DepartmentItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/department`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memuat data department.");
  }

  return json.data ?? [];
}

export async function getDepartmentByIdApi(id: number): Promise<DepartmentItem> {
  const res = await fetch(`${API_BASE_URL}/api/department/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Department tidak ditemukan.");
  }

  return json.data;
}

export async function createDepartmentApi(data: CreateDepartmentData): Promise<number> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/department`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      createdBy: data.createdBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menambahkan department baru.");
  }

  return json.data;
}

export async function updateDepartmentApi(id: number, data: UpdateDepartmentData): Promise<boolean> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/department/${id}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      updateBy: data.updateBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memperbarui department.");
  }

  return json.data;
}

export async function deleteDepartmentApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/department/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menghapus department.");
  }

  return json.data;
}

// ==========================================
// 4. ISO CATEGORIES
// ==========================================
export interface IsoCategoryItem {
  id: number;
  name: string;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
}

export interface CreateIsoCategoryData {
  name: string;
  createdBy?: string;
}

export interface UpdateIsoCategoryData {
  name: string;
  updateBy?: string;
}

export async function getIsoCategoriesApi(): Promise<IsoCategoryItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/isocategory`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memuat kategori ISO.");
  }

  return json.data ?? [];
}

export async function getIsoCategoryByIdApi(id: number): Promise<IsoCategoryItem> {
  const res = await fetch(`${API_BASE_URL}/api/isocategory/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Kategori ISO tidak ditemukan.");
  }

  return json.data;
}

export async function createIsoCategoryApi(data: CreateIsoCategoryData): Promise<number> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/isocategory`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      createdBy: data.createdBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menambahkan kategori ISO.");
  }

  return json.data;
}

export async function updateIsoCategoryApi(id: number, data: UpdateIsoCategoryData): Promise<boolean> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/isocategory/${id}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      updateBy: data.updateBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memperbarui kategori ISO.");
  }

  return json.data;
}

export async function deleteIsoCategoryApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/isocategory/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menghapus kategori ISO.");
  }

  return json.data;
}

// ==========================================
// 5. ISO STANDARDS
// ==========================================
export interface IsoStandardItem {
  id: number;
  code: string;
  version: string | null;
  title: string;
  categoryId: number | null;
  categoryName: string | null;
  effectiveDate: string | null;
  createdBy: string;
  createdDate: string;
  updateBy: string | null;
  updateDate: string | null;
  isActive: boolean;
}

export interface CreateIsoStandardData {
  code: string;
  version?: string;
  title: string;
  categoryId?: number | null;
  effectiveDate?: string | null;
  createdBy?: string;
}

export interface UpdateIsoStandardData {
  code: string;
  version?: string;
  title: string;
  categoryId?: number | null;
  effectiveDate?: string | null;
  updateBy?: string;
}

export async function getIsoStandardsApi(): Promise<IsoStandardItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/isostandard`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memuat standar ISO.");
  }

  return json.data ?? [];
}

export async function getIsoStandardByIdApi(id: number): Promise<IsoStandardItem> {
  const res = await fetch(`${API_BASE_URL}/api/isostandard/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Standar ISO tidak ditemukan.");
  }

  return json.data;
}

export async function createIsoStandardApi(data: CreateIsoStandardData): Promise<number> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/isostandard`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      createdBy: data.createdBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menambahkan standar ISO.");
  }

  return json.data;
}

export async function updateIsoStandardApi(id: number, data: UpdateIsoStandardData): Promise<boolean> {
  const user = getAuthUser();
  const res = await fetch(`${API_BASE_URL}/api/isostandard/${id}`, {
    method: "PUT",
    headers: getHeaders(),
    body: JSON.stringify({
      ...data,
      updateBy: data.updateBy || user?.fullname || "system",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal memperbarui standar ISO.");
  }

  return json.data;
}

export async function deleteIsoStandardApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/isostandard/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || "Gagal menghapus standar ISO.");
  }

  return json.data;
}
