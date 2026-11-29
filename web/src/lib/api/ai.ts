import { apiFetch } from "./client";

export interface DkbDocument {
  document_id: string;
  title: string;
  author_or_org: string;
  category: string;
  publication_year: number | null;
  source_url: string;
  doi: string;
  license: string;
  version: string;
  indexed_at: string;
  verification_status: string;
  status: string;
  status_detail: string;
  chunk_count: number;
  source_name: string;
}

export interface DkbListResponse {
  documents: DkbDocument[];
  total_documents: number;
  total_chunks: number;
  categories: string[];
  supported_extensions: string[];
}

export interface DkbSearchHit {
  source_id: string;
  document_id: string;
  chunk_id: number;
  title: string;
  author_or_org: string;
  category: string;
  publication_year: number | null;
  page_or_section: string | null;
  relevance_score: number;
  citation: string;
  excerpt: string;
}

export interface RagChatSource {
  source_id: string;
  document_id: string;
  title: string;
  category: string;
  citation: string;
  excerpt: string;
}

export interface RagChatResponse {
  answer: string;
  provider: string;
  model: string;
  retrieval_mode: string;
  grounded: boolean;
  sources: RagChatSource[];
}

export interface AiStudioOverview {
  hardware: {
    cpu_count: number;
    total_ram_bytes: number | null;
    available_ram_bytes: number | null;
    torch_available: boolean;
    torch_version: string | null;
    cuda_available: boolean;
    cuda_device_name: string | null;
    vram_total_bytes: number | null;
    vram_available_bytes: number | null;
    ollama_available: boolean | null;
    ollama_detail: string | null;
  };
  dkb: {
    document_count: number;
    chunk_count: number;
    categories: string[];
  };
  tdid: {
    version_count: number;
    versions: Array<Record<string, unknown>>;
  };
  tdeb: {
    version_count: number;
    versions: Array<{
      version_id: string;
      name: string;
      created_at: string;
      case_count: number;
    }>;
    runs: Array<{
      run_id: string;
      version_id: string;
      target_name: string;
      model_name: string;
      mode: string;
      status: string;
      created_at: string;
      case_count: number;
      summary: Record<string, unknown>;
      review_summary: Record<string, unknown> | null;
    }>;
  };
  models: {
    adapter_count: number;
    adapters: Array<Record<string, unknown>>;
  };
  default_fine_tuning_config: Record<string, unknown>;
}

export function fetchDkbDocuments(category?: string): Promise<DkbListResponse> {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  return apiFetch<DkbListResponse>(`/api/ai/dkb${qs}`);
}

export function uploadDkbDocument(payload: {
  filename: string;
  title: string;
  content_text?: string;
  content_base64?: string;
  author_or_org?: string;
  category?: string;
  publication_year?: number | null;
  source_url?: string;
  doi?: string;
  verified?: boolean;
}): Promise<{ document: DkbDocument }> {
  return apiFetch<{ document: DkbDocument }>("/api/ai/dkb/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteDkbDocument(
  documentId: string
): Promise<{ deleted: boolean; document_id: string }> {
  return apiFetch(`/api/ai/dkb/documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  });
}

export function reindexDkbDocument(
  documentId: string
): Promise<{ document: DkbDocument }> {
  return apiFetch(
    `/api/ai/dkb/documents/${encodeURIComponent(documentId)}/reindex`,
    { method: "POST" }
  );
}

export function searchDkbDocuments(params: {
  query: string;
  category?: string;
  limit?: number;
}): Promise<{ query: string; total_hits: number; results: DkbSearchHit[] }> {
  return apiFetch("/api/ai/dkb/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

export function askBackendRagChat(params: {
  question: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  model?: string;
  ollama_url?: string;
  include_knowledge_base?: boolean;
  allow_general_answers?: boolean;
  category?: string;
  max_sources?: number;
  dataset_context?: string;
  mode?: "auto" | "local_offline";
}): Promise<RagChatResponse> {
  return apiFetch<RagChatResponse>(
    "/api/ai/chat",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    },
    45_000
  );
}

export function fetchAiStudioOverview(
  ollamaUrl?: string
): Promise<AiStudioOverview> {
  const qs = ollamaUrl ? `?ollama_url=${encodeURIComponent(ollamaUrl)}` : "";
  return apiFetch<AiStudioOverview>(`/api/ai/studio/overview${qs}`);
}

export function fetchBackendAiModels(ollamaUrl?: string): Promise<{
  ollama: {
    available: boolean;
    base_url: string;
    detail: string;
    label: string;
    selected_model: string | null;
    models: Array<{ name: string; size_bytes?: number; parameter_size?: string }>;
    running_models: string[];
  };
  managed_adapters: Array<Record<string, unknown>>;
}> {
  const qs = ollamaUrl ? `?ollama_url=${encodeURIComponent(ollamaUrl)}` : "";
  return apiFetch(`/api/ai/models${qs}`);
}

export function validateTdidJsonl(jsonlText: string): Promise<{
  total_records: number;
  valid: boolean;
  issue_count: number;
  issues: Array<{ record_index?: number; field?: string; message?: string }>;
  category_counts: Record<string, number>;
  difficulty_counts: Record<string, number>;
  verification_counts: Record<string, number>;
  duplicate_groups: number;
}> {
  return apiFetch("/api/ai/tdid/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonl_text: jsonlText }),
  });
}

export function createBenchmarkVersion(params: {
  name: string;
  cases: Array<Record<string, unknown>>;
}): Promise<{
  saved: boolean;
  version?: Record<string, unknown>;
  issues?: Array<Record<string, unknown>>;
}> {
  return apiFetch("/api/ai/benchmark/versions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

export function validateFineTuneConfig(
  payload: Record<string, unknown>
): Promise<{
  valid: boolean;
  issues: string[];
  hardware: AiStudioOverview["hardware"];
}> {
  return apiFetch("/api/ai/finetune/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
