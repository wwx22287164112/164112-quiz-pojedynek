"use client";
// Loads JSON from our API: { data, loading, error, reload }. `data` has the JSON types (dates as strings).
import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiRequestError, type Json } from "@/lib/api/client";

export type UseApiResult<T> = {
  data: Json<T> | null;
  /** true until the first response for the current url arrives */
  loading: boolean;
  /** Polish error message, or null */
  error: string | null;
  /** HTTP status of the last error (0 = network error), or null */
  errorStatus: number | null;
  /** fetches again; keeps the current data visible while loading (good for polling) */
  reload: () => Promise<void>;
};

/** Pass null as url to skip fetching. */
export function useApi<T>(url: string | null): UseApiResult<T> {
  const [data, setData] = useState<Json<T> | null>(null);
  const [loading, setLoading] = useState(url !== null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (url === null) return;
    try {
      const result = await apiFetch<T>(url);
      setData(result);
      setError(null);
      setErrorStatus(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nieznany błąd");
      setErrorStatus(e instanceof ApiRequestError ? e.status : null);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    // initial load and reload when url changes
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(url !== null);
    load();
  }, [url, load]);

  return { data, loading, error, errorStatus, reload: load };
}
