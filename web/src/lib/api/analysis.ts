import { apiFetch } from "./client";

export type BoxStats = {
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  outliers: number[];
  count: number;
};

export type VisualizationResponse = {
  chart_type: string;
  column?: string;
  second_column?: string;
  x_column?: string;
  y_column?: string;
  group_column?: string;
  bins?: Array<{ label: string; count: number }>;
  summary?: { mean: number; median: number; std: number; count: number };
  box?: BoxStats;
  boxes?: BoxStats[];
  points?: Array<{ x: number; y: number }>;
  fit?: { slope: number; intercept: number; r: number };
  matrix?: { columns: string[]; values: (number | null)[][] };
};

export function fetchVisualization(params: {
  filename: string;
  file: File;
  chartType: string;
  column?: string;
  secondColumn?: string;
}): Promise<VisualizationResponse> {
  const qs = new URLSearchParams({
    filename: params.filename,
    chart_type: params.chartType,
  });
  if (params.column) qs.set("column", params.column);
  if (params.secondColumn) qs.set("second_column", params.secondColumn);

  return apiFetch<VisualizationResponse>(`/api/analysis/visualize?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: params.file,
  });
}

export type InferentialResult = {
  status: string;
  test_id: string;
  test_name: string;
  variables: string[];
  sample_size: number;
  alpha: number;
  hypotheses?: { null: string; alternative: string };
  assumptions: Array<{ name: string; status: string; detail: string }>;
  statistic?: number | null;
  degrees_of_freedom?: number | { numerator: number; denominator: number } | null;
  p_value?: number | null;
  confidence_interval?: [number, number] | null;
  effect_size?: { name: string; value: number | null; interpretation: string } | null;
  decision?: string | null;
  interpretation?: string;
  critical_values?: Record<string, number>;
  message?: string;
  details?: Record<string, unknown>;
};

export function runInferentialTest(params: {
  filename: string;
  file: File;
  test: string;
  column?: string;
  secondColumn?: string;
  groupColumn?: string;
}): Promise<InferentialResult> {
  const qs = new URLSearchParams({
    filename: params.filename,
    test: params.test,
  });
  if (params.column) qs.set("column", params.column);
  if (params.secondColumn) qs.set("second_column", params.secondColumn);
  if (params.groupColumn) qs.set("group_column", params.groupColumn);

  return apiFetch<InferentialResult>(`/api/analysis/inferential?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: params.file,
  });
}

export type MlReadinessResult = {
  target: string | null;
  task: string | null;
  summary_note: string;
  metric_recommendation: string[];
  problem_definition: {
    summary: string;
    status: string;
    target: string | null;
    task: string | null;
  };
  data_types: {
    summary: string;
    status: string;
    columns: Array<{
      column: string;
      detected_type: string;
      dtype: string;
      unique_count: number;
      recommendation: string;
    }>;
  };
  class_balance: {
    applicable: boolean;
    summary: string;
    status: string;
    imbalance_ratio?: number | null;
    classes: Array<{
      class?: string;
      label?: string;
      count: number;
      percentage: number;
    }>;
  };
  leakage: {
    summary: string;
    status: string;
    items: Array<{ column: string; reason: string; severity?: string }>;
  };
  split: {
    summary: string;
    strategy?: string;
    test_size?: number;
    recommendations?: string[];
  };
  preprocessing: {
    summary: string;
    recommendations?: string[];
  };
  feature_selection: {
    summary: string;
    hints?: string[];
  };
  pipeline_checklist: Array<{
    stage: string;
    status: string;
    details: string;
  }>;
};

export function fetchMlReadiness(params: {
  filename: string;
  file: File;
  target?: string;
  task?: string;
}): Promise<MlReadinessResult> {
  const qs = new URLSearchParams({ filename: params.filename });
  if (params.target) qs.set("target", params.target);
  if (params.task) qs.set("task", params.task);

  return apiFetch<MlReadinessResult>(`/api/analysis/ml-readiness?${qs}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: params.file,
  });
}

