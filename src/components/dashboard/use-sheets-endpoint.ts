"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface ApiEnvelope<T> {
  ok?: boolean;
  data?: T;
  error?: string;
}

export interface SheetsEndpointState<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  isRefreshing: boolean;
  reload: () => void;
}

export function useSheetsEndpoint<T>(endpoint: string): SheetsEndpointState<T> {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [requestVersion, setRequestVersion] = useState(0);

  const reload = useCallback(() => {
    setRequestVersion((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      const hasExistingData = data !== null;
      if (hasExistingData) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const response = await fetch(endpoint, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        if (response.status === 401) {
          router.replace("/login");
          router.refresh();
          return;
        }

        const payload = (await response
          .json()
          .catch(() => ({}))) as ApiEnvelope<T>;

        if (!response.ok || !payload.ok || payload.data === undefined) {
          setData(null);
          setError(
            payload.error ?? "Unable to load live Google Sheets data."
          );
          return;
        }

        setData(payload.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setData(null);
        setError("Network error while contacting the dashboard API.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    void loadData();

    return () => {
      controller.abort();
    };
    // Intentionally omit `data` to avoid infinite refetch loops when data updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, requestVersion, router]);

  return {
    data,
    error,
    isLoading,
    isRefreshing,
    reload,
  };
}
