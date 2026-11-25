import { API_BASE_URL, getHeaders, parseApiResponse } from "./client";
import { getAuthUser } from "../auth";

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

  return parseApiResponse<IsoStandardItem[]>(res, "Gagal memuat standar ISO.");
}

export async function getIsoStandardByIdApi(id: number): Promise<IsoStandardItem> {
  const res = await fetch(`${API_BASE_URL}/api/isostandard/${id}`, {
    method: "GET",
    headers: getHeaders(),
  });

  return parseApiResponse<IsoStandardItem>(res, "Standar ISO tidak ditemukan.");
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

  return parseApiResponse<number>(res, "Gagal menambahkan standar ISO.");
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

  return parseApiResponse<boolean>(res, "Gagal memperbarui standar ISO.");
}

export async function deleteIsoStandardApi(id: number): Promise<boolean> {
  const user = getAuthUser();
  const updateBy = encodeURIComponent(user?.fullname || "system");
  const res = await fetch(`${API_BASE_URL}/api/isostandard/${id}?updateBy=${updateBy}`, {
    method: "DELETE",
    headers: getHeaders(),
  });

  return parseApiResponse<boolean>(res, "Gagal menghapus standar ISO.");
}
