import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getAuthUser } from "../auth";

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

  return parseApiResponse<DepartmentItem[]>(res, "Gagal memuat data department.");
}

export async function getDepartmentByIdApi(id: number): Promise<DepartmentItem> {
  const res = await fetch(`${API_BASE_URL}/api/department/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  return parseApiResponse<DepartmentItem>(res, "Department tidak ditemukan.");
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

  return parseApiResponse<number>(res, "Gagal menambahkan department baru.");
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

  return parseApiResponse<boolean>(res, "Gagal memperbarui department.");
}

export async function deleteDepartmentApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/department/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return parseApiResponse<boolean>(res, "Gagal menghapus department.");
}
