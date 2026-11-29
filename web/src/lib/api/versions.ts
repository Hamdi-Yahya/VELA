import { apiFetch } from "./client";

export interface ServerDatasetVersion {
  id: number;
  project_id: number;
  version: number;
  label: string;
  file_path: string;
  row_count: number;
  column_count: number;
  columns: string[];
  file_hash?: string;
  created_at: string;
  is_current?: boolean;
}

export interface ServerProjectSummary {
  id: number;
  name: string;
  description: string | null;
  dataset_name: string | null;
  created_at: string;
  updated_at: string;
  version_count: number;
  current_version: ServerDatasetVersion | null;
}

export function listServerProjects(): Promise<{
  projects: ServerProjectSummary[];
}> {
  return apiFetch("/api/projects");
}

export function createServerProject(payload: {
  name: string;
  description?: string;
  dataset_name?: string;
  csv_text?: string;
}): Promise<{
  project: ServerProjectSummary;
  initial_version: ServerDatasetVersion | null;
}> {
  return apiFetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteServerProject(
  projectId: number
): Promise<{ deleted: boolean; project_id: number }> {
  return apiFetch(`/api/projects/${projectId}`, { method: "DELETE" });
}

export function listServerProjectVersions(projectId: number): Promise<{
  project: ServerProjectSummary;
  current_version: ServerDatasetVersion | null;
  versions: ServerDatasetVersion[];
  trail: Array<Record<string, unknown>>;
}> {
  return apiFetch(`/api/projects/${projectId}/versions`);
}

export function saveServerProjectVersion(
  projectId: number,
  payload: {
    csv_text: string;
    label: string;
    operation?: string;
    params?: Record<string, unknown>;
  }
): Promise<{ version: ServerDatasetVersion }> {
  return apiFetch(`/api/projects/${projectId}/versions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function rollbackServerProjectVersion(
  projectId: number,
  version: number
): Promise<{
  current_version: ServerDatasetVersion;
  row_count: number;
  column_count: number;
  csv_text: string;
}> {
  return apiFetch(`/api/projects/${projectId}/versions/${version}/rollback`, {
    method: "POST",
  });
}
