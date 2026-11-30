import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  Check,
  Code2,
  Columns2,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  Eraser,
  Eye,
  FileCode2,
  GripVertical,
  Package,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Rows2,
  Send,
  Square,
  Table2,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/ui/StatusBadge";
import { Input, Select } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { analyzeDataset } from "../../lib/api/upload";
import type { DatasetAnalysis } from "../../lib/types";
import {
  localDb,
  useLiveQuery,
  type CellOutputItem,
  type LocalCell,
} from "../../lib/local/db";
import { formatInt } from "../../lib/format";

const DEFAULT_CELL_CODE = (csvName: string) =>
  `import pandas as pd\n\ndf = pd.read_csv("/workspace/${csvName}")\ndf.head(10)`;

let bootstrapNotebookPromise: Promise<string | null> | null = null;

interface PythonVarItem {
  name: string;
  type: string;
  summary: string;
  isDataFrame: boolean;
  rows?: number | null;
  cols?: number | null;
}

/** Render ringkas markdown aman tanpa HTML mentah */
function SimpleMarkdownPreview({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const renderInline = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((p, idx) => {
      if (p.startsWith("**") && p.endsWith("**")) {
        return (
          <strong key={idx} className="font-semibold text-fg">
            {p.slice(2, -2)}
          </strong>
        );
      }
      if (p.startsWith("`") && p.endsWith("`")) {
        return (
          <code
            key={idx}
            className="px-1 py-0.5 bg-subtle border border-line font-mono text-[11px] text-fg"
            style={{ borderRadius: "3px" }}
          >
            {p.slice(1, -1)}
          </code>
        );
      }
      return <span key={idx}>{p}</span>;
    });
  };

  return (
    <div className="space-y-1.5 text-xs text-fg-2 leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <div key={idx} className="h-1" />;
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="text-xs font-semibold text-fg pt-1">
              {renderInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="text-sm font-semibold text-fg pt-1">
              {renderInline(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h2 key={idx} className="text-base font-bold text-fg pt-1">
              {renderInline(line.slice(2))}
            </h2>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <p key={idx} className="pl-3 relative">
              <span className="absolute left-0 text-empiris">•</span>
              {renderInline(line.slice(2))}
            </p>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

/** Editor Analisis lokal berbasis Pyodide — Studio Pro (Multi-Notebook, Variable Inspector, Micropip & Sinkron DataFrame) */
export default function Editor() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const setDataset = useDatasetStore((s) => s.setDataset);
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
  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWsId) ?? null,
    [workspaces, activeWsId]
  );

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
  const [rightTab, setRightTab] = useState<"console" | "vars">("console");
  const [splitPct, setSplitPct] = useState(56);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  // Multi-notebook rename & delete
  const [renamingWs, setRenamingWs] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteWs, setConfirmDeleteWs] = useState(false);

  // Markdown preview mode per cell id (set of editing cell IDs)
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<
    Record<string, boolean>
  >({});

  // Variable Inspector & Micropip
  const [pyVars, setPyVars] = useState<PythonVarItem[]>([]);
  const [exportingDf, setExportingDf] = useState<string | null>(null);
  const [pkgInput, setPkgInput] = useState("");
  const [pkgBusy, setPkgBusy] = useState<string | null>(null);
  const [installedPkgs, setInstalledPkgs] = useState<string[]>([
    "numpy",
    "pandas",
    "scikit-learn",
    "matplotlib",
  ]);

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );
  const workerRef = useRef<Worker | null>(null);
  const sourceFileRef = useRef<File | null>(sourceFile);
  sourceFileRef.current = sourceFile;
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        addToast(
          "Perubahan notebook tersimpan otomatis di browser ini.",
          "info"
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addToast]);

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

  // Buat workspace awal otomatis jika belum ada (dengan lock agar React StrictMode tidak membuat duplikat)
  useEffect(() => {
    if (workspaces.length > 0) return;
    if (!bootstrapNotebookPromise) {
      bootstrapNotebookPromise = (async () => {
        const existing = await localDb.workspaces
          .where("kind")
          .equals("notebook")
          .toArray();
        if (existing.length > 0) return existing[0].id;
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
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
              "# Eksplorasi Dataset\nTekan **Shift+Enter** pada sel Python untuk melihat output di konsol kanan dan memantau variabel aktif (`df`) di **Inspektor Variabel**.",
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
        return id;
      })();
    }
    void bootstrapNotebookPromise.then((id) => {
      if (id && !requestedWs) {
        setSearchParams({ ws: id }, { replace: true });
      }
    });
  }, [workspaces.length, requestedWs, sourceFile, setSearchParams]);

  const mountFileToWorker = useCallback(async (worker: Worker, file: File | null) => {
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    worker.postMessage({
      type: "mount",
      files: [{ name: file.name, bytes: buf }],
    });
  }, []);

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    setRuntimeState("loading");
    setPyVars([]);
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
        variables?: PythonVarItem[];
        varName?: string;
        csvText?: string;
        pkg?: string;
        status?: "installing" | "done" | "error";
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
          await mountFileToWorker(worker, sourceFileRef.current);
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
        if (Array.isArray(data.variables)) {
          setPyVars(data.variables);
        }
        setFocusedCellId(data.cellId);
        setRunningCellId(null);
      } else if (data.type === "variables" && Array.isArray(data.variables)) {
        setPyVars(data.variables);
      } else if (
        data.type === "exported_df" &&
        data.varName &&
        typeof data.csvText === "string"
      ) {
        setExportingDf(null);
        const fileName = `${data.varName}_editor.csv`;
        const csvFile = new File([data.csvText], fileName, {
          type: "text/csv;charset=utf-8",
        });
        try {
          const analyzed = await analyzeDataset<DatasetAnalysis>(
            fileName,
            csvFile
          );
          setDataset(analyzed, csvFile);
          addToast(
            `DataFrame '${data.varName}' berhasil dikirim ke Analisis VELA (${fileName}).`,
            "success",
            {
              action: {
                label: "Buka Analisis",
                onClick: () => navigate("/analisis"),
              },
            }
          );
        } catch (err) {
          addToast(
            err instanceof Error
              ? err.message
              : "Gagal menganalisis DataFrame hasil ekspor.",
            "error"
          );
        }
      } else if (data.type === "pkg_status" && data.pkg) {
        if (data.status === "installing") {
          setPkgBusy(data.pkg);
        } else if (data.status === "done") {
          setPkgBusy(null);
          setInstalledPkgs((prev) =>
            prev.includes(data.pkg!) ? prev : [...prev, data.pkg!]
          );
          setPkgInput("");
          addToast(data.message ?? `Paket ${data.pkg} terpasang.`, "success");
        } else if (data.status === "error") {
          setPkgBusy(null);
          addToast(
            data.message ?? `Gagal memasang paket ${data.pkg}.`,
            "error"
          );
        }
      } else if (data.type === "fatal") {
        setRuntimeState("error");
        setRuntimeMsg(data.message ?? "Runtime gagal dimuat.");
        setRunningCellId(null);
        setExportingDf(null);
        setPkgBusy(null);
      }
    };

    workerRef.current = worker;
    worker.postMessage({ type: "init" });
  }, [mountFileToWorker, setDataset, addToast, navigate]);

  useEffect(() => {
    startWorker();
    return () => {
      workerRef.current?.terminate();
    };
  }, [startWorker]);

  useEffect(() => {
    if (runtimeState === "ready" && workerRef.current && sourceFile) {
      void mountFileToWorker(workerRef.current, sourceFile);
    }
  }, [runtimeState, sourceFile, mountFileToWorker]);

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

  const handleInstallPackage = (name: string) => {
    const clean = name.trim().toLowerCase();
    if (!clean || !workerRef.current || runtimeState !== "ready") return;
    if (installedPkgs.includes(clean)) {
      addToast(`Paket '${clean}' sudah tersedia di sesi ini.`, "info");
      return;
    }
    setPkgBusy(clean);
    workerRef.current.postMessage({ type: "install_pkg", pkg: clean });
  };

  const handleSendDfToAnalysis = (varName: string) => {
    if (!workerRef.current || runtimeState !== "ready") return;
    setExportingDf(varName);
    workerRef.current.postMessage({ type: "export_df", varName });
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
    if (type === "markdown") {
      setEditingMarkdownIds((prev) => ({ ...prev, [id]: true }));
    }
    setFocusedCellId(id);
  };

  const moveCell = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= cells.length) return;
    const current = cells[index];
    const swap = cells[targetIdx];
    await Promise.all([
      localDb.cells.update(current.id, { order: swap.order }),
      localDb.cells.update(swap.id, { order: current.order }),
    ]);
  };

  const duplicateCell = async (cell: LocalCell, index: number) => {
    if (!activeWsId) return;
    // Re-index cells so duplicate lands right below
    const newId = crypto.randomUUID();
    const reordered = [
      ...cells.slice(0, index + 1),
      {
        id: newId,
        workspaceId: activeWsId,
        order: index + 1,
        type: cell.type,
        source: cell.source,
        outputs: [],
      },
      ...cells.slice(index + 1),
    ].map((c, idx) => ({ ...c, order: idx }));
    await localDb.cells.bulkPut(reordered);
    setFocusedCellId(newId);
    addToast("Sel diduplikasi.", "info");
  };

  const clearCellOutput = async (cellId: string) => {
    await localDb.cells.update(cellId, { outputs: [] });
  };

  const clearAllOutputs = async () => {
    await Promise.all(
      cells.map((c) => localDb.cells.update(c.id, { outputs: [] }))
    );
    addToast("Semua output konsol dibersihkan.", "info");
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

  const commitRenameWorkspace = async () => {
    const clean = renameDraft.trim();
    if (!clean || !activeWsId) {
      setRenamingWs(false);
      return;
    }
    await localDb.workspaces.update(activeWsId, {
      name: clean,
      updatedAt: new Date().toISOString(),
    });
    setRenamingWs(false);
    addToast(`Nama notebook diubah menjadi “${clean}”.`, "success");
  };

  const deleteActiveWorkspace = async () => {
    if (!activeWsId || workspaces.length <= 1) return;
    const remaining = workspaces.filter((w) => w.id !== activeWsId);
    await localDb.cells.where("workspaceId").equals(activeWsId).delete();
    await localDb.workspaces.delete(activeWsId);
    setConfirmDeleteWs(false);
    if (remaining[0]) {
      setSearchParams({ ws: remaining[0].id }, { replace: true });
    }
    addToast("Notebook berhasil dihapus.", "info");
  };

  const exportNotebook = () => {
    const slug = (activeWorkspace?.name || "vela_notebook")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_");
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
    a.download = `${slug}.ipynb`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPython = () => {
    const slug = (activeWorkspace?.name || "vela_analysis")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_");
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
    a.download = `${slug}.py`;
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
      label: "Bersihkan & buat df_clean",
      code: "df_clean = df.drop_duplicates().copy()\nfor c in df_clean.select_dtypes('number').columns:\n    df_clean[c] = df_clean[c].fillna(df_clean[c].median())\nprint('Bentuk df_clean:', df_clean.shape)\ndf_clean.head(5)",
    },
    {
      label: "Plot distribusi",
      code: "import matplotlib.pyplot as plt\nnum_cols = df.select_dtypes('number').columns\nif len(num_cols):\n    fig, ax = plt.subplots(figsize=(6, 3.5))\n    df[num_cols[0]].hist(bins=18, color='#E76E3F', edgecolor='#ffffff', ax=ax)\n    ax.set_title(f'Distribusi {num_cols[0]}')\n    ax.grid(axis='y', alpha=0.3)\n    plt.tight_layout()\n    plt.show()",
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

  const renderVarsAndPackagesPanel = () => (
    <div className="space-y-5">
      {/* Variable Inspector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Braces size={12} className="text-empiris" />
            Variabel Aktif ({pyVars.length})
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={runtimeState !== "ready"}
            onClick={() => workerRef.current?.postMessage({ type: "inspect" })}
          >
            Segarkan
          </Button>
        </div>

        {pyVars.length === 0 ? (
          <div
            className="p-4 text-center border border-dashed border-line text-xs text-muted"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            Jalankan sel Python untuk melihat daftar DataFrame dan variabel aktif di memori.
          </div>
        ) : (
          <div
            className="divide-y divide-line border border-line bg-surface"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {pyVars.map((v) => (
              <div
                key={v.name}
                className="p-2.5 flex flex-col gap-1.5 hover:bg-subtle/40 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {v.isDataFrame ? (
                      <Table2 size={12} className="text-empiris shrink-0" />
                    ) : (
                      <Braces size={12} className="text-muted shrink-0" />
                    )}
                    <code className="text-xs font-mono font-semibold text-fg truncate">
                      {v.name}
                    </code>
                    <StatusBadge
                      kind={v.isDataFrame ? "empiris" : "info"}
                      label={
                        v.isDataFrame && v.rows != null && v.cols != null
                          ? `DF ${formatInt(v.rows)}×${formatInt(v.cols)}`
                          : v.type
                      }
                    />
                  </div>
                  {v.isDataFrame && (
                    <Button
                      variant="empiris"
                      size="sm"
                      icon={<Send size={11} />}
                      loading={exportingDf === v.name}
                      onClick={() => handleSendDfToAnalysis(v.name)}
                      title="Kirim DataFrame ini ke modul Analisis & ML VELA"
                    >
                      Kirim ke Analisis
                    </Button>
                  )}
                </div>
                <p className="text-[11px] font-mono text-muted break-all leading-relaxed">
                  {v.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Micropip Package Installer */}
      <div className="space-y-2.5 pt-3 border-t border-line">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Package size={12} className="text-literatur" />
            Paket Python (micropip)
          </span>
          <span className="text-[10.5px] text-muted tabular-nums">
            {installedPkgs.length} aktif
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {installedPkgs.map((p) => (
            <span
              key={p}
              className="px-2 py-0.5 text-[10.5px] font-mono bg-subtle border border-line text-fg-2"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              ✓ {p}
            </span>
          ))}
        </div>

        <div className="flex gap-1.5">
          <div className="flex-1">
            <Input
              placeholder="Nama paket (mis. scipy, seaborn)…"
              value={pkgInput}
              onChange={(e) => setPkgInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleInstallPackage(pkgInput);
              }}
              aria-label="Instal paket Python via micropip"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={pkgBusy !== null}
            disabled={runtimeState !== "ready" || !pkgInput.trim()}
            onClick={() => handleInstallPackage(pkgInput)}
          >
            Instal
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <span className="text-muted">Populer:</span>
          {["scipy", "statsmodels", "seaborn", "sympy"].map((p) => (
            <button
              key={p}
              type="button"
              disabled={runtimeState !== "ready" || pkgBusy !== null}
              onClick={() => handleInstallPackage(p)}
              className="px-2 py-0.5 border border-line bg-surface hover:bg-subtle text-fg-2 hover:text-fg transition-colors cursor-pointer disabled:opacity-50"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              + {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        overline="Studio Eksplorasi · Python WebAssembly"
        compass="empiris"
        title="Editor Analisis"
        lead="Jalankan Python (pandas, numpy, scikit-learn, matplotlib) langsung di browser lengkap dengan Variable Inspector dan sinkronisasi DataFrame ke analisis VELA."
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

      {/* Toolbar Pyodide, Multi-Notebook & Layout */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {renamingWs ? (
              <div className="flex items-center gap-1.5">
                <div className="w-52">
                  <Input
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void commitRenameWorkspace();
                      if (e.key === "Escape") setRenamingWs(false);
                    }}
                    aria-label="Nama notebook baru"
                  />
                </div>
                <Button
                  variant="empiris"
                  size="sm"
                  icon={<Check size={12} />}
                  onClick={() => void commitRenameWorkspace()}
                >
                  Simpan
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <div className="w-52">
                  <Select
                    aria-label="Pilih workspace"
                    value={activeWsId}
                    onChange={(e) => setSearchParams({ ws: e.target.value })}
                    options={workspaces.map((w) => ({
                      value: w.id,
                      label: w.name,
                    }))}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Pencil size={12} />}
                  title="Ganti nama notebook"
                  aria-label="Ganti nama notebook"
                  onClick={() => {
                    setRenameDraft(activeWorkspace?.name ?? "");
                    setRenamingWs(true);
                  }}
                />
                {workspaces.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={12} />}
                    title="Hapus notebook ini"
                    aria-label="Hapus notebook ini"
                    onClick={() => setConfirmDeleteWs(true)}
                  />
                )}
              </div>
            )}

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
                title="Mode Split-Pane (Editor kiri, Output & Variabel kanan)"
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

            {cellsWithOutput.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Eraser size={13} />}
                onClick={() => void clearAllOutputs()}
                title="Bersihkan seluruh output sel"
              >
                Bersihkan output
              </Button>
            )}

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
              icon={
                runningCellId ? <Square size={13} /> : <RotateCcw size={13} />
              }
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
            const isEditingMd = !!editingMarkdownIds[cell.id];
            return (
              <Card
                key={cell.id}
                padding="md"
                onClick={() => setFocusedCellId(cell.id)}
                className={[
                  "space-y-2.5",
                  isFocused ? "border-empiris" : "",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-muted">
                    [{index + 1}]{" "}
                    <span className="text-fg">
                      {cell.type === "code" ? "Python" : "Markdown"}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {cell.type === "code" ? (
                      <Button
                        variant="empiris"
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
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={
                          isEditingMd ? <Eye size={12} /> : <Edit3 size={12} />
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingMarkdownIds((prev) => ({
                            ...prev,
                            [cell.id]: !prev[cell.id],
                          }));
                        }}
                      >
                        {isEditingMd ? "Pratinjau" : "Sunting"}
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<ArrowUp size={12} />}
                      disabled={index === 0}
                      title="Pindah ke atas"
                      aria-label="Pindah sel ke atas"
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveCell(index, -1);
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<ArrowDown size={12} />}
                      disabled={index === cells.length - 1}
                      title="Pindah ke bawah"
                      aria-label="Pindah sel ke bawah"
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveCell(index, 1);
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<CopyPlus size={12} />}
                      title="Duplikasi sel"
                      aria-label="Duplikasi sel"
                      onClick={(e) => {
                        e.stopPropagation();
                        void duplicateCell(cell, index);
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Copy size={12} />}
                      title="Salin isi sel"
                      aria-label="Salin isi sel"
                      onClick={(e) => {
                        e.stopPropagation();
                        void navigator.clipboard.writeText(cell.source);
                        addToast("Isi sel disalin ke clipboard.", "info");
                      }}
                    />
                    {cell.outputs.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Eraser size={12} />}
                        title="Hapus output sel"
                        aria-label="Hapus output sel"
                        onClick={(e) => {
                          e.stopPropagation();
                          void clearCellOutput(cell.id);
                        }}
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} />}
                      title="Hapus sel"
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
                ) : isEditingMd ? (
                  <textarea
                    value={cell.source}
                    rows={Math.min(10, Math.max(3, cell.source.split("\n").length + 1))}
                    onChange={(e) =>
                      void updateCellSource(cell.id, e.target.value)
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-subtle border border-line text-fg focus:outline-none focus:border-empiris resize-y leading-relaxed"
                    style={{ borderRadius: "var(--radius-sm)" }}
                    aria-label="Catatan markdown"
                  />
                ) : (
                  <div
                    onDoubleClick={() =>
                      setEditingMarkdownIds((prev) => ({
                        ...prev,
                        [cell.id]: true,
                      }))
                    }
                    className="px-1 py-0.5 cursor-text"
                    title="Klik ganda atau tekan Sunting untuk mengubah catatan"
                  >
                    <SimpleMarkdownPreview text={cell.source} />
                  </div>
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
              Tambah catatan Markdown
            </Button>
          </div>

          {/* Pada mode vertikal, tampilkan Variable Inspector & Micropip di bawah sel */}
          {layoutMode === "stack" && (
            <Card padding="md" className="mt-4">
              {renderVarsAndPackagesPanel()}
            </Card>
          )}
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

        {/* Right Pane: Output Console + Variable Inspector */}
        {layoutMode === "split" && (
          <div className="hidden lg:block flex-1 min-w-0">
            <Card
              padding="md"
              className="sticky top-20 max-h-[calc(100vh-7rem)] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                <div
                  className="inline-flex items-center bg-subtle border border-line p-0.5 text-xs"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <button
                    type="button"
                    onClick={() => setRightTab("console")}
                    className={[
                      "inline-flex items-center gap-1.5 px-2.5 py-1 font-medium cursor-pointer transition-colors",
                      rightTab === "console"
                        ? "bg-surface text-fg border border-line font-semibold"
                        : "text-muted hover:text-fg border border-transparent",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    <Terminal size={12} />
                    Konsol ({cellsWithOutput.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab("vars")}
                    className={[
                      "inline-flex items-center gap-1.5 px-2.5 py-1 font-medium cursor-pointer transition-colors",
                      rightTab === "vars"
                        ? "bg-surface text-fg border border-line font-semibold"
                        : "text-muted hover:text-fg border border-transparent",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    <Braces size={12} />
                    Variabel &amp; Paket ({pyVars.length})
                  </button>
                </div>
              </div>

              {rightTab === "vars" ? (
                renderVarsAndPackagesPanel()
              ) : cellsWithOutput.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <Terminal size={22} className="text-muted mx-auto" />
                  <p className="text-xs font-medium text-fg">
                    Belum ada output
                  </p>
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
                          ? "border-l-2 border-l-empiris pl-2.5"
                          : "",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-muted">
                        <span>Out [{idx + 1}]</span>
                        {runningCellId === cell.id && (
                          <span className="text-empiris">Menjalankan…</span>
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

      <p className="text-xs text-muted">
        Tersimpan di browser ini. Menghapus data browser akan menghapus workspace. Ekspor file{" "}
        <code className="font-mono">.ipynb</code> atau{" "}
        <code className="font-mono">.py</code> secara berkala untuk cadangan.
      </p>

      <ConfirmDialog
        open={confirmDeleteWs}
        onClose={() => setConfirmDeleteWs(false)}
        onConfirm={() => void deleteActiveWorkspace()}
        dangerous
        title={`Hapus notebook “${activeWorkspace?.name ?? ""}”?`}
        description="Seluruh sel kode dan catatan di dalam notebook ini akan terhapus permanen dari penyimpanan browser."
        confirmLabel="Ya, hapus notebook"
      />
    </div>
  );
}
