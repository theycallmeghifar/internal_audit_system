import { apiGet } from "@/services/api";
import type {
  CreateUserRequest,
  User,
} from "@/types/user/user.type";

type UserResponse<T> = {
  success: boolean;
  message?: string | null;
  data?: T | null;
  errorCode?: string | null;
  errors?: string[] | null;
};

export async function getAllIsoUsers(
  userId: number,
): Promise<User[]> {
  const response = await apiGet<UserResponse<User[]>>(
    "/api/User",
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

export async function getActiveUsers(
  userId: number,
): Promise<User[]> {
  const users = await getAllIsoUsers(userId);
  return users.filter((user) => user.isActive === true);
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

async function postUser<T>(
  userId: number,
  path: string,
  payload: object,
  fallbackMessage: string,
): Promise<T> {
  const response = await apiPost<UserResponse<T>>(path, payload, {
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

export function createUser(
  userId: number,
  payload: CreateUserRequest,
): Promise<number> {
  return postUser<number>(
    userId,
    "/api/User",
    payload,
    "Failed to add data.",
  );
}
