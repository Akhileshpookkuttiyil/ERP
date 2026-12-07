export type User = {
  id: string;
  name: string;
  email: string;
  role: "employee" | "superadmin";
  status: "active" | "pending";
};

export type Employee = User & { department?: string; designation?: string };

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

type Options = { method?: "POST"; body?: object; signal?: AbortSignal; onUnauthorized?: () => void };

export function api(path: "/auth/logout", options: Options): Promise<void>;
export function api<T>(path: string, options?: Options): Promise<T>;
export async function api(path: string, options: Options = {}): Promise<unknown> {
  const response = await fetch("/api" + path, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: options.signal
  });
  if (!response.ok) {
    if (response.status === 401) options.onUnauthorized?.();
    const data = await response.json().catch(() => null);
    const fallback = response.status === 403 ? "Permission denied." : "Request failed. Please try again.";
    throw new ApiError(response.status, data?.message || fallback);
  }
  return response.status === 204 ? undefined : await response.json();
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Unable to reach the server. Please try again.";
}

export function home(role: User["role"]) {
  return role === "superadmin" ? "/admin/employees" : "/profile";
}
