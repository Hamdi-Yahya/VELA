import { apiFetch } from "./client";

export interface ServerReportResponse {
  filename: string;
  generator: string;
  size_bytes: number;
  html: string;
}

export function generateServerReport(payload: {
  dataset_name: string;
  analysis_data?: Record<string, unknown>;
  ml_data?: Record<string, unknown>;
  research_data?: Record<string, unknown>;
  ai_synthesis?: string;
  metadata?: Record<string, unknown>;
}): Promise<ServerReportResponse> {
  return apiFetch<ServerReportResponse>(
    "/api/reports/generate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    60_000
  );
}
