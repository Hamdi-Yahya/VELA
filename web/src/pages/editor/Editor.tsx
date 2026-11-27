import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import {
  Download,
  FileCode2,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import StatusBadge from "../../components/ui/StatusBadge";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { localDb, useLiveQuery, type CellOutputItem, type LocalCell } from "../../lib/local/db";

const DEFAULT_CELL_CODE = (csvName: string) =>
  `import pandas as pd\n\ndf = pd.read_csv("/workspace/${csvName}")\ndf.head(10)`;

/** Editor Analisis lokal berbasis Pyodide (WebAssembly) dan IndexedDB */
export default function Editor() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const analysis = useDatasetStore((s) => s.analysis);
  const addToast = useUiStore((s) => s.addToast);

  const workspaces = useLiveQuery(
    () => localDb.workspaces.where("kind").equals("notebook").reverse().sortBy("updatedAt"),
    [],
    []
  );

  const requestedWs = searchParams.get("ws");
  const activeWsId = requestedWs || workspaces[0]?.id || "";

  const cells = useLiveQuery(
    () =>
      activeWsId
        ? localDb.cells.where("workspaceId").equals(activeWsId).sortBy("order")
        : Promise.resolve([] as LocalCell[]),
    [activeWsId],
    [] as LocalCell[]
  );

  const [runtimeState, setRuntimeState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [runtimeMsg, setRuntimeMsg] = useState("Runtime Python belum dimuat");
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const workerRef = useRef<Worker | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Buat workspace awal otomatis jika belum ada
  useEffect(() => {
    if (!workspaces.length) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      void (async () => {
        const count = await localDb.workspaces.where("kind").equals("notebook").count();
        if (count > 0) return;
        await localDb.workspaces.put({
          id,
          name: "Analisis Data Utama",
          kind: "notebook",
          createdAt: now,
          updatedAt: now,
        });
        await localDb.cells.bulkPut([
          {
            id: crypto.randomUUID(),
            workspaceId: id,
            order: 0,
            type: "markdown",
            source: "# Eksplorasi Dataset\nJalankan sel Python di bawah ini langsung di browser.",
            outputs: [],
          },
          {
            id: crypto.randomUUID(),
            workspaceId: id,
            order: 1,
            type: "code",
            source: sourceFile
              ? DEFAULT_CELL_CODE(sourceFile.name)
              : 'import pandas as pd\nimport numpy as np\n\ndf = pd.DataFrame({"x": [1, 2, 3, 4], "y": [10, 20, 18, 25]})\ndf.describe()',
            outputs: [],
          },
        ]);
        setSearchParams({ ws: id }, { replace: true });
      })();
    }
  }, [workspaces.length, analysis?.filename, sourceFile, setSearchParams]);

  const mountActiveFile = useCallback(
    async (worker: Worker) => {
      if (!sourceFile) return;
      const buf = new Uint8Array(await sourceFile.arrayBuffer());
      worker.postMessage({
        type: "mount",
        files: [{ name: sourceFile.name, bytes: buf }],
      });
    },
    [sourceFile]
  );

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    setRuntimeState("loading");
    setRuntimeMsg("Menyiapkan Python di browser (±30 MB pertama kali, selanjutnya di-cache)…");

    const worker = new Worker(
      new URL("../../workers/python.worker.ts", import.meta.url),
      { type: "module" }
    );

    worker.onmessage = async (event: MessageEvent) => {
      const data = event.data as {
        type: string;
        stage?: string;
        message?: string;
        cellId?: string;
        result?: {
          stdout?: string;
          stderr?: string;
          html?: string;
          images?: string[];
          error?: string;
        };
      };

      if (data.type === "status") {
        setRuntimeMsg(data.message ?? "");
        if (data.stage === "ready") {
          setRuntimeState("ready");
          await mountActiveFile(worker);
        }
      } else if (data.type === "result" && data.cellId && data.result) {
        const outputs: CellOutputItem[] = [];
        if (data.result.stdout) outputs.push({ kind: "stdout", data: data.result.stdout });
        if (data.result.stderr) outputs.push({ kind: "stderr", data: data.result.stderr });
        if (data.result.html) outputs.push({ kind: "html", data: data.result.html });
        if (Array.isArray(data.result.images)) {
          data.result.images.forEach((b64) => outputs.push({ kind: "image", data: b64 }));
        }
        if (data.result.error) outputs.push({ kind: "error", data: data.result.error });
        await localDb.cells.update(data.cellId, { outputs });
        setRunningCellId(null);
      } else if (data.type === "fatal") {
        setRuntimeState("error");
        setRuntimeMsg(data.message ?? "Runtime gagal dimuat.");
        setRunningCellId(null);
      }
    };

    workerRef.current = worker;
    worker.postMessage({ type: "init" });
  }, [mountActiveFile]);

  useEffect(() => {
    startWorker();
    return () => {
      workerRef.current?.terminate();
    };
  }, [startWorker]);

  useEffect(() => {
    if (runtimeState === "ready" && workerRef.current && sourceFile) {
      void mountActiveFile(workerRef.current);
    }
  }, [runtimeState, sourceFile, mountActiveFile]);

  const runCell = (cell: LocalCell) => {
    if (!workerRef.current || cell.type !== "code") return;
    setRunningCellId(cell.id);
    workerRef.current.postMessage({ type: "run", cellId: cell.id, code: cell.source });
  };

  const runAllCells = () => {
    const codeCells = cells.filter((c) => c.type === "code");
    if (!codeCells.length || !workerRef.current) return;
    for (const c of codeCells) {
      workerRef.current.postMessage({ type: "run", cellId: c.id, code: c.source });
    }
  };

  const updateCellSource = async (cellId: string, source: string) => {
    await localDb.cells.update(cellId, { source });
    if (activeWsId) {
      await localDb.workspaces.update(activeWsId, { updatedAt: new Date().toISOString() });
    }
  };

  const addCell = async (type: "code" | "markdown", initialSource?: string) => {
    if (!activeWsId) return;
    const maxOrder = cells.reduce((m, c) => Math.max(m, c.order), -1);
    await localDb.cells.put({
      id: crypto.randomUUID(),
      workspaceId: activeWsId,
      order: maxOrder + 1,
      type,
      source: initialSource ?? (type === "code" ? "# Tulis kode Python di sini\n" : "## Catatan\n"),
      outputs: [],
    });
  };

  const deleteCell = async (cellId: string) => {
    await localDb.cells.delete(cellId);
  };

  const createWorkspace = async () => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await localDb.workspaces.put({
      id,
      name: `Notebook ${workspaces.length + 1}`,
      kind: "notebook",
      createdAt: now,
      updatedAt: now,
    });
    await localDb.cells.put({
      id: crypto.randomUUID(),
      workspaceId: id,
      order: 0,
      type: "code",
      source: sourceFile ? DEFAULT_CELL_CODE(sourceFile.name) : 'print("Siap analisis")',
      outputs: [],
    });
    setSearchParams({ ws: id });
  };

  const exportNotebook = () => {
    const nb = {
      cells: cells.map((c) => ({
        cell_type: c.type,
        metadata: {},
        ...(c.type === "code" ? { execution_count: null, outputs: [] } : {}),
        source: c.source.split("\n").map((l) => `${l}\n`),
      })),
      metadata: {
        kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
      },
      nbformat: 4,
      nbformat_minor: 5,
    };
    const blob = new Blob([JSON.stringify(nb, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dora_notebook.ipynb";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPython = () => {
    const code = cells
      .map((c) => (c.type === "markdown" ? `# ${c.source.replace(/\n/g, "\n# ")}` : c.source))
      .join("\n\n");
    const blob = new Blob([code], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dora_analysis.py";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importIpynb = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as {
        cells?: Array<{ cell_type?: string; source?: string | string[] }>;
      };
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await localDb.workspaces.put({
        id,
        name: file.name.replace(/\.ipynb$/i, ""),
        kind: "notebook",
        createdAt: now,
        updatedAt: now,
      });
      const importedCells: LocalCell[] = (parsed.cells ?? []).map((c, idx) => ({
        id: crypto.randomUUID(),
        workspaceId: id,
        order: idx,
        type: c.cell_type === "markdown" ? "markdown" : "code",
        source: Array.isArray(c.source) ? c.source.join("") : String(c.source ?? ""),
        outputs: [],
      }));
      await localDb.cells.bulkPut(importedCells);
      setSearchParams({ ws: id });
      addToast("Notebook berhasil diimpor ke workspace lokal.", "success");
    } catch {
      addToast("File .ipynb tidak valid.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        overline="Alat · Lokal di Browser"
        title="Editor Analisis"
        lead="Jalankan kode Python (pandas, numpy, scikit-learn, matplotlib) langsung di browser. Workspace tersimpan di IndexedDB perangkat kamu."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<Plus size={13} />} onClick={createWorkspace}>
              Notebook Baru
            </Button>
            <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => importRef.current?.click()}>
              Impor .ipynb
            </Button>
            <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={exportNotebook}>
              Ekspor .ipynb
            </Button>
            <Button variant="ghost" size="sm" icon={<FileCode2 size={13} />} onClick={exportPython}>
              .py
            </Button>
          </>
        }
      />

      <input
        ref={importRef}
        type="file"
        accept=".ipynb"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importIpynb(f);
          e.target.value = "";
        }}
      />

      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56">
            <Select
              aria-label="Pilih workspace"
              value={activeWsId}
              onChange={(e) => setSearchParams({ ws: e.target.value })}
              options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
            />
          </div>
          <StatusBadge
            kind={runtimeState === "ready" ? "good" : runtimeState === "error" ? "critical" : "info"}
            label={runtimeMsg}
          />
          {sourceFile && (
            <span className="text-xs text-muted">
              File terpasang: <code className="text-fg">/workspace/{sourceFile.name}</code>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={<Play size={13} />}
            disabled={runtimeState !== "ready"}
            onClick={runAllCells}
          >
            Jalankan Semua
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={runningCellId ? <Square size={13} /> : <RotateCcw size={13} />}
            onClick={() => {
              setRunningCellId(null);
              startWorker();
              addToast("Runtime Python di-reset.", "info");
            }}
          >
            Reset Runtime
          </Button>
        </div>
      </Card>

      {/* Template cepat */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">Template sel:</span>
        <button
          type="button"
          className="px-2.5 py-1 border border-line bg-surface hover:border-fg-2 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          onClick={() =>
            void addCell(
              "code",
              DEFAULT_CELL_CODE(sourceFile?.name ?? "dataset.csv")
            )
          }
        >
          + Baca dataset aktif
        </button>
        <button
          type="button"
          className="px-2.5 py-1 border border-line bg-surface hover:border-fg-2 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          onClick={() => void addCell("code", "df.describe(include='all')")}
        >
          + Statistik ringkas
        </button>
        <button
          type="button"
          className="px-2.5 py-1 border border-line bg-surface hover:border-fg-2 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          onClick={() =>
            void addCell(
              "code",
              "import matplotlib.pyplot as plt\nnum_cols = df.select_dtypes('number').columns\nif len(num_cols):\n    df[num_cols[0]].hist(bins=15, color='#0a0a0a')\n    plt.title(num_cols[0])\n    plt.show()"
            )
          }
        >
          + Plot distribusi
        </button>
      </div>

      {/* Daftar Sel */}
      <div className="space-y-4">
        {cells.map((cell, index) => (
          <Card key={cell.id} padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-muted">
                [{index + 1}] {cell.type === "code" ? "Python" : "Catatan Markdown"}
              </span>
              <div className="flex items-center gap-1.5">
                {cell.type === "code" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Play size={12} />}
                    loading={runningCellId === cell.id}
                    disabled={runtimeState !== "ready"}
                    onClick={() => runCell(cell)}
                  >
                    Jalankan
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={13} />}
                  aria-label="Hapus sel"
                  onClick={() => void deleteCell(cell.id)}
                />
              </div>
            </div>

            {cell.type === "code" ? (
              <div
                className="border border-line overflow-hidden text-sm"
                style={{ borderRadius: "var(--radius-sm)" }}
                onKeyDown={(e) => {
                  if (e.shiftKey && e.key === "Enter") {
                    e.preventDefault();
                    runCell(cell);
                  }
                }}
              >
                <CodeMirror
                  value={cell.source}
                  extensions={[python()]}
                  theme={isDark ? "dark" : "light"}
                  onChange={(val) => void updateCellSource(cell.id, val)}
                  basicSetup={{ lineNumbers: true, foldGutter: false }}
                />
              </div>
            ) : (
              <Input
                value={cell.source}
                onChange={(e) => void updateCellSource(cell.id, e.target.value)}
                aria-label="Catatan markdown"
              />
            )}

            {cell.outputs.length > 0 && (
              <div className="border-t border-line pt-3 space-y-2 text-xs">
                {cell.outputs.map((out, i) => {
                  if (out.kind === "image") {
                    return (
                      <img
                        key={i}
                        src={`data:image/png;base64,${out.data}`}
                        alt="Output grafik"
                        className="max-w-full border border-line bg-white"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      />
                    );
                  }
                  if (out.kind === "html") {
                    return (
                      <div
                        key={i}
                        className="overflow-x-auto border border-line p-2 [&_table]:w-full [&_table]:border-collapse [&_th]:bg-subtle [&_th]:px-2 [&_th]:py-1 [&_td]:px-2 [&_td]:py-1 [&_td]:border-t [&_td]:border-line"
                        style={{ borderRadius: "var(--radius-sm)" }}
                        dangerouslySetInnerHTML={{ __html: out.data }}
                      />
                    );
                  }
                  return (
                    <pre
                      key={i}
                      className={[
                        "p-3 overflow-x-auto font-mono whitespace-pre-wrap",
                        out.kind === "error" || out.kind === "stderr"
                          ? "bg-critical-bg text-critical"
                          : "bg-subtle text-fg",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      {out.data}
                    </pre>
                  );
                })}
              </div>
            )}
          </Card>
        ))}

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<Plus size={13} />} onClick={() => void addCell("code")}>
            Tambah Sel Kode
          </Button>
          <Button variant="ghost" size="sm" icon={<Plus size={13} />} onClick={() => void addCell("markdown")}>
            Tambah Catatan
          </Button>
        </div>
      </div>
    </div>
  );
}
