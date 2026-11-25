import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getAuthUser } from "../auth";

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

  return parseApiResponse<UserItem[]>(res, "Gagal memuat data user.");
}

export async function getUserByIdApi(id: number): Promise<UserItem> {
  const res = await fetch(`${API_BASE_URL}/api/user/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  return parseApiResponse<UserItem>(res, "User tidak ditemukan.");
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

  return parseApiResponse<number>(res, "Gagal menambahkan user baru.");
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

  return parseApiResponse<boolean>(res, "Gagal memperbarui user.");
}

export async function deleteUserApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/user/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return parseApiResponse<boolean>(res, "Gagal menghapus user.");
}
