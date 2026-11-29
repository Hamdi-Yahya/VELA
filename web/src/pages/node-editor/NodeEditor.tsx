import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Archive,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  CopyPlus,
  Download,
  Eraser,
  History,
  LayoutTemplate,
  Network,
  Package,
  Pencil,
  Play,
  Plus,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Checkbox, Input, Select } from "../../components/ui/Input";
import { ConfirmDialog, Dialog } from "../../components/ui/Dialog";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import {
  exportGraph,
  exportGraphArtifact,
  fetchGraphNodes,
  fetchGraphPlugins,
  runGraphPipeline,
  validateGraph,
} from "../../lib/api/graph";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { localDb, useLiveQuery } from "../../lib/local/db";
import type { GraphNodeSpec, GraphPayload } from "../../lib/types.extra";

type FlowNodeData = {
  spec: GraphNodeSpec;
  parameters: Record<string, unknown>;
  errorMsg?: string;
};

type DoraFlowNode = Node<FlowNodeData, "dora">;

interface GraphSnapshot {
  nodes: DoraFlowNode[];
  edges: Edge[];
}

interface PipelineRunRecord {
  id: string;
  ranAt: string;
  nodeCount: number;
  warnings: string[];
  nodes: Array<{
    node_id: string;
    name: string;
    category: string;
    status: string;
    metrics?: Record<string, unknown>;
    shape?: [number, number];
  }>;
}

/** Node VELA dengan indikator kategori & error jelas */
function DoraNode({ data, selected }: NodeProps<DoraFlowNode>) {
  const { spec, errorMsg } = data;

  return (
    <div
      className={[
        "bg-surface border min-w-[196px] max-w-[244px] overflow-hidden transition-colors",
        errorMsg
          ? "border-critical"
          : selected
            ? "border-empiris shadow-sm"
            : "border-line hover:border-line-strong",
      ].join(" ")}
      style={{ borderRadius: "var(--radius-sm)" }}
    >
      <div className="px-3 py-1.5 flex items-center justify-between gap-2 bg-subtle border-b border-line">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted truncate">
          {spec.category}
        </span>
        <span className="text-[10px] font-mono text-muted shrink-0">
          {spec.inputs.length}→{spec.outputs.length}
        </span>
      </div>

      <div className="px-3 py-2 space-y-1">
        <p className="text-xs font-semibold text-fg truncate">{spec.name}</p>
        {(spec.inputs.length > 0 || spec.outputs.length > 0) && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-muted font-mono pt-0.5">
            <span className="truncate">
              {spec.inputs.map((i) => i.name).join(", ") || "—"}
            </span>
            <span className="truncate text-right">
              {spec.outputs.map((o) => o.name).join(", ") || "—"}
            </span>
          </div>
        )}
        {errorMsg && (
          <p className="text-[11px] text-critical mt-1 leading-tight bg-critical-bg px-2 py-1">
            {errorMsg}
          </p>
        )}
      </div>

      {spec.inputs.map((inp, idx) => (
        <Handle
          key={`in-${inp.name}`}
          type="target"
          position={Position.Left}
          id={inp.name}
          style={{
            top: `${32 + ((idx + 1) / (spec.inputs.length + 1)) * 62}%`,
            width: 8,
            height: 8,
            background: "var(--surface)",
            border: `1.5px solid ${errorMsg ? "var(--critical)" : "var(--empiris)"}`,
          }}
          title={`Input: ${inp.name} (${inp.type})`}
        />
      ))}

      {spec.outputs.map((out, idx) => (
        <Handle
          key={`out-${out.name}`}
          type="source"
          position={Position.Right}
          id={out.name}
          style={{
            top: `${32 + ((idx + 1) / (spec.outputs.length + 1)) * 62}%`,
            width: 8,
            height: 8,
            background: errorMsg ? "var(--critical)" : "var(--empiris)",
            border: "1.5px solid var(--surface)",
          }}
          title={`Output: ${out.name} (${out.type})`}
        />
      ))}
    </div>
  );
}

const NODE_TYPES = { dora: DoraNode };
const LEGACY_GRAPH_ID = "default-graph";
let bootstrapGraphPromise: Promise<string | null> | null = null;

const DEFAULT_EDGE_STYLE = {
  stroke: "var(--muted)",
  strokeWidth: 1.5,
};

function cloneSnapshot(nodes: DoraFlowNode[], edges: Edge[]): GraphSnapshot {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      data: {
        ...n.data,
        parameters: { ...n.data.parameters },
      },
    })),
    edges: edges.map((e) => ({ ...e })),
  };
}

