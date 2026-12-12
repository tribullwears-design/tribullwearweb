export const productionApiBaseUrl = "https://tribullwearweb.onrender.com";

export function resolveApiBaseUrl(configuredBaseUrl?: string) {
  return configuredBaseUrl?.trim().replace(/\/+$/, "") || productionApiBaseUrl;
}

const configuredApiBaseUrl = resolveApiBaseUrl(import.meta.env.CATEGORY_API_URL);

export function apiUrl(path: string) {
  // Browser requests stay same-origin so Vercel can proxy /api/* to Render and
  // preserve the customer session cookie without relying on third-party cookie
  // support. Vite's development proxy handles the same relative path locally.
  if (typeof window !== "undefined") return path;
  return `${configuredApiBaseUrl}${path}`;
}

export function apiFetch(input: string, init?: RequestInit, timeoutOverrideMs?: number) {
  const controller = new AbortController();
  const method = init?.method?.toUpperCase() || "GET";
  const timeoutMs = timeoutOverrideMs ?? (method === "GET" ? 12_000 : 30_000);
  const externalSignal = init?.signal;

  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  return fetch(apiUrl(input), {
    ...init,
    credentials: init?.credentials ?? "include",
    signal: controller.signal,
  }).finally(() => globalThis.clearTimeout(timeout));
}
