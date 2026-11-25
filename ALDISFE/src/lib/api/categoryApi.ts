import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getAuthUser } from "../auth";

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

  return parseApiResponse<IsoCategoryItem[]>(res, "Gagal memuat kategori ISO.");
}

export async function getIsoCategoryByIdApi(id: number): Promise<IsoCategoryItem> {
  const res = await fetch(`${API_BASE_URL}/api/isocategory/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  return parseApiResponse<IsoCategoryItem>(res, "Kategori ISO tidak ditemukan.");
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

  return parseApiResponse<number>(res, "Gagal menambahkan kategori ISO.");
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

  return parseApiResponse<boolean>(res, "Gagal memperbarui kategori ISO.");
}

export async function deleteIsoCategoryApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/isocategory/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return parseApiResponse<boolean>(res, "Gagal menghapus kategori ISO.");
}
