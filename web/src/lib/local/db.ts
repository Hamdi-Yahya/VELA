import { useEffect, useState } from "react";
import Dexie, { liveQuery, type Table } from "dexie";
import type { CleanReport } from "../types";
import type { GraphPayload } from "../types.extra";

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

class DoraLocalDatabase extends Dexie {
  workspaces!: Table<LocalWorkspace, string>;
  cells!: Table<LocalCell, string>;
  graphs!: Table<LocalGraph, string>;
  files!: Table<LocalFileEntry, string>;
  datasetVersions!: Table<DatasetVersionEntry, string>;

  constructor() {
    super("dora-local");
    this.version(1).stores({
      workspaces: "id, kind, updatedAt",
      cells: "id, workspaceId, order",
      graphs: "workspaceId, updatedAt",
      files: "id, workspaceId, name",
      datasetVersions: "id, sourceName, createdAt",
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

