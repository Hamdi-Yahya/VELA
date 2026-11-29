import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import {
  Code2,
  Columns2,
  Download,
  FileCode2,
  GripVertical,
  Play,
  Plus,
  RotateCcw,
  Rows2,
  Square,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/ui/StatusBadge";
import { Input, Select } from "../../components/ui/Input";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import {
  localDb,
  useLiveQuery,
  type CellOutputItem,
  type LocalCell,
} from "../../lib/local/db";

const DEFAULT_CELL_CODE = (csvName: string) =>
  `import pandas as pd\n\ndf = pd.read_csv("/workspace/${csvName}")\ndf.head(10)`;

/** Editor Analisis lokal berbasis Pyodide — patuh pada design.md §8.10, §6.2 & §12.1 */
export default function Editor() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const analysis = useDatasetStore((s) => s.analysis);
  const addToast = useUiStore((s) => s.addToast);

  const workspaces = useLiveQuery(
    () =>
      localDb.workspaces
        .where("kind")
        .equals("notebook")
        .reverse()
        .sortBy("updatedAt"),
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

  const [runtimeState, setRuntimeState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [runtimeMsg, setRuntimeMsg] = useState("Runtime Python belum dimuat");
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [focusedCellId, setFocusedCellId] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<"split" | "stack">("split");
  const [splitPct, setSplitPct] = useState(56);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const workerRef = useRef<Worker | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  // Shortcut Ctrl/Cmd+S untuk konfirmasi autosave workspace
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        addToast("Perubahan workspace tersimpan otomatis di browser ini.", "info");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addToast]);

  // Drag resize split-pane
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const rect = splitContainerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(72, Math.max(35, pct)));
    };
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isDraggingSplit]);

  // Buat workspace awal otomatis jika belum ada
  useEffect(() => {
    if (!workspaces.length) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      void (async () => {
        const count = await localDb.workspaces
          .where("kind")
          .equals("notebook")
          .count();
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
            source:
              "# Eksplorasi Dataset\nTekan Shift+Enter pada sel Python untuk melihat hasil di panel konsol kanan.",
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
    setRuntimeMsg(
      "Menyiapkan Python di browser (±30 MB sekali unduh, lalu tersimpan di cache)…"
    );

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
        if (data.result.stdout)
          outputs.push({ kind: "stdout", data: data.result.stdout });
        if (data.result.stderr)
          outputs.push({ kind: "stderr", data: data.result.stderr });
        if (data.result.html)
          outputs.push({ kind: "html", data: data.result.html });
        if (Array.isArray(data.result.images)) {
          data.result.images.forEach((b64) =>
            outputs.push({ kind: "image", data: b64 })
          );
        }
        if (data.result.error)
          outputs.push({ kind: "error", data: data.result.error });
        await localDb.cells.update(data.cellId, { outputs });
        setFocusedCellId(data.cellId);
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
    setFocusedCellId(cell.id);
    setRunningCellId(cell.id);
    workerRef.current.postMessage({
      type: "run",
      cellId: cell.id,
      code: cell.source,
    });
  };

  const runAllCells = () => {
    const codeCells = cells.filter((c) => c.type === "code");
    if (!codeCells.length || !workerRef.current) return;
    for (const c of codeCells) {
      workerRef.current.postMessage({
        type: "run",
        cellId: c.id,
        code: c.source,
      });
    }
  };

  const updateCellSource = async (cellId: string, source: string) => {
    await localDb.cells.update(cellId, { source });
    if (activeWsId) {
      await localDb.workspaces.update(activeWsId, {
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const addCell = async (type: "code" | "markdown", initialSource?: string) => {
    if (!activeWsId) return;
    const maxOrder = cells.reduce((m, c) => Math.max(m, c.order), -1);
    const id = crypto.randomUUID();
    await localDb.cells.put({
      id,
      workspaceId: activeWsId,
      order: maxOrder + 1,
      type,
      source:
        initialSource ??
        (type === "code" ? "# Tulis kode Python di sini\n" : "## Catatan\n"),
      outputs: [],
    });
    setFocusedCellId(id);
  };

  const deleteCell = async (cellId: string) => {
    await localDb.cells.delete(cellId);
    if (focusedCellId === cellId) setFocusedCellId(null);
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
      source: sourceFile
        ? DEFAULT_CELL_CODE(sourceFile.name)
        : 'print("Siap analisis")',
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
        kernelspec: {
          display_name: "Python 3",
          language: "python",
          name: "python3",
        },
      },
      nbformat: 4,
      nbformat_minor: 5,
    };
    const blob = new Blob([JSON.stringify(nb, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vela_notebook.ipynb";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPython = () => {
    const code = cells
      .map((c) =>
        c.type === "markdown"
          ? `# ${c.source.replace(/\n/g, "\n# ")}`
          : c.source
      )
      .join("\n\n");
    const blob = new Blob([code], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vela_analysis.py";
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
        source: Array.isArray(c.source)
          ? c.source.join("")
          : String(c.source ?? ""),
        outputs: [],
      }));
      await localDb.cells.bulkPut(importedCells);
      setSearchParams({ ws: id });
      addToast("Notebook berhasil diimpor ke workspace lokal.", "success");
    } catch {
      addToast("File .ipynb tidak valid.", "error");
    }
  };

  const snippets = [
    {
      label: "Baca dataset",
      code: DEFAULT_CELL_CODE(sourceFile?.name ?? "dataset.csv"),
    },
    {
      label: "Statistik ringkas",
      code: "df.describe(include='all').T",
    },
    {
      label: "Cek kosong & duplikat",
      code: 'print("Sel kosong per kolom:")\nprint(df.isna().sum()[df.isna().sum() > 0])\nprint("\\nBaris duplikat:", df.duplicated().sum())',
    },
    {
      label: "Plot distribusi",
      code: "import matplotlib.pyplot as plt\nnum_cols = df.select_dtypes('number').columns\nif len(num_cols):\n    fig, ax = plt.subplots(figsize=(6, 3.5))\n    df[num_cols[0]].hist(bins=18, color='#0a0a0a', edgecolor='#ffffff', ax=ax)\n    ax.set_title(f'Distribusi {num_cols[0]}')\n    ax.grid(axis='y', alpha=0.3)\n    plt.tight_layout()\n    plt.show()",
    },
    {
      label: "Korelasi angka",
      code: "corr = df.select_dtypes('number').corr()\ncorr.round(3)",
    },
  ];

  const cellsWithOutput = cells
    .map((cell, idx) => ({ cell, idx }))
    .filter(({ cell }) => cell.outputs.length > 0);

  const renderOutputs = (outputs: CellOutputItem[]) => (
    <div className="space-y-2.5 text-xs">
      {outputs.map((out, i) => {
        if (out.kind === "image") {
          return (
            <div
              key={i}
              className="border border-line bg-surface p-2 overflow-hidden"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <img
                src={`data:image/png;base64,${out.data}`}
                alt="Output grafik Python"
                className="max-w-full h-auto mx-auto"
              />
            </div>
          );
        }
        if (out.kind === "html") {
          return (
            <div
              key={i}
              className="overflow-x-auto border border-line bg-surface p-2 text-xs [&_table]:w-full [&_table]:border-collapse [&_th]:bg-subtle [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:border-t [&_td]:border-line [&_td]:tabular-nums"
              style={{ borderRadius: "var(--radius-sm)" }}
              dangerouslySetInnerHTML={{ __html: out.data }}
            />
          );
        }
        return (
          <pre
            key={i}
            className={[
              "p-3 overflow-x-auto font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap border",
              out.kind === "error" || out.kind === "stderr"
                ? "bg-critical-bg border-line text-critical"
                : "bg-subtle border-line text-fg",
            ].join(" ")}
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {out.data}
          </pre>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        overline="Alat · Python WebAssembly"
        title="Editor Analisis"
        lead="Jalankan Python (pandas, numpy, scikit-learn, matplotlib) langsung di browser kamu."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={13} />}
              onClick={createWorkspace}
            >
              Notebook baru
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Upload size={13} />}
              onClick={() => importRef.current?.click()}
            >
              Impor .ipynb
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={13} />}
              onClick={exportNotebook}
            >
              .ipynb
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<FileCode2 size={13} />}
              onClick={exportPython}
            >
              .py
            </Button>
          </>
        }
      />

      {/* Pesan ramah layar kecil (design.md §6.2) */}
      <Card padding="sm" className="md:hidden bg-subtle text-xs text-fg-2">
        Editor paling nyaman dipakai di layar laptop. Kamu tetap bisa melihat dan menjalankan isi workspace di sini.
      </Card>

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

      {/* Toolbar Pyodide & Layout */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="w-52">
              <Select
                aria-label="Pilih workspace"
                value={activeWsId}
                onChange={(e) => setSearchParams({ ws: e.target.value })}
                options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
              />
            </div>

            <StatusBadge
              kind={
                runtimeState === "ready"
                  ? "good"
                  : runtimeState === "error"
                    ? "critical"
                    : "info"
              }
              label={
                runtimeState === "ready"
                  ? "Python siap"
                  : runtimeState === "error"
                    ? "Runtime gagal"
                    : "Memuat Python…"
              }
            />

            {runtimeState !== "ready" && (
              <span className="text-xs text-muted truncate max-w-md">
                {runtimeMsg}
              </span>
            )}

            {sourceFile && (
              <span className="text-xs text-muted hidden xl:inline">
                File:{" "}
                <code className="text-fg font-mono">
                  /workspace/{sourceFile.name}
                </code>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="hidden lg:inline-flex items-center bg-subtle border border-line p-0.5 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <button
                type="button"
                onClick={() => setLayoutMode("split")}
                className={[
                  "inline-flex items-center gap-1 px-2 py-1 font-medium cursor-pointer",
                  layoutMode === "split"
                    ? "bg-surface text-fg border border-line font-semibold"
                    : "text-muted hover:text-fg border border-transparent",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                title="Mode Split-Pane (Editor kiri, Output kanan)"
              >
                <Columns2 size={12} /> Split
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("stack")}
                className={[
                  "inline-flex items-center gap-1 px-2 py-1 font-medium cursor-pointer",
                  layoutMode === "stack"
                    ? "bg-surface text-fg border border-line font-semibold"
                    : "text-muted hover:text-fg border border-transparent",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                title="Mode Notebook Vertikal"
              >
                <Rows2 size={12} /> Vertikal
              </button>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={<Play size={13} />}
              disabled={runtimeState !== "ready"}
              onClick={runAllCells}
            >
              Jalankan semua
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
              Reset
            </Button>
          </div>
        </div>

        {/* Snippet kode cepat */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-line text-xs">
          <span className="inline-flex items-center gap-1 text-muted mr-1 font-medium">
            <Code2 size={12} /> Snippet cepat:
          </span>
          {snippets.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => void addCell("code", s.code)}
              className="px-2.5 py-1 border border-line bg-surface text-fg-2 hover:text-fg hover:border-line-strong hover:bg-subtle transition-colors cursor-pointer"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              + {s.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Workspace Split-Pane atau Vertikal */}
      <div
        ref={splitContainerRef}
        className={[
          layoutMode === "split"
            ? "flex flex-col lg:flex-row gap-4 lg:gap-0 items-stretch"
            : "space-y-4",
          isDraggingSplit ? "select-none" : "",
        ].join(" ")}
      >
        {/* Left Pane: Cells */}
        <div
          className="space-y-3 min-w-0"
          style={
            layoutMode === "split"
              ? { flexBasis: `${splitPct}%`, flexShrink: 0 }
              : undefined
          }
        >
          {cells.map((cell, index) => {
            const isFocused = focusedCellId === cell.id;
            return (
              <Card
                key={cell.id}
                padding="md"
                onClick={() => setFocusedCellId(cell.id)}
                className={[
                  "space-y-2.5",
                  isFocused ? "border-line-strong" : "",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-muted">
                    [{index + 1}]{" "}
                    <span className="text-fg">
                      {cell.type === "code" ? "Python" : "Markdown"}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {cell.type === "code" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Play size={11} />}
                        loading={runningCellId === cell.id}
                        disabled={runtimeState !== "ready"}
                        onClick={(e) => {
                          e.stopPropagation();
                          runCell(cell);
                        }}
                      >
                        Jalankan
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} />}
                      aria-label="Hapus sel"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteCell(cell.id);
                      }}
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
                    onChange={(e) =>
                      void updateCellSource(cell.id, e.target.value)
                    }
                    aria-label="Catatan markdown"
                  />
                )}

                {cell.outputs.length > 0 && (
                  <div
                    className={
                      layoutMode === "split"
                        ? "lg:hidden border-t border-line pt-3"
                        : "border-t border-line pt-3"
                    }
                  >
                    {renderOutputs(cell.outputs)}
                  </div>
                )}
              </Card>
            );
          })}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={13} />}
              onClick={() => void addCell("code")}
            >
              Tambah sel kode
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<Plus size={13} />}
              onClick={() => void addCell("markdown")}
            >
              Tambah catatan
            </Button>
          </div>
        </div>

        {/* Drag Divider */}
        {layoutMode === "split" && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Ubah lebar panel editor dan konsol"
            onMouseDown={() => setIsDraggingSplit(true)}
            className="hidden lg:flex w-4 items-center justify-center cursor-col-resize group shrink-0"
          >
            <div className="w-1 h-24 rounded-full bg-line group-hover:bg-line-strong transition-colors flex items-center justify-center">
              <GripVertical
                size={12}
                className="text-muted group-hover:text-fg"
              />
            </div>
          </div>
        )}

        {/* Right Pane: Output Console */}
        {layoutMode === "split" && (
          <div className="hidden lg:block flex-1 min-w-0">
            <Card
              padding="md"
              className="sticky top-20 max-h-[calc(100vh-7rem)] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                <div className="flex items-center gap-2">
                  <Terminal size={14} className="text-fg" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
                    Konsol output & tabel
                  </h2>
                </div>
                <span className="text-[11px] text-muted tabular-nums">
                  {cellsWithOutput.length} sel ber-output
                </span>
              </div>

              {cellsWithOutput.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <Terminal size={22} className="text-muted mx-auto" />
                  <p className="text-xs font-medium text-fg">Belum ada output</p>
                  <p className="text-[11px] text-muted max-w-[240px] mx-auto leading-relaxed">
                    Klik tombol <strong>Jalankan</strong> atau tekan{" "}
                    <kbd className="px-1 py-0.5 bg-subtle border border-line font-mono text-[10px]">
                      Shift+Enter
                    </kbd>{" "}
                    di sel Python sebelah kiri.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cellsWithOutput.map(({ cell, idx }) => (
                    <div
                      key={cell.id}
                      className={[
                        "space-y-2 pb-4 border-b border-line last:border-b-0 last:pb-0",
                        focusedCellId === cell.id
                          ? "border-l-2 border-l-line-strong pl-2.5"
                          : "",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-muted">
                        <span>Out [{idx + 1}]</span>
                        {runningCellId === cell.id && (
                          <span className="text-fg">Menjalankan…</span>
                        )}
                      </div>
                      {renderOutputs(cell.outputs)}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>

      {/* Catatan penyimpanan lokal yang jujur (design.md §12.1) */}
      <p className="text-xs text-muted">
        Tersimpan di browser ini. Menghapus data browser akan menghapus workspace. Ekspor file{" "}
        <code className="font-mono">.ipynb</code> atau{" "}
        <code className="font-mono">.py</code> secara berkala untuk cadangan.
      </p>
    </div>
  );
}
