import { useEffect, useState } from "react";
import Dexie, { liveQuery, type Table } from "dexie";
import type {
  CleanReport,
  DatasetAnalysis,
  ResearchPaper,
  ResearchResult,
} from "../types";
import type { GraphPayload, MlEvaluationResult } from "../types.extra";

export interface LocalWorkspace {
  id: string;
  name: string;
  kind: "notebook" | "graph";
  createdAt: string;
  updatedAt: string;
}

export interface CellOutputItem {
  kind: "stdout" | "stderr" | "html" | "image" | "error";
  data: string;
}

export interface LocalCell {
  id: string;
  workspaceId: string;
  order: number;
  type: "code" | "markdown";
  source: string;
  outputs: CellOutputItem[];
}

export interface LocalGraph {
  workspaceId: string;
  payload: GraphPayload;
  updatedAt: string;
}

export interface LocalFileEntry {
  id: string;
  workspaceId: string;
  name: string;
  size: number;
  blob: Blob;
}

export interface DatasetVersionEntry {
  id: string;
  sourceName: string;
  strategy: string;
  report: CleanReport;
  csvText: string;
  createdAt: string;
}

export interface ProjectSnapshotEntry {
  id: string;
  name: string;
  filename: string;
  csvText: string | null;
  analysis: DatasetAnalysis | null;
  cleanReport: CleanReport | null;
  mlEvaluation: MlEvaluationResult | null;
  research: ResearchResult | null;
  savedGapKeys: string[];
  savedPapers?: Array<{
    key: string;
    paper: ResearchPaper;
    sintaRank?: string | null;
    savedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ChatConversationEntry {
  id: string;
  title: string;
  temporary?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageEntry {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  provider?: "local" | "gemini" | "ollama" | "backend_rag";
  sources?: string[];
  createdAt: string;
}

class DoraLocalDatabase extends Dexie {
  workspaces!: Table<LocalWorkspace, string>;
  cells!: Table<LocalCell, string>;
  graphs!: Table<LocalGraph, string>;
  files!: Table<LocalFileEntry, string>;
  datasetVersions!: Table<DatasetVersionEntry, string>;
  projects!: Table<ProjectSnapshotEntry, string>;
  conversations!: Table<ChatConversationEntry, string>;
  chatMessages!: Table<ChatMessageEntry, string>;

  constructor() {
    super("dora-local");
    this.version(1).stores({
      workspaces: "id, kind, updatedAt",
      cells: "id, workspaceId, order",
      graphs: "workspaceId, updatedAt",
      files: "id, workspaceId, name",
      datasetVersions: "id, sourceName, createdAt",
    });
    this.version(2).stores({
      workspaces: "id, kind, updatedAt",
      cells: "id, workspaceId, order",
      graphs: "workspaceId, updatedAt",
      files: "id, workspaceId, name",
      datasetVersions: "id, sourceName, createdAt",
      projects: "id, name, updatedAt",
    });
    this.version(3).stores({
      workspaces: "id, kind, updatedAt",
      cells: "id, workspaceId, order",
      graphs: "workspaceId, updatedAt",
      files: "id, workspaceId, name",
      datasetVersions: "id, sourceName, createdAt",
      projects: "id, name, updatedAt",
      conversations: "id, updatedAt",
      chatMessages: "id, conversationId, createdAt",
    });
  }
}

export const localDb = new DoraLocalDatabase();

export async function clearAllLocalData(): Promise<void> {
  await Promise.all([
    localDb.workspaces.clear(),
    localDb.cells.clear(),
    localDb.graphs.clear(),
    localDb.files.clear(),
    localDb.datasetVersions.clear(),
    localDb.projects.clear(),
    localDb.conversations.clear(),
    localDb.chatMessages.clear(),
  ]);
}

/** Hook reaktif ringan di atas Dexie liveQuery tanpa paket tambahan */
export function useLiveQuery<T>(
  querier: () => Promise<T> | T,
  deps: unknown[],
  defaultValue: T
): T {
  const [value, setValue] = useState<T>(defaultValue);

  useEffect(() => {
    const sub = liveQuery(querier).subscribe({
      next: (res) => setValue(res),
      error: () => {
        // Pertahankan nilai terakhir jika query gagal sesaat
      },
    });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return value;
}
