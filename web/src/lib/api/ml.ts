import { apiFetch } from "./client";
import type { MlCatalog } from "../types";

/** Ambil katalog semua metode ML yang tersedia */
export function fetchMlCatalog(): Promise<MlCatalog> {
  return apiFetch<MlCatalog>("/api/ml/catalog");
}

export interface EvaluateMlParams {
  filename: string;
  file: File;
  task?: string;
  target?: string;
  methods?: string[];
  selectedFeatures?: string[];
  timeColumn?: string;
  testSize?: number;
  cvFolds?: number;
}

/** Mulai job evaluasi empiris model ML di backend */
export function startMlEvaluation(params: EvaluateMlParams): Promise<{ job_id: string }> {
  const qs = new URLSearchParams({
    filename: params.filename,
    test_size: String(params.testSize ?? 0.2),
    cv_folds: String(params.cvFolds ?? 5),
  });
  if (params.task) qs.set("task", params.task);
  if (params.target) qs.set("target", params.target);
  if (params.methods?.length) qs.set("methods", params.methods.join(","));
  if (params.selectedFeatures?.length) {
    qs.set("selected_features", JSON.stringify(params.selectedFeatures));
  }
  if (params.timeColumn) qs.set("time_column", params.timeColumn);

  return apiFetch<{ job_id: string }>(`/api/ml/evaluate?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: params.file,
  });
}
