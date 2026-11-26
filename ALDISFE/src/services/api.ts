export async function apiGet<T>(
  path: string,
  headers?: HeadersInit,
): Promise<T> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

  if (!baseUrl) {
    throw new Error("API URL is not configured.");
  }

  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");

  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
    method: "GET",
    headers: requestHeaders,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`API returns HTTP ${response.status}.`);
  }

  return (await response.json()) as T;
}
