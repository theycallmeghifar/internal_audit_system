import { apiGet } from "@/services/api";
import type {
  CreateIsoCategoryRequest,
  IsoCategory,
} from "@/types/category/category.type";

type IsoCategoryResponse<T> = {
  success: boolean;
  message?: string | null;
  data?: T | null;
  errorCode?: string | null;
  errors?: string[] | null;
};

export async function getAllIsoCategories(
  userId: number,
): Promise<IsoCategory[]> {
  const response = await apiGet<IsoCategoryResponse<IsoCategory[]>>(
    "/api/IsoCategory",
    {
      "X-User-Id": String(userId),
    },
  );

  if (response.success !== true) {
    throw new Error(
      response.errors?.filter(Boolean).join("\n") ||
        response.message ||
        "Failed to get data.",
    );
  }

  if (!Array.isArray(response.data)) {
    throw new Error("Data response does not match its contract.");
  }

  return response.data;
}

export async function getActiveIsoCategories(
  userId: number,
): Promise<IsoCategory[]> {
  const categories = await getAllIsoCategories(userId);
  return categories.filter((category) => category.isActive === true);
}

export async function apiPost<T>(
  path: string,
  body: object,
  headers?: HeadersInit,
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("API URL is not configured.");
  }

  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  requestHeaders.set("Content-Type", "application/json");

  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let data: unknown;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      response.ok
        ? "API returned invalid JSON."
        : `API returns HTTP ${response.status}.`,
    );
  }

  if (!response.ok) {
    if (typeof data === "object" && data !== null) {
      const details = data as {
        message?: unknown;
        title?: unknown;
        errors?: unknown;
      };
      const errors = Array.isArray(details.errors)
        ? details.errors
        : typeof details.errors === "object" && details.errors !== null
          ? Object.values(details.errors).flat()
          : [];
      const message = errors
        .filter(
          (item): item is string => typeof item === "string" && item.length > 0,
        )
        .join("\n");

      throw new Error(
        message ||
          (typeof details.message === "string" && details.message) ||
          (typeof details.title === "string" && details.title) ||
          `API returns HTTP ${response.status}.`,
      );
    }

    throw new Error(`API returns HTTP ${response.status}.`);
  }

  return data as T;
}

async function postIsoCategory<T>(
  userId: number,
  path: string,
  payload: object,
  fallbackMessage: string,
): Promise<T> {
  const response = await apiPost<IsoCategoryResponse<T>>(path, payload, {
    "X-User-Id": String(userId),
  });

  if (response.success !== true) {
    throw new Error(
      response.errors?.filter(Boolean).join("\n") ||
        response.message ||
        fallbackMessage,
    );
  }

  return response.data as T;
}

export function createIsoCategory(
  userId: number,
  payload: CreateIsoCategoryRequest,
): Promise<number> {
  return postIsoCategory<number>(
    userId,
    "/api/IsoCategory",
    payload,
    "Failed to add data.",
  );
}
