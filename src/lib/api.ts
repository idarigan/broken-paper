import { useCallback, useEffect, useState } from "react";

// ============================================
// REQUESTS
// ============================================
export const api = async <T = { ok: true }>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> => {
  const isForm = data instanceof FormData;
  const response = await fetch(`/api${path}`, {
    method,
    headers: data && !isForm ? { "Content-Type": "application/json" } : {},
    body: isForm ? data : data ? JSON.stringify(data) : undefined,
  });

  const json = await response.json().catch(() => null);
  if (!response.ok || !json) {
    throw new Error(json?.error ?? "The server did not answer");
  }
  return json as T;
};

// ============================================
// HOOKS
// ============================================
export const useApi = <T>(path: string | null) => {
  const [state, setState] = useState<{
    path: string | null;
    data: T | null;
    error: string;
  }>({ path: null, data: null, error: "" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;

    api<T>(path).then(
      (data) => active && setState({ path, data, error: "" }),
      (error: Error) =>
        active && setState({ path, data: null, error: error.message }),
    );
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const fresh = state.path === path;

  return {
    data: fresh ? state.data : null,
    error: fresh ? state.error : "",
    reload,
  };
};
