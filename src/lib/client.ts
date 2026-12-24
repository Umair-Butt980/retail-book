"use client";

/** Thin fetch wrapper that unwraps JSON and surfaces the API's error message. */
export async function api<T = unknown>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...init } = options;

  const res = await fetch(path, {
    ...init,
    method: init.method ?? (json ? "POST" : "GET"),
    headers: { ...(json ? { "Content-Type": "application/json" } : {}), ...init.headers },
    body: json !== undefined ? JSON.stringify(json) : init.body,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};

  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong";
}
