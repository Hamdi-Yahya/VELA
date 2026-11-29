import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";
import type { JobStatusResponse } from "../types.extra";

export function fetchJobStatus<T = unknown>(jobId: string): Promise<JobStatusResponse<T>> {
  return apiFetch<JobStatusResponse<T>>(`/api/jobs/${encodeURIComponent(jobId)}`);
}

export function cancelJob(jobId: string): Promise<{ job_id: string; status: string }> {
  return apiFetch<{ job_id: string; status: string }>(
    `/api/jobs/${encodeURIComponent(jobId)}`,
    { method: "DELETE" }
  );
}

export interface UseJobCallbacks<T> {
  onDone?: (result: T) => void;
  onFailed?: (errorMessage: string) => void;
  onCancelled?: () => void;
}

/** Hook polling status job setiap 900ms hingga selesai, gagal, atau dibatalkan */
export function useJob<T = unknown>(
  jobId: string | null,
  onDoneOrCallbacks?: ((result: T) => void) | UseJobCallbacks<T>
) {
  const callbacks: UseJobCallbacks<T> =
    typeof onDoneOrCallbacks === "function"
      ? { onDone: onDoneOrCallbacks }
      : onDoneOrCallbacks ?? {};

  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const handledRef = useRef<string | null>(null);

  const query = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => fetchJobStatus<T>(jobId!),
    enabled: !!jobId,
    retry: 1,
    refetchInterval: (q) => {
      if (q.state.status === "error") return false;
      const status = q.state.data?.status;
      if (status === "done" || status === "failed" || status === "cancelled") {
        return false;
      }
      return 900;
    },
  });

  useEffect(() => {
    if (!jobId) {
      handledRef.current = null;
      return;
    }
    if (handledRef.current === jobId) return;

    if (query.isError) {
      handledRef.current = jobId;
      const msg =
        query.error instanceof Error
          ? query.error.message
          : "Koneksi ke proses latar belakang terputus.";
      callbacksRef.current.onFailed?.(msg);
      return;
    }

    const status = query.data?.status;
    if (status === "done" && query.data?.result !== null && query.data?.result !== undefined) {
      handledRef.current = jobId;
      callbacksRef.current.onDone?.(query.data.result);
    } else if (status === "failed") {
      handledRef.current = jobId;
      callbacksRef.current.onFailed?.(
        query.data?.error || "Proses latar belakang gagal dijalankan."
      );
    } else if (status === "cancelled") {
      handledRef.current = jobId;
      callbacksRef.current.onCancelled?.();
    }
  }, [jobId, query.isError, query.error, query.data?.status, query.data?.result, query.data?.error]);

  return query;
}