/** Halaman Node Editor visual Studio Pro — Undo/Redo, Multi-Pipeline, Preset, Smart Form & Run History */
export default function NodeEditor() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const addToast = useUiStore((s) => s.addToast);
  const importRef = useRef<HTMLInputElement>(null);
  const codePanelRef = useRef<HTMLDivElement>(null);

  const nodesQuery = useQuery({
    queryKey: ["graph-nodes"],
    queryFn: fetchGraphNodes,
    staleTime: 5 * 60 * 1000,
  });

  const pluginsQuery = useQuery({
    queryKey: ["graph-plugins"],
    queryFn: fetchGraphPlugins,
    staleTime: 5 * 60 * 1000,
  });

  const specMap = useMemo(() => {
    const map = new Map<string, GraphNodeSpec>();
    (nodesQuery.data?.nodes ?? []).forEach((n) => map.set(n.id, n));
    return map;
  }, [nodesQuery.data]);

  const graphWorkspaces = useLiveQuery(
    () =>
      localDb.workspaces
        .where("kind")
        .equals("graph")
        .reverse()
        .sortBy("updatedAt"),
    [],
    []
  );

  const [activeGraphId, setActiveGraphId] = useState<string>("");
  const [renamingGraph, setRenamingGraph] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteGraph, setConfirmDeleteGraph] = useState(false);

  const [nodes, setNodes, onNodesChange] = useNodesState<DoraFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [paletteFilter, setPaletteFilter] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<
    "classification" | "regression" | "clustering"
  >("classification");

  // Undo / Redo stacks
  const [past, setPast] = useState<GraphSnapshot[]>([]);
  const [future, setFuture] = useState<GraphSnapshot[]>([]);

  const [validationRes, setValidationRes] = useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [exportedCode, setExportedCode] = useState<string | null>(null);
  const [runHistory, setRunHistory] = useState<PipelineRunRecord[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pluginsDialogOpen, setPluginsDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);

  const activeWorkspace = useMemo(
    () => graphWorkspaces.find((w) => w.id === activeGraphId) ?? null,
    [graphWorkspaces, activeGraphId]
  );

  const pushHistory = useCallback(() => {
    setPast((prev) => [...prev.slice(-29), cloneSnapshot(nodes, edges)]);
    setFuture([]);
  }, [nodes, edges]);

  const handleUndo = useCallback(() => {
    setPast((prev) => {
      if (!prev.length) return prev;
      const last = prev[prev.length - 1];
      setFuture((f) => [cloneSnapshot(nodes, edges), ...f.slice(0, 29)]);
      setNodes(last.nodes);
      setEdges(last.edges);
      return prev.slice(0, -1);
    });
  }, [nodes, edges, setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (!prev.length) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-29), cloneSnapshot(nodes, edges)]);
      setNodes(next.nodes);
      setEdges(next.edges);
      return prev.slice(1);
    });
  }, [nodes, edges, setNodes, setEdges]);

  // Inisialisasi workspace graph awal (migrasi dari default-graph bila ada, aman terhadap React StrictMode)
  useEffect(() => {
    if (graphWorkspaces.length > 0) {
      if (!activeGraphId) setActiveGraphId(graphWorkspaces[0].id);
      return;
    }
    if (!bootstrapGraphPromise) {
      bootstrapGraphPromise = (async () => {
        const existing = await localDb.workspaces
          .where("kind")
          .equals("graph")
          .toArray();
        if (existing.length > 0) return existing[0].id;
        const now = new Date().toISOString();
        const legacy = await localDb.graphs.get(LEGACY_GRAPH_ID);
        const id = legacy ? LEGACY_GRAPH_ID : crypto.randomUUID();
        await localDb.workspaces.put({
          id,
          name: "Pipeline Utama",
          kind: "graph",
          createdAt: now,
          updatedAt: now,
        });
        return id;
      })();
    }
    void bootstrapGraphPromise.then((id) => {
      if (id && !activeGraphId) setActiveGraphId(id);
    });
  }, [graphWorkspaces, activeGraphId]);

  // Muat payload graph saat activeGraphId atau specMap siap
  const loadedGraphIdRef = useRef<string>("");
  useEffect(() => {
    if (!specMap.size || !activeGraphId) return;
    if (loadedGraphIdRef.current === activeGraphId) return;
    loadedGraphIdRef.current = activeGraphId;

    void (async () => {
      const saved = await localDb.graphs.get(activeGraphId);
      setPast([]);
      setFuture([]);
      setSelectedNodeId(null);
      setValidationRes(null);
      if (saved && saved.payload.nodes.length > 0) {
        const loadedNodes: DoraFlowNode[] = [];
        saved.payload.nodes.forEach((n) => {
          const spec = specMap.get(n.spec_id);
          if (!spec) return;
          loadedNodes.push({
            id: n.id,
            type: "dora",
            position: { x: n.position[0], y: n.position[1] },
            data: { spec, parameters: n.parameters },
          });
        });
        const loadedEdges: Edge[] = saved.payload.connections.map((c, idx) => ({
          id: `e-${idx}-${c[0]}-${c[2]}`,
          source: c[0],
          sourceHandle: c[1],
          target: c[2],
          targetHandle: c[3],
          style: DEFAULT_EDGE_STYLE,
        }));
        setNodes(loadedNodes);
        setEdges(loadedEdges);
      } else {
        setNodes([]);
        setEdges([]);
      }
    })();
  }, [specMap, activeGraphId, setNodes, setEdges]);

  const toPayload = useCallback((): GraphPayload => {
    return {
      version: 1,
      nodes: nodes.map((n) => ({
        id: n.id,
        spec_id: n.data.spec.id,
        parameters: n.data.parameters,
        position: [Math.round(n.position.x), Math.round(n.position.y)],
      })),
      connections: edges.map((e) => [
        e.source,
        e.sourceHandle || "table",
        e.target,
        e.targetHandle || "table",
      ]),
    };
  }, [nodes, edges]);

  // Autosave ke IndexedDB untuk workspace graph aktif
  useEffect(() => {
    if (!activeGraphId || loadedGraphIdRef.current !== activeGraphId) return;
    const t = setTimeout(() => {
      const now = new Date().toISOString();
      void localDb.graphs.put({
        workspaceId: activeGraphId,
        payload: toPayload(),
        updatedAt: now,
      });
    }, 500);
    return () => clearTimeout(t);
  }, [nodes, edges, toPayload, activeGraphId]);

  const duplicateSelectedNode = useCallback(() => {
    const source = nodes.find((n) => n.id === selectedNodeId);
    if (!source) return;
    pushHistory();
    const id = `n${Date.now().toString(36).slice(-4)}${nodes.length + 1}`;
    const copy: DoraFlowNode = {
      id,
      type: "dora",
      position: { x: source.position.x + 36, y: source.position.y + 36 },
      data: {
        spec: source.data.spec,
        parameters: { ...source.data.parameters },
      },
    };
    setNodes((nds) => [...nds, copy]);
    setSelectedNodeId(id);
    addToast(`Node “${source.data.spec.name}” diduplikasi.`, "info");
  }, [nodes, selectedNodeId, pushHistory, setNodes, addToast]);

  // Pintasan keyboard Undo / Redo / Duplicate Node
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "d" &&
        selectedNodeId
      ) {
        e.preventDefault();
        duplicateSelectedNode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, selectedNodeId, duplicateSelectedNode]);

  const onConnect = useCallback(
    (conn: Connection) => {
      pushHistory();
      setEdges((eds) => addEdge({ ...conn, style: DEFAULT_EDGE_STYLE }, eds));
    },
    [setEdges, pushHistory]
  );

  const styledEdges = useMemo(
    () =>
      edges.map((e) => ({
        ...e,
        style: e.selected
          ? { stroke: "var(--empiris)", strokeWidth: 2 }
          : DEFAULT_EDGE_STYLE,
      })),
    [edges]
  );

  const addNodeToCanvas = (
    spec: GraphNodeSpec,
    pos?: { x: number; y: number }
  ) => {
    pushHistory();
    const id = `n${Date.now().toString(36).slice(-4)}${nodes.length + 1}`;
    const newNode: DoraFlowNode = {
      id,
      type: "dora",
      position: pos ?? {
        x: 70 + (nodes.length % 4) * 240,
        y: 65 + Math.floor(nodes.length / 4) * 140,
      },
      data: { spec, parameters: { ...spec.default_params } },
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const loadTemplatePreset = (
    preset: "classification" | "regression" | "clustering"
  ) => {
    const loadSpec = specMap.get("load_dataset");
    const splitSpec = specMap.get("split");
    const prepSpec = specMap.get("preprocess");
    const trainSpec = specMap.get("train");
    const evalSpec = specMap.get("evaluate");

    if (!loadSpec || !prepSpec || !trainSpec || !evalSpec) {
      addToast("Beberapa node dasar belum tersedia di registry.", "warning");
      return;
    }

    const allSpecs = Array.from(specMap.values());
    const targetCol =
      analysis?.ml_intelligence?.task_detection?.primary_task?.target ||
      analysis?.column_names?.[analysis.column_names.length - 1] ||
      "target";

    if (preset === "clustering") {
      if (!splitSpec) {
        addToast("Node split tidak ditemukan di registry.", "warning");
        return;
      }
      const clusterModel =
        specMap.get("model:kmeans") ||
        specMap.get("sklearn:kmeans") ||
        allSpecs.find(
          (s) =>
            s.category.toLowerCase().includes("cluster") ||
            s.id.toLowerCase().includes("kmeans") ||
            (s.task_types ?? []).includes("clustering")
        );
      if (!clusterModel) {
        addToast("Node algoritma clustering belum tersedia di registry.", "warning");
        return;
      }
      pushHistory();
      const templateNodes: DoraFlowNode[] = [
        { id: "n1", type: "dora", position: { x: 40, y: 140 }, data: { spec: loadSpec, parameters: { ...loadSpec.default_params } } },
        { id: "n2", type: "dora", position: { x: 260, y: 140 }, data: { spec: splitSpec, parameters: { ...splitSpec.default_params, target: "", task: "clustering" } } },
        { id: "n3", type: "dora", position: { x: 490, y: 110 }, data: { spec: prepSpec, parameters: { ...prepSpec.default_params, target: "" } } },
        { id: "n4", type: "dora", position: { x: 490, y: 275 }, data: { spec: clusterModel, parameters: { ...clusterModel.default_params } } },
        { id: "n5", type: "dora", position: { x: 750, y: 170 }, data: { spec: trainSpec, parameters: { ...trainSpec.default_params, task: "clustering", target: "" } } },
        { id: "n6", type: "dora", position: { x: 1000, y: 170 }, data: { spec: evalSpec, parameters: { ...evalSpec.default_params, task: "clustering", target: "" } } },
      ];
      const templateEdges: Edge[] = [
        { id: "e1", source: "n1", sourceHandle: "table", target: "n2", targetHandle: "table", style: DEFAULT_EDGE_STYLE },
        { id: "e2", source: "n2", sourceHandle: "train", target: "n3", targetHandle: "train", style: DEFAULT_EDGE_STYLE },
        { id: "e3", source: "n2", sourceHandle: "test", target: "n3", targetHandle: "test", style: DEFAULT_EDGE_STYLE },
        { id: "e4", source: "n3", sourceHandle: "train", target: "n5", targetHandle: "train", style: DEFAULT_EDGE_STYLE },
        { id: "e5", source: "n4", sourceHandle: "estimator", target: "n5", targetHandle: "estimator", style: DEFAULT_EDGE_STYLE },
        { id: "e6", source: "n5", sourceHandle: "model", target: "n6", targetHandle: "model", style: DEFAULT_EDGE_STYLE },
        { id: "e7", source: "n3", sourceHandle: "test", target: "n6", targetHandle: "test", style: DEFAULT_EDGE_STYLE },
      ];
      setNodes(templateNodes);
      setEdges(templateEdges);
      setValidationRes(null);
      addToast("Template pipeline Clustering dimuat.", "success");
      return;
    }

    if (!splitSpec) {
      addToast("Node split tidak ditemukan di registry.", "warning");
      return;
    }

    const findRichModel = (matcher: (s: GraphNodeSpec) => boolean) =>
      allSpecs.find((s) => matcher(s) && Object.keys(s.params ?? {}).length > 0) ||
      allSpecs.find(matcher);

    const modelSpec =
      preset === "regression"
        ? specMap.get("model:random_forest_regressor") ||
          specMap.get("sklearn:randomforestregressor") ||
          specMap.get("model:gradient_boosting_regressor") ||
          specMap.get("model:extra_trees_regressor") ||
          specMap.get("model:decision_tree_regressor") ||
          findRichModel(
            (s) =>
              s.category.toLowerCase().includes("regress") ||
              (s.task_types ?? []).includes("regression")
          ) ||
          specMap.get("model:linear_regression")
        : specMap.get("model:random_forest_classifier") ||
          specMap.get("sklearn:randomforestclassifier") ||
          specMap.get("model:gradient_boosting_classifier") ||
          specMap.get("model:extra_trees_classifier") ||
          specMap.get("model:decision_tree_classifier") ||
          findRichModel(
            (s) =>
              s.category === "Classification" ||
              s.category === "Ensemble" ||
              (s.task_types ?? []).some((t) => t.includes("classification"))
          );

    if (!modelSpec) {
      addToast(`Node model untuk preset ${preset} tidak ditemukan.`, "warning");
      return;
    }

    pushHistory();
    const taskValue = preset === "regression" ? "regression" : "classification";
    const templateNodes: DoraFlowNode[] = [
      { id: "n1", type: "dora", position: { x: 40, y: 120 }, data: { spec: loadSpec, parameters: { ...loadSpec.default_params } } },
      { id: "n2", type: "dora", position: { x: 290, y: 120 }, data: { spec: splitSpec, parameters: { ...splitSpec.default_params, target: targetCol, task: taskValue } } },
      { id: "n3", type: "dora", position: { x: 540, y: 100 }, data: { spec: prepSpec, parameters: { ...prepSpec.default_params, target: targetCol } } },
      { id: "n4", type: "dora", position: { x: 540, y: 265 }, data: { spec: modelSpec, parameters: { ...modelSpec.default_params } } },
      { id: "n5", type: "dora", position: { x: 800, y: 160 }, data: { spec: trainSpec, parameters: { ...trainSpec.default_params, target: targetCol, task: taskValue } } },
      { id: "n6", type: "dora", position: { x: 1050, y: 160 }, data: { spec: evalSpec, parameters: { ...evalSpec.default_params, target: targetCol, task: taskValue } } },
    ];
    const templateEdges: Edge[] = [
      { id: "e1", source: "n1", sourceHandle: "table", target: "n2", targetHandle: "table", style: DEFAULT_EDGE_STYLE },
      { id: "e2", source: "n2", sourceHandle: "train", target: "n3", targetHandle: "train", style: DEFAULT_EDGE_STYLE },
      { id: "e3", source: "n2", sourceHandle: "test", target: "n3", targetHandle: "test", style: DEFAULT_EDGE_STYLE },
      { id: "e4", source: "n3", sourceHandle: "train", target: "n5", targetHandle: "train", style: DEFAULT_EDGE_STYLE },
      { id: "e5", source: "n4", sourceHandle: "estimator", target: "n5", targetHandle: "estimator", style: DEFAULT_EDGE_STYLE },
      { id: "e6", source: "n5", sourceHandle: "model", target: "n6", targetHandle: "model", style: DEFAULT_EDGE_STYLE },
      { id: "e7", source: "n3", sourceHandle: "test", target: "n6", targetHandle: "test", style: DEFAULT_EDGE_STYLE },
    ];
    setNodes(templateNodes);
    setEdges(templateEdges);
    setValidationRes(null);
    addToast(
      `Template pipeline ${preset === "regression" ? "Regresi" : "Klasifikasi"} dimuat.`,
      "success"
    );
  };

  const createGraphWorkspace = async () => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await localDb.workspaces.put({
      id,
      name: `Pipeline ${graphWorkspaces.length + 1}`,
      kind: "graph",
      createdAt: now,
      updatedAt: now,
    });
    setActiveGraphId(id);
    addToast("Workspace pipeline baru dibuat.", "success");
  };

  const commitRenameGraph = async () => {
    const clean = renameDraft.trim();
    if (!clean || !activeGraphId) {
      setRenamingGraph(false);
      return;
    }
    await localDb.workspaces.update(activeGraphId, {
      name: clean,
      updatedAt: new Date().toISOString(),
    });
    setRenamingGraph(false);
    addToast(`Nama pipeline diubah menjadi “${clean}”.`, "success");
  };

  const deleteActiveGraph = async () => {
    if (!activeGraphId || graphWorkspaces.length <= 1) return;
    const remaining = graphWorkspaces.filter((w) => w.id !== activeGraphId);
    await localDb.graphs.delete(activeGraphId);
    await localDb.workspaces.delete(activeGraphId);
    setConfirmDeleteGraph(false);
    if (remaining[0]) {
      setActiveGraphId(remaining[0].id);
    }
    addToast("Workspace pipeline dihapus.", "info");
  };

  const handleValidate = async () => {
    setBusy(true);
    try {
      const res = await validateGraph(toPayload());
      setValidationRes({
        valid: res.valid,
        errors: res.errors ?? [],
        warnings: res.warnings ?? [],
      });
      const errMap = new Map(
        (res.node_errors ?? []).map((e) => [e.node_id, e.message])
      );
      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: { ...n.data, errorMsg: errMap.get(n.id) },
        }))
      );
      addToast(
        res.valid
          ? "Struktur pipeline valid."
          : "Ditemukan kesalahan koneksi pada pipeline.",
        res.valid ? "success" : "warning"
      );
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memvalidasi graph.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const inferTargetAndTask = () => {
    const targetNode = nodes.find((n) => n.data.parameters.target);
    const trainNode = nodes.find((n) => n.data.spec.id === "train");
    return {
      target: String(
        targetNode?.data.parameters.target ||
          analysis?.ml_intelligence?.task_detection?.primary_task?.target ||
          "target"
      ),
      task: String(trainNode?.data.parameters.task || "classification"),
      datasetName: analysis?.filename || "dataset.csv",
    };
  };

  const handleExportCode = async () => {
    setBusy(true);
    try {
      const meta = inferTargetAndTask();
      const res = await exportGraph(toPayload(), { format: "py", ...meta });
      const brandedCode = (res.code ?? "").replace(
        /DORA Dataset Research/g,
        "VELA Dataset Research"
      );
      setExportedCode(brandedCode);
      setTimeout(() => {
        codePanelRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 60);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal mengekspor kode.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOpenInEditor = async () => {
    setBusy(true);
    try {
      const meta = inferTargetAndTask();
      const res = await exportGraph(toPayload(), { format: "py", ...meta });
      const wsId = crypto.randomUUID();
      const now = new Date().toISOString();
      await localDb.workspaces.put({
        id: wsId,
        name: `${activeWorkspace?.name || "Pipeline"} — Editor`,
        kind: "notebook",
        createdAt: now,
        updatedAt: now,
      });
      await localDb.cells.put({
        id: crypto.randomUUID(),
        workspaceId: wsId,
        order: 0,
        type: "code",
        source: res.code ?? "",
        outputs: [],
      });
      navigate(`/editor?ws=${wsId}`);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal membuka di Editor.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!sourceFile) {
      addToast(
        "Unggah dataset CSV di Overview terlebih dahulu untuk menjalankan pipeline.",
        "warning"
      );
      return;
    }
    setBusy(true);
    try {
      const csvText = await sourceFile.text();
      const res = await runGraphPipeline(toPayload(), csvText);
      const record: PipelineRunRecord = {
        id: crypto.randomUUID(),
        ranAt: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        nodeCount: nodes.length,
        warnings: res.warnings ?? [],
        nodes: res.nodes ?? [],
      };
      setRunHistory((prev) => [record, ...prev].slice(0, 5));
      setActiveRunId(record.id);
      addToast("Pipeline berhasil dijalankan pada dataset aktif.", "success");
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal menjalankan pipeline.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const exportGraphJson = () => {
    const slug = (activeWorkspace?.name || "pipeline")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_");
    const blob = new Blob([JSON.stringify(toPayload(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.vela-graph.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportArtifact = async (
    fmt: "py" | "ipynb" | "csv" | "pkl" | "zip"
  ) => {
    if (!nodes.length) return;
    if (fmt === "pkl" && !sourceFile) {
      addToast(
        "Unggah dataset CSV di Overview terlebih dahulu untuk mengekspor model .pkl terlatih.",
        "warning"
      );
      return;
    }
    setExportingFormat(fmt);
    try {
      const csvText = sourceFile ? await sourceFile.text() : undefined;
      const primaryTask = analysis?.ml_intelligence?.task_detection?.primary_task;
      const runsPayload = runHistory.map((run) => {
        const metricNode = run.nodes.find((n) => n.metrics);
        return {
          id: run.id,
          status: "completed",
          created_at: run.ranAt,
          notes: `${run.nodeCount} node`,
          metrics: metricNode?.metrics ?? {},
        };
      });
      const { blob, filename } = await exportGraphArtifact({
        format: fmt,
        graph: toPayload(),
        target: primaryTask?.target || "target",
        task: primaryTask?.task || selectedPreset,
        datasetName: analysis?.filename || sourceFile?.name || "dataset.csv",
        csvText,
        runs: runsPayload,
        projectName: activeWorkspace?.name || "VELA ML Experiment",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      addToast(`Berhasil mengekspor artefak ${filename}.`, "success");
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : `Gagal mengekspor format .${fmt}.`,
        "error"
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const importGraphJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as GraphPayload;
      const loadedNodes: DoraFlowNode[] = [];
      (parsed.nodes ?? []).forEach((n) => {
        const spec = specMap.get(n.spec_id);
        if (!spec) return;
        loadedNodes.push({
          id: n.id,
          type: "dora",
          position: { x: n.position[0], y: n.position[1] },
          data: { spec, parameters: n.parameters },
        });
      });
      const loadedEdges: Edge[] = (parsed.connections ?? []).map((c, idx) => ({
        id: `e-imp-${idx}`,
        source: c[0],
        sourceHandle: c[1],
        target: c[2],
        targetHandle: c[3],
        style: DEFAULT_EDGE_STYLE,
      }));
      pushHistory();
      setNodes(loadedNodes);
      setEdges(loadedEdges);
      addToast("Graph berhasil dimuat.", "success");
    } catch {
      addToast("File graph JSON tidak valid.", "error");
    }
  };

  const updateNodeParam = (nodeId: string, key: string, value: unknown) => {
    setNodes((nds) =>
      nds.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              data: {
                ...n.data,
                parameters: {
                  ...n.data.parameters,
                  [key]: value,
                },
              },
            }
          : n
      )
    );
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const activeRun =
    runHistory.find((r) => r.id === activeRunId) ?? runHistory[0] ?? null;

  const groupedSpecs = useMemo(() => {
    const all = nodesQuery.data?.nodes ?? [];
    // Deduplikasi nama node identik (mis. AdaBoost vs Ada Boost) dengan memprioritaskan node yang memiliki parameter lebih lengkap
    const dedupMap = new Map<string, GraphNodeSpec>();
    all.forEach((n) => {
      const normKey = `${n.category.toLowerCase()}::${n.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      const existing = dedupMap.get(normKey);
      if (!existing) {
        dedupMap.set(normKey, n);
      } else {
        const curParams = Object.keys(n.params ?? {}).length;
        const prevParams = Object.keys(existing.params ?? {}).length;
        if (
          curParams > prevParams ||
          (curParams === prevParams && n.id.startsWith("sklearn:"))
        ) {
          dedupMap.set(normKey, n);
        }
      }
    });
    const deduped = Array.from(dedupMap.values());
    const q = paletteFilter.trim().toLowerCase();
    const filtered = q
      ? deduped.filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q)
        )
      : deduped;
    const groups: Record<string, GraphNodeSpec[]> = {};
    filtered.forEach((n) => {
      if (!groups[n.category]) groups[n.category] = [];
      groups[n.category].push(n);
    });
    return groups;
  }, [nodesQuery.data, paletteFilter]);

  const totalVisibleSpecs = useMemo(
    () =>
      Object.values(groupedSpecs).reduce((acc, list) => acc + list.length, 0),
    [groupedSpecs]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        overline="Studio Eksplorasi · Visual Pipeline"
        compass="empiris"
        title="Node Editor"
        lead="Rangkai alur preprocessing dan machine learning secara visual dengan Undo/Redo, multi-pipeline, preset otomatis, validasi koneksi, dan ekspor kode Python."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<CheckCircle2 size={13} />}
              loading={busy}
              onClick={handleValidate}
              disabled={!nodes.length}
            >
              Validasi
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Package size={13} />}
              onClick={() => setPluginsDialogOpen(true)}
            >
              Plugin ML
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Archive size={13} />}
              onClick={() => setExportDialogOpen(true)}
              disabled={!nodes.length}
            >
              Ekspor Artefak
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Code2 size={13} />}
              loading={busy}
              onClick={handleExportCode}
              disabled={!nodes.length}
            >
              Kode
            </Button>
            <Button
              variant="empiris"
              size="sm"
              icon={<Play size={13} />}
              loading={busy}
              onClick={handleRunPipeline}
              disabled={!nodes.length}
            >
              Jalankan
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Network size={13} />}
              loading={busy}
              onClick={handleOpenInEditor}
              disabled={!nodes.length}
            >
              Buka di Editor
            </Button>
          </>
        }
      />

      {/* Studio Toolbar: Multi-Workspace, Undo/Redo, Preset Template & Clear */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {renamingGraph ? (
            <div className="flex items-center gap-1.5">
              <div className="w-48">
                <Input
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void commitRenameGraph();
                    if (e.key === "Escape") setRenamingGraph(false);
                  }}
                  aria-label="Nama pipeline baru"
                />
              </div>
              <Button
                variant="empiris"
                size="sm"
                icon={<Check size={12} />}
                onClick={() => void commitRenameGraph()}
              >
                Simpan
              </Button>
            </div>
          ) : (
            <>
              <div className="w-48">
                <Select
                  aria-label="Pilih workspace pipeline"
                  value={activeGraphId}
                  onChange={(e) => setActiveGraphId(e.target.value)}
                  options={graphWorkspaces.map((w) => ({
                    value: w.id,
                    label: w.name,
                  }))}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon={<Plus size={12} />}
                title="Buat workspace pipeline baru"
                onClick={() => void createGraphWorkspace()}
              >
                Baru
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Pencil size={12} />}
                title="Ganti nama pipeline"
                aria-label="Ganti nama pipeline"
                onClick={() => {
                  setRenameDraft(activeWorkspace?.name ?? "");
                  setRenamingGraph(true);
                }}
              />
              {graphWorkspaces.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={12} />}
                  title="Hapus pipeline ini"
                  aria-label="Hapus pipeline ini"
                  onClick={() => setConfirmDeleteGraph(true)}
                />
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Undo / Redo */}
          <div
            className="inline-flex items-center border border-line bg-subtle p-0.5"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <Button
              variant="ghost"
              size="sm"
              icon={<Undo2 size={13} />}
              disabled={!past.length}
              onClick={handleUndo}
              title="Batalkan (Ctrl+Z)"
              aria-label="Batalkan perubahan"
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<Redo2 size={13} />}
              disabled={!future.length}
              onClick={handleRedo}
              title="Ulangi (Ctrl+Y)"
              aria-label="Ulangi perubahan"
            />
          </div>

          {/* Preset Pipeline */}
          <div className="flex items-center gap-1.5">
            <div className="w-36">
              <Select
                aria-label="Pilih preset template pipeline"
                value={selectedPreset}
                onChange={(e) =>
                  setSelectedPreset(
                    e.target.value as
                      | "classification"
                      | "regression"
                      | "clustering"
                  )
                }
                options={[
                  { value: "classification", label: "Klasifikasi" },
                  { value: "regression", label: "Regresi" },
                  { value: "clustering", label: "Clustering" },
                ]}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<LayoutTemplate size={13} />}
              onClick={() => loadTemplatePreset(selectedPreset)}
              disabled={!specMap.size}
            >
              Muat Preset
            </Button>
          </div>

          {nodes.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Eraser size={13} />}
              onClick={() => {
                pushHistory();
                setNodes([]);
                setEdges([]);
                setSelectedNodeId(null);
                setValidationRes(null);
                addToast(
                  "Kanvas dikosongkan. Tekan Ctrl+Z untuk membatalkan.",
                  "info"
                );
              }}
              title="Kosongkan kanvas"
            >
              Bersihkan
            </Button>
          )}
        </div>
      </Card>

      <Card padding="sm" className="md:hidden bg-subtle text-xs text-fg-2">
        Node Editor paling nyaman dipakai di layar laptop. Kamu tetap bisa melihat dan menjalankan alur yang sudah ada di sini.
      </Card>

      {nodesQuery.isError && (
        <ErrorState
          title="Gagal memuat daftar node dari server"
          reason="Server analisis sedang tidak merespons atau masih menyala."
          onRetry={() => nodesQuery.refetch()}
        />
      )}

      {validationRes && (
        <Card
          padding="md"
          tone={validationRes.valid ? "good" : "critical"}
          className="space-y-2 text-xs dora-panel-enter"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge
              kind={validationRes.valid ? "good" : "critical"}
              label={
                validationRes.valid ? "Pipeline valid" : "Ada kesalahan koneksi"
              }
            />
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<Download size={12} />}
                onClick={exportGraphJson}
              >
                Simpan JSON
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<Upload size={12} />}
                onClick={() => importRef.current?.click()}
              >
                Impor JSON
              </Button>
            </div>
          </div>
          {validationRes.errors.map((err, i) => (
            <p key={i} className="text-critical">
              • {err}
            </p>
          ))}
          {validationRes.warnings.map((w, i) => (
            <p key={i} className="text-warning">
              • {w}
            </p>
          ))}
        </Card>
      )}

      <input
        ref={importRef}
        type="file"
        accept=".json"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importGraphJson(f);
          e.target.value = "";
        }}
      />

      {/* Layout: Palet Kiri + Kanvas + Slide-over Properti */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-4 items-start">
        <Card padding="sm" className="space-y-3 max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Palet node ({totalVisibleSpecs})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={exportGraphJson}
                className="text-muted hover:text-fg p-1 cursor-pointer"
                title="Ekspor JSON"
                aria-label="Ekspor JSON"
              >
                <Download size={12} />
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="text-muted hover:text-fg p-1 cursor-pointer"
                title="Impor JSON"
                aria-label="Impor JSON"
              >
                <Upload size={12} />
              </button>
            </div>
          </div>

          <Input
            placeholder="Cari node…"
            value={paletteFilter}
            onChange={(e) => setPaletteFilter(e.target.value)}
            aria-label="Cari node"
          />

          <div className="space-y-3">
            {Object.entries(groupedSpecs).map(([cat, list]) => (
              <div key={cat} className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted px-1">
                  {cat}
                </p>
                <div className="space-y-1">
                  {list.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => addNodeToCanvas(spec)}
                      className="w-full text-left px-2.5 py-1.5 text-xs border border-line bg-surface hover:bg-subtle hover:border-line-strong transition-colors flex items-center justify-between gap-1 cursor-pointer"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <span className="truncate font-medium text-fg">
                        {spec.name}
                      </span>
                      <Plus size={12} className="text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Kanvas React Flow */}
        <div
          className="relative border border-line bg-bg h-[600px] w-full overflow-hidden"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <ReactFlow
            nodes={nodes}
            edges={styledEdges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
          >
            <Background
              variant={BackgroundVariant.Dots}
              color="var(--line)"
              gap={18}
              size={1}
            />
            <Controls position="bottom-left" />
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              nodeColor={() => "var(--empiris)"}
              maskColor="var(--subtle)"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "6px",
              }}
            />
          </ReactFlow>

          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div
                className="pointer-events-auto bg-surface border border-line p-5 text-center max-w-md space-y-3"
                style={{
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--popover-shadow)",
                }}
              >
                <Network size={22} className="text-empiris mx-auto" />
                <p className="text-sm font-semibold text-fg">
                  Kanvas pipeline kosong
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Klik node di palet kiri untuk menambahkan manual, atau mulai cepat dari salah satu preset alur ML di bawah:
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="empiris"
                    size="sm"
                    icon={<LayoutTemplate size={12} />}
                    onClick={() => loadTemplatePreset("classification")}
                    disabled={!specMap.size}
                  >
                    Preset Klasifikasi
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => loadTemplatePreset("regression")}
                    disabled={!specMap.size}
                  >
                    Preset Regresi
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => loadTemplatePreset("clustering")}
                    disabled={!specMap.size}
                  >
                    Preset Clustering
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Slide-over Properties Panel dengan Smart Form */}
          {selectedNode && (
            <aside
              className="absolute top-3 right-3 bottom-3 w-76 max-w-[calc(100%-1.5rem)] bg-surface border border-line flex flex-col overflow-hidden z-20 dora-panel-enter"
              style={{
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--popover-shadow)",
              }}
              aria-label="Panel properti node"
            >
              <div className="px-4 py-3 bg-subtle border-b border-line flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal
                    size={14}
                    className="text-empiris shrink-0"
                  />
                  <h2 className="text-xs font-semibold text-fg truncate">
                    {selectedNode.data.spec.name}
                  </h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={duplicateSelectedNode}
                    className="p-1 text-muted hover:text-empiris transition-colors cursor-pointer"
                    title="Duplikasi node (Ctrl+D)"
                    aria-label="Duplikasi node"
                  >
                    <CopyPlus size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      pushHistory();
                      setNodes((nds) =>
                        nds.filter((n) => n.id !== selectedNode.id)
                      );
                      setEdges((eds) =>
                        eds.filter(
                          (e) =>
                            e.source !== selectedNode.id &&
                            e.target !== selectedNode.id
                        )
                      );
                      setSelectedNodeId(null);
                    }}
                    className="p-1 text-muted hover:text-critical transition-colors cursor-pointer"
                    title="Hapus node ini"
                    aria-label="Hapus node"
                  >
                    <Trash2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="p-1 text-muted hover:text-fg transition-colors cursor-pointer"
                    aria-label="Tutup panel properti"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto flex-1">
                <p className="text-xs text-fg-2 leading-relaxed">
                  {selectedNode.data.spec.description}
                </p>

                {(() => {
                  const specParams = selectedNode.data.spec.params ?? {};
                  const paramKeys = Array.from(
                    new Set([
                      ...Object.keys(specParams),
                      ...Object.keys(selectedNode.data.parameters ?? {}),
                    ])
                  );
                  if (paramKeys.length === 0) {
                    return (
                      <p
                        className="text-xs text-muted bg-subtle p-3"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        Node ini tidak memiliki parameter kustom.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-3">
                      {paramKeys.map((key) => {
                        const def = specParams[key];
                        const val =
                          key in (selectedNode.data.parameters ?? {})
                            ? selectedNode.data.parameters[key]
                            : def?.default;
                        const isColumnParam =
                          (key === "target" ||
                            key === "column" ||
                            key.endsWith("_column")) &&
                          (analysis?.column_names?.length ?? 0) > 0;

                        // 1. Dataset column selector
                        if (isColumnParam && analysis?.column_names?.length) {
                          return (
                            <div key={key} className="space-y-1">
                              <Select
                                label={key}
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  updateNodeParam(
                                    selectedNode.id,
                                    key,
                                    e.target.value
                                  )
                                }
                                options={[
                                  { value: "", label: "Pilih kolom…" },
                                  ...analysis.column_names.map((c) => ({
                                    value: c,
                                    label: c,
                                  })),
                                ]}
                              />
                              {def?.description && (
                                <p className="text-[10.5px] text-muted">
                                  {def.description}
                                </p>
                              )}
                            </div>
                          );
                        }

                        // 2. Boolean Checkbox
                        if (def?.type === "bool" || typeof val === "boolean") {
                          return (
                            <div
                              key={key}
                              className="p-2.5 bg-subtle/60 border border-line space-y-1"
                              style={{ borderRadius: "var(--radius-sm)" }}
                            >
                              <Checkbox
                                label={key}
                                checked={Boolean(val)}
                                onChange={(e) =>
                                  updateNodeParam(
                                    selectedNode.id,
                                    key,
                                    e.target.checked
                                  )
                                }
                              />
                              {def?.description && (
                                <p className="text-[10.5px] text-muted pl-5">
                                  {def.description}
                                </p>
                              )}
                            </div>
                          );
                        }

                        // 3. Enum options Select
                        if (def?.options && def.options.length > 0) {
                          return (
                            <div key={key} className="space-y-1">
                              <Select
                                label={key}
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  updateNodeParam(
                                    selectedNode.id,
                                    key,
                                    e.target.value
                                  )
                                }
                                options={def.options.map((opt) => ({
                                  value: String(opt),
                                  label: String(opt),
                                }))}
                              />
                              {def.description && (
                                <p className="text-[10.5px] text-muted">
                                  {def.description}
                                </p>
                              )}
                            </div>
                          );
                        }

                        // 4. Number / Text input
                        return (
                          <div key={key} className="space-y-1">
                            <Input
                              label={key}
                              type={
                                def?.type === "int" || def?.type === "float"
                                  ? "number"
                                  : "text"
                              }
                              step={def?.type === "float" ? "0.05" : undefined}
                              value={
                                val === null || val === undefined
                                  ? ""
                                  : String(val)
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                let parsed: unknown = raw;
                                if (def?.type === "int")
                                  parsed =
                                    raw === ""
                                      ? null
                                      : Number.parseInt(raw, 10);
                                else if (def?.type === "float")
                                  parsed =
                                    raw === "" ? null : Number.parseFloat(raw);
                                updateNodeParam(selectedNode.id, key, parsed);
                              }}
                            />
                            {def?.description && (
                              <p className="text-[10.5px] text-muted">
                                {def.description}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Hasil Eksekusi & Perbandingan Riwayat Run */}
      {activeRun && (
        <Card padding="md" tone="good" className="space-y-3 dora-panel-enter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <History size={14} className="text-good" />
              <h2 className="text-sm font-semibold text-fg">
                Hasil eksekusi pipeline ({activeRun.ranAt})
              </h2>
              {runHistory.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  {runHistory.map((r, idx) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRunId(r.id)}
                      className={[
                        "px-2 py-0.5 text-[11px] font-mono border cursor-pointer transition-colors",
                        r.id === activeRun.id
                          ? "bg-empiris text-white border-empiris font-semibold"
                          : "bg-surface text-fg-2 border-line hover:text-fg",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      Run #{runHistory.length - idx} ({r.ranAt})
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRunHistory([]);
                setActiveRunId(null);
              }}
            >
              Tutup
            </Button>
          </div>
          {activeRun.warnings.map((w, i) => (
            <p key={i} className="text-xs text-warning">
              • {w}
            </p>
          ))}
          <div
            className="divide-y divide-line border border-line text-xs bg-surface"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {activeRun.nodes.map((n) => (
              <div
                key={n.node_id}
                className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-semibold text-fg">{n.name}</span>{" "}
                  <span className="text-muted">({n.category})</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  {n.shape && (
                    <span className="text-muted">
                      {n.shape[0]} × {n.shape[1]}
                    </span>
                  )}
                  {n.metrics && (
                    <span className="text-fg font-semibold">
                      {Object.entries(n.metrics)
                        .map(
                          ([k, v]) =>
                            `${k}: ${typeof v === "number" ? v.toFixed(3) : String(v)}`
                        )
                        .join(" · ")}
                    </span>
                  )}
                  <StatusBadge kind="good" label={n.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {exportedCode !== null && (
        <div ref={codePanelRef}>
          <Card padding="md" className="space-y-3 dora-panel-enter">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-fg">
              Kode Python hasil ekspor
            </h2>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy size={12} />}
                onClick={() => {
                  void navigator.clipboard.writeText(exportedCode);
                  addToast("Kode Python disalin ke clipboard.", "success");
                }}
              >
                Salin kode
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setExportedCode(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
          <pre
            className="p-4 bg-subtle border border-line text-xs font-mono overflow-x-auto max-h-80"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {exportedCode}
          </pre>
          </Card>
        </div>
      )}

      <p className="text-xs text-muted">
        Tersimpan otomatis di browser ini. Pintasan:{" "}
        <kbd className="px-1 py-0.5 bg-subtle border border-line font-mono text-[10px]">
          Ctrl+Z
        </kbd>{" "}
        Undo,{" "}
        <kbd className="px-1 py-0.5 bg-subtle border border-line font-mono text-[10px]">
          Ctrl+Y
        </kbd>{" "}
        Redo,{" "}
        <kbd className="px-1 py-0.5 bg-subtle border border-line font-mono text-[10px]">
          Ctrl+D
        </kbd>{" "}
        Duplikasi node.
      </p>

      <Dialog
        open={pluginsDialogOpen}
        onClose={() => setPluginsDialogOpen(false)}
        title="Ekstensi & Plugin ML Opsional (Paritas Desktop)"
        description="Status paket XGBoost, LightGBM, dan imbalanced-learn di lingkungan backend Python."
        size="md"
      >
        <div className="space-y-3 text-xs">
          {pluginsQuery.isLoading ? (
            <p className="text-muted">Memeriksa plugin di server...</p>
          ) : pluginsQuery.isError ? (
            <p className="text-warning">
              Gagal mengambil daftar plugin dari backend FastAPI.
            </p>
          ) : (
            (pluginsQuery.data?.plugins ?? []).map((plugin) => (
              <div
                key={plugin.name}
                className="p-3 border border-line bg-subtle/50 space-y-2"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-fg">
                      {plugin.name}{" "}
                      <span className="font-mono text-muted font-normal">
                        ({plugin.package} &gt;= {plugin.min_version})
                      </span>
                    </p>
                    <p className="text-muted">{plugin.description}</p>
                  </div>
                  <StatusBadge
                    kind={plugin.installed ? "good" : "warning"}
                    label={
                      plugin.installed
                        ? `Terpasang v${plugin.version || "ok"}`
                        : "Belum terpasang"
                    }
                  />
                </div>
                {plugin.estimators.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {plugin.estimators.map((est) => (
                      <StatusBadge
                        key={est.id}
                        kind="info"
                        label={`${est.name} (${est.category})`}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Dialog>

      <Dialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        title="Ekspor Artefak Pipeline Reproducible (5 Format Desktop)"
        description="Ekspor pipeline ke Python script, Jupyter Notebook, ringkasan eksperimen CSV, model Pickle terlatih, atau bundel proyek ZIP lengkap."
        size="md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(
            [
              {
                fmt: "py" as const,
                title: "Script Python (.py)",
                desc: "Kode scikit-learn mandiri siap jalankan.",
              },
              {
                fmt: "ipynb" as const,
                title: "Jupyter Notebook (.ipynb)",
                desc: "Notebook terstruktur lengkap dengan sel markdown.",
              },
              {
                fmt: "csv" as const,
                title: "Ringkasan Run (.csv)",
                desc: "Tabel hasil metrik eksperimen pipeline.",
              },
              {
                fmt: "pkl" as const,
                title: "Model Terlatih (.pkl)",
                desc: "Latih pipeline pada dataset aktif & simpan Pickle.",
              },
              {
                fmt: "zip" as const,
                title: "Bundel Proyek Lengkap (.zip)",
                desc: "Berisi pipeline.py, notebook.ipynb, graph.json, project.json, runs.csv & model.pkl.",
              },
            ] as const
          ).map((item) => (
            <div
              key={item.fmt}
              className="p-3 border border-line bg-subtle/40 flex flex-col justify-between gap-2.5"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div>
                <p className="font-semibold text-fg">{item.title}</p>
                <p className="text-muted mt-0.5">{item.desc}</p>
              </div>
              <Button
                variant={item.fmt === "zip" ? "empiris" : "secondary"}
                size="sm"
                loading={exportingFormat === item.fmt}
                disabled={exportingFormat !== null}
                icon={<Download size={12} />}
                onClick={() => void handleExportArtifact(item.fmt)}
              >
                Unduh .{item.fmt}
              </Button>
            </div>
          ))}
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmDeleteGraph}
        onClose={() => setConfirmDeleteGraph(false)}
        onConfirm={() => void deleteActiveGraph()}
        dangerous
        title={`Hapus pipeline “${activeWorkspace?.name ?? ""}”?`}
        description="Susunan node dan koneksi pada workspace pipeline ini akan dihapus permanen."
        confirmLabel="Ya, hapus pipeline"
      />
    </div>
  );
}
