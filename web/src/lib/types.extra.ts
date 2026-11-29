/** Tipe tambahan di luar types.ts */

export type Theme = "system" | "light" | "dark";

export type UploadProgress = {
  loaded: number;
  total: number;
  percent: number;
};

export type CleanStrategy = "impute" | "drop_rows" | "drop_duplicates";

export type ToastItem = {
  id: string;
  message: string;
  kind: "info" | "success" | "warning" | "error";
};

export type DatasetSearchItem = {
  id: string;
  source: string;
  name: string;
  description: string;
  tags: string[];
  downloads: number | null;
  likes: number | null;
  url: string;
};

export type DatasetSearchResponse = {
  query: string;
  count: number;
  results: DatasetSearchItem[];
};

export type JobStatusResponse<T = unknown> = {
  job_id: string;
  status: "running" | "done" | "failed" | "cancelled";
  phase: string;
  progress: {
    done: number;
    total: number;
    message: string;
  };
  result: T | null;
  error: string | null;
};

export type MlEvaluationItem = {
  method_id: string;
  method?: string;
  status?: string;
  metrics: Record<string, number>;
  validation?: string;
  folds?: number;
  error?: string;
};

export type MlEvaluationResult = {
  status: string;
  message?: string;
  primary_task?: {
    task: string;
    label?: string;
    target?: string | null;
    time_column?: string | null;
  };
  evaluation: {
    status: string;
    validation?: string;
    folds?: number | null;
    ranking_metric?: string;
    metrics_used?: string[];
    results: MlEvaluationItem[];
    failed_methods?: Array<{ method_id?: string; error?: string }>;
    result_count: number;
    message?: string;
    final_test?: {
      status: string;
      method_id?: string;
      method?: string;
      metrics?: Record<string, number>;
      train_rows?: number;
      test_rows?: number;
      reason?: string;
    } | null;
  };
  best_method?: {
    method_id: string;
    method: string;
    metrics: Record<string, number>;
  } | null;
  recommendation?: {
    recommendations: Array<{
      method_id: string;
      method: string;
      category?: string;
      score?: number;
      description?: string;
      metrics?: Record<string, number>;
    }>;
  };
  summary?: string | Record<string, unknown>;
};

export type SintaJournalResult = {
  key: string;
  found: boolean;
  rank: string | null;
  status: string;
  lookup_status: string;
  journal_name: string | null;
  issn_matched: string | null;
  source_url: string;
  notes: string;
};

export type IndexJournalResult = {
  key: string;
  status: string;
  indexes: string[];
  sources: Record<string, { status: string; message?: string; source_url?: string }>;
  issns: string[];
};

export type VisionAnalysisResponse = {
  analysis: {
    dataset_type: string;
    total_files: number;
    total_samples: number;
    class_count: number;
    has_labels: boolean;
    labeled_count: number;
    unlabeled_count: number;
    label_source: string;
    label_source_description: string;
    class_distribution: Record<string, number>;
    class_imbalance_ratio: number | null;
    source_size_bytes: number;
    formats: Record<string, number>;
    image_modes: Record<string, number>;
    invalid_files: number;
    duplicate_count: number;
    near_uniform_count: number;
    resolution_buckets: Record<string, number>;
    aspect_ratio_buckets: Record<string, number>;
    dimensions: {
      width_min: number;
      width_mean: number;
      width_median: number;
      width_max: number;
      height_min: number;
      height_mean: number;
      height_median: number;
      height_max: number;
    };
    visual_characteristics: {
      mean_brightness_0_255: number;
      mean_contrast_luminance_std_0_255: number;
      mean_laplacian_variance_64px: number;
      grayscale_content_count: number;
      note?: string;
    };
    sample_references: Array<{ name: string; label: string | null; kind: string }>;
    analysis_notes: string[];
  };
  readiness: {
    has_composite_score: boolean;
    selected_task: string;
    items: Array<{ name: string; status: string; evidence: string }>;
    task_assessments: Array<{ task: string; status: string; evidence: string }>;
    method_note: string;
  };
  recommendations: {
    dataset_type: string;
    task: string;
    labels_available: boolean;
    hardware: {
      cpu_cores: number | null;
      gpu_available: boolean | null;
      gpu_note: string;
      ram_total_gb: number | null;
      ram_available_gb: number | null;
    };
    primary: VisionModelRec;
    alternatives: VisionModelRec[];
    warnings: string[];
    note: string;
  };
};

export type VisionModelRec = {
  name: string;
  task: string;
  reason: string;
  advantages: string[];
  disadvantages: string[];
  computational_requirements: string;
  complexity: string;
  suitable_dataset_conditions: string;
  limitations: string;
};

export type GraphPortSpec = {
  name: string;
  type: string;
  multiple: boolean;
};

export type GraphParamDef = {
  name: string;
  type: string;
  default: unknown;
  options?: unknown[];
  description?: string;
};

export type GraphNodeSpec = {
  id: string;
  name: string;
  category: string;
  task_types: string[];
  inputs: GraphPortSpec[];
  outputs: GraphPortSpec[];
  default_params: Record<string, unknown>;
  params: Record<string, GraphParamDef>;
  description: string;
};

export type GraphPayload = {
  version: number;
  nodes: Array<{
    id: string;
    spec_id: string;
    parameters: Record<string, unknown>;
    position: [number, number];
  }>;
  connections: Array<[string, string, string, string]>;
};
