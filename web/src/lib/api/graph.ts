import { apiFetch } from "./client";
import type { GraphNodeSpec, GraphPayload } from "../types.extra";

export function fetchGraphNodes(): Promise<{ nodes: GraphNodeSpec[] }> {
  return apiFetch<{ nodes: GraphNodeSpec[] }>("/api/graph/nodes");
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
  params: { format: "py" | "ipynb"; target?: string; task?: string; datasetName?: string }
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

export function runGraphPipeline(
  payload: GraphPayload,
  csvText: string
): Promise<{
  status: string;
  warnings: string[];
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
