import { apiFetch } from "./client";
import type { DatasetFingerprint, MlInsights, ResearchPaper, ResearchResult } from "../types";
import type { IndexJournalResult, SintaJournalResult } from "../types.extra";

export type ResearchSearchParams = {
  query: string;
  limit?: number;
  fingerprint?: DatasetFingerprint | null;
  ml_result?: MlInsights | null;
};

/** Cari paper akademik menggunakan query + opsional fingerprint dataset */
export function searchResearch(params: ResearchSearchParams): Promise<ResearchResult> {
  return apiFetch<ResearchResult>("/api/research/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      limit: params.limit ?? 20,
      ...(params.fingerprint ? { fingerprint: params.fingerprint } : {}),
      ...(params.ml_result ? { ml_result: params.ml_result } : {}),
    }),
  });
}

export type JournalVerifyItem = {
  key: string;
  name?: string | null;
  venue?: string | null;
  issn?: string | null;
  issns?: string[];
  year?: number | null;
  doi?: string | null;
};

/** Verifikasi akreditasi SINTA (langsung untuk 1 jurnal, job untuk batch) */
export function verifySintaJournals(journals: JournalVerifyItem[]): Promise<{
  mode: "direct" | "job";
  results?: SintaJournalResult[];
  job_id?: string;
}> {
  return apiFetch("/api/research/journals/sinta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ journals }),
  });
}

/** Verifikasi indeks DOAJ & Scopus (langsung untuk 1 jurnal, job untuk batch) */
export function verifyIndexJournals(journals: JournalVerifyItem[]): Promise<{
  mode: "direct" | "job";
  results?: IndexJournalResult[];
  job_id?: string;
}> {
  return apiFetch("/api/research/journals/index", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ journals }),
  });
}

export function computeResearchInsights(papers: ResearchPaper[], ml_result?: MlInsights | null) {
  return apiFetch("/api/research/insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ papers, ml_result: ml_result ?? undefined }),
  });
}
