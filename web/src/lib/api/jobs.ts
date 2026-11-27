import { useEffect } from "react";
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

/** Hook polling status job setiap 900ms hingga selesai, gagal, atau dibatalkan */
export function useJob<T = unknown>(
  jobId: string | null,
  onDone?: (result: T) => void
) {
  const query = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => fetchJobStatus<T>(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      if (status === "done" || status === "failed" || status === "cancelled") {
        return false;
      }
      return 900;
    },
  });

  useEffect(() => {
    if (query.data?.status === "done" && query.data.result && onDone) {
      onDone(query.data.result);
    }
  }, [query.data?.status, query.data?.result, onDone]);

  return query;
}
