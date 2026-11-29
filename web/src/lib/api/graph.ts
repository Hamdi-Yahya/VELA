import { ApiError, apiFetch, extractErrorMessage } from "./client";
import type { GraphNodeSpec, GraphPayload } from "../types.extra";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export interface GraphPluginInfo {
  name: string;
  package: string;
  min_version: string;
  import_name: string;
  description: string;
  installed: boolean;
  version: string | null;
  estimators: Array<{
    id: string;
    name: string;
    category: string;
    description: string;
  }>;
}

export function fetchGraphNodes(): Promise<{ nodes: GraphNodeSpec[] }> {
  return apiFetch<{ nodes: GraphNodeSpec[] }>("/api/graph/nodes");
}

export function fetchGraphPlugins(): Promise<{ plugins: GraphPluginInfo[] }> {
  return apiFetch<{ plugins: GraphPluginInfo[] }>("/api/graph/plugins");
}

export function validateGraph(payload: GraphPayload): Promise<{
  valid: boolean;
  errors: string[];
  warnings: string[];
  leakages: Array<{ node_id: string; message: string; suggested_fix?: string }>;
  node_errors: Array<{ node_id: string; message: string }>;
  order: string[];
}> {
  return apiFetch("/api/graph/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function exportGraph(
  payload: GraphPayload,
  params: {
    format: "py" | "ipynb";
    target?: string;
    task?: string;
    datasetName?: string;
  }
): Promise<{ format: string; code?: string; notebook?: Record<string, unknown> }> {
  const qs = new URLSearchParams({
    format: params.format,
    target: params.target || "target",
    task: params.task || "classification",
    dataset_name: params.datasetName || "dataset.csv",
  });
  return apiFetch(`/api/graph/export?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function exportGraphArtifact(params: {
  format: "py" | "ipynb" | "csv" | "pkl" | "zip";
  graph: GraphPayload;
  target?: string;
  task?: string;
  datasetName?: string;
  csvText?: string;
  runs?: Array<Record<string, unknown>>;
  projectName?: string;
}): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(`${BASE}/api/graph/export-artifact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      format: params.format,
      graph: params.graph,
      target: params.target || "target",
      task: params.task || "classification",
      dataset_name: params.datasetName || "dataset.csv",
      csv_text: params.csvText,
      runs: params.runs ?? [],
      project_name: params.projectName || "VELA ML Experiment",
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    throw new ApiError(
      res.status,
      extractErrorMessage(res.status, raw, res.headers.get("content-type") ?? "")
    );
  }

  const disp = res.headers.get("content-disposition") ?? "";
  const match = disp.match(/filename="([^"]+)"/i);
  const fallbackNames: Record<string, string> = {
    py: "vela_pipeline.py",
    ipynb: "vela_pipeline.ipynb",
    csv: "vela_runs_summary.csv",
    pkl: "vela_model.pkl",
    zip: "vela_project_bundle.zip",
  };
  return {
    blob: await res.blob(),
    filename: match?.[1] || fallbackNames[params.format] || `export.${params.format}`,
  };
}

export function runGraphPipeline(
  payload: GraphPayload,
  csvText: string
): Promise<{
  status: string;
  warnings: string[];
  has_trained_model?: boolean;
  nodes: Array<{
    node_id: string;
    name: string;
    category: string;
    status: string;
    metrics?: Record<string, unknown>;
    shape?: [number, number];
    table_rows?: Array<Record<string, unknown>>;
  }>;
}> {
  return apiFetch("/api/graph/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ graph: payload, csv_text: csvText }),
  });
}
