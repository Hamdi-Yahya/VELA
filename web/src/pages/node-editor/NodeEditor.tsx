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
  CheckCircle2,
  Code2,
  Download,
  LayoutTemplate,
  Network,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import {
  exportGraph,
  fetchGraphNodes,
  runGraphPipeline,
  validateGraph,
} from "../../lib/api/graph";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { localDb } from "../../lib/local/db";
import type { GraphNodeSpec, GraphPayload } from "../../lib/types.extra";

type FlowNodeData = {
  spec: GraphNodeSpec;
  parameters: Record<string, unknown>;
  errorMsg?: string;
};

type DoraFlowNode = Node<FlowNodeData, "dora">;

/** Node monokrom patuh design.md §8.11: kotak putih/hitam border 1px, port bulat kecil, error border merah tipis + pesan */
function DoraNode({ data, selected }: NodeProps<DoraFlowNode>) {
  const { spec, errorMsg } = data;

  return (
    <div
      className={[
        "bg-surface border min-w-[192px] max-w-[236px] overflow-hidden",
        errorMsg
          ? "border-critical"
          : selected
            ? "border-line-strong"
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
            border: `1.5px solid ${errorMsg ? "var(--critical)" : "var(--line-strong)"}`,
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
            background: errorMsg ? "var(--critical)" : "var(--fg)",
            border: "1.5px solid var(--surface)",
          }}
          title={`Output: ${out.name} (${out.type})`}
        />
      ))}
    </div>
  );
}

const NODE_TYPES = { dora: DoraNode };
const LOCAL_GRAPH_ID = "default-graph";

const DEFAULT_EDGE_STYLE = {
  stroke: "var(--muted)",
  strokeWidth: 1.5,
};

/** Halaman Node Editor visual — patuh pada design.md §8.11, §6.2 & §12.1 */
export default function NodeEditor() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const addToast = useUiStore((s) => s.addToast);
  const importRef = useRef<HTMLInputElement>(null);

  const nodesQuery = useQuery({
    queryKey: ["graph-nodes"],
    queryFn: fetchGraphNodes,
    staleTime: 5 * 60 * 1000,
  });

  const specMap = useMemo(() => {
    const map = new Map<string, GraphNodeSpec>();
    (nodesQuery.data?.nodes ?? []).forEach((n) => map.set(n.id, n));
    return map;
  }, [nodesQuery.data]);

  const [nodes, setNodes, onNodesChange] = useNodesState<DoraFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [paletteFilter, setPaletteFilter] = useState("");
  const [validationRes, setValidationRes] = useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [exportedCode, setExportedCode] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{
    warnings: string[];
    nodes: Array<{
      node_id: string;
      name: string;
      category: string;
      status: string;
      metrics?: Record<string, unknown>;
      shape?: [number, number];
    }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Muat graph terakhir dari IndexedDB setelah specMap siap
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!specMap.size || initializedRef.current) return;
    initializedRef.current = true;
    void (async () => {
      const saved = await localDb.graphs.get(LOCAL_GRAPH_ID);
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
      }
    })();
  }, [specMap, setNodes, setEdges]);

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

  // Autosave ke IndexedDB
  useEffect(() => {
    if (!initializedRef.current) return;
    const t = setTimeout(() => {
      void localDb.graphs.put({
        workspaceId: LOCAL_GRAPH_ID,
        payload: toPayload(),
        updatedAt: new Date().toISOString(),
      });
    }, 500);
    return () => clearTimeout(t);
  }, [nodes, edges, toPayload]);

  const onConnect = useCallback(
    (conn: Connection) => {
      setEdges((eds) => addEdge({ ...conn, style: DEFAULT_EDGE_STYLE }, eds));
    },
    [setEdges]
  );

  // Edge berwarna abu default, menjadi hitam (var(--fg)) saat dipilih
  const styledEdges = useMemo(
    () =>
      edges.map((e) => ({
        ...e,
        style: e.selected
          ? { stroke: "var(--fg)", strokeWidth: 2 }
          : DEFAULT_EDGE_STYLE,
      })),
    [edges]
  );

  const addNodeToCanvas = (spec: GraphNodeSpec, pos?: { x: number; y: number }) => {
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

  const loadStarterTemplate = () => {
    const loadSpec = specMap.get("load_dataset");
    const splitSpec = specMap.get("split");
    const prepSpec = specMap.get("preprocess");
    const modelSpec =
      specMap.get("model:random_forest_classifier") ||
      Array.from(specMap.values()).find(
        (s) => s.category === "Classification" || s.category === "Ensemble"
      );
    const trainSpec = specMap.get("train");
    const evalSpec = specMap.get("evaluate");

    if (!loadSpec || !splitSpec || !prepSpec || !modelSpec || !trainSpec || !evalSpec) {
      addToast("Beberapa node template belum tersedia di registry.", "warning");
      return;
    }

    const targetCol =
      analysis?.ml_intelligence?.task_detection?.primary_task?.target || "target";
    const templateNodes: DoraFlowNode[] = [
      { id: "n1", type: "dora", position: { x: 40, y: 120 }, data: { spec: loadSpec, parameters: { ...loadSpec.default_params } } },
      { id: "n2", type: "dora", position: { x: 290, y: 120 }, data: { spec: splitSpec, parameters: { ...splitSpec.default_params, target: targetCol } } },
      { id: "n3", type: "dora", position: { x: 540, y: 100 }, data: { spec: prepSpec, parameters: { ...prepSpec.default_params, target: targetCol } } },
      { id: "n4", type: "dora", position: { x: 540, y: 265 }, data: { spec: modelSpec, parameters: { ...modelSpec.default_params } } },
      { id: "n5", type: "dora", position: { x: 800, y: 160 }, data: { spec: trainSpec, parameters: { ...trainSpec.default_params, target: targetCol } } },
      { id: "n6", type: "dora", position: { x: 1050, y: 160 }, data: { spec: evalSpec, parameters: { ...evalSpec.default_params, target: targetCol } } },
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
    addToast("Template pipeline klasifikasi dimuat.", "success");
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
      setExportedCode(res.code ?? "");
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
        name: "Pipeline dari Node Editor",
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
      setRunResult({ warnings: res.warnings ?? [], nodes: res.nodes ?? [] });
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
    const blob = new Blob([JSON.stringify(toPayload(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "pipeline.dora-graph.json";
    a.click();
    URL.revokeObjectURL(url);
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
      setNodes(loadedNodes);
      setEdges(loadedEdges);
      addToast("Graph berhasil dimuat.", "success");
    } catch {
      addToast("File graph JSON tidak valid.", "error");
    }
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  const groupedSpecs = useMemo(() => {
    const all = nodesQuery.data?.nodes ?? [];
    const q = paletteFilter.trim().toLowerCase();
    const filtered = q
      ? all.filter(
          (n) =>
            n.name.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q)
        )
      : all;
    const groups: Record<string, GraphNodeSpec[]> = {};
    filtered.forEach((n) => {
      if (!groups[n.category]) groups[n.category] = [];
      groups[n.category].push(n);
    });
    return groups;
  }, [nodesQuery.data, paletteFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        overline="Alat"
        title="Node Editor"
        lead="Rangkai alur preprocessing dan machine learning secara visual, validasi koneksi, lalu ekspor ke kode Python."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<LayoutTemplate size={13} />}
              onClick={loadStarterTemplate}
              disabled={!specMap.size}
            >
              Template
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<CheckCircle2 size={13} />}
              loading={busy}
              onClick={handleValidate}
            >
              Validasi
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<Code2 size={13} />}
              loading={busy}
              onClick={handleExportCode}
            >
              Kode
            </Button>
            <Button
              variant="secondary"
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
            >
              Buka di Editor
            </Button>
          </>
        }
      />

      {/* Pesan ramah layar kecil (design.md §6.2) */}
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
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
        <Card padding="sm" className="space-y-3 max-h-[580px] overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Palet node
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
          className="relative border border-line bg-bg h-[580px] w-full overflow-hidden"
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
              nodeColor={() => "var(--fg)"}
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
                className="pointer-events-auto bg-surface border border-line p-5 text-center max-w-sm space-y-3"
                style={{
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--popover-shadow)",
                }}
              >
                <Network size={22} className="text-fg mx-auto" />
                <p className="text-sm font-semibold text-fg">
                  Kanvas pipeline kosong
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Klik node di palet kiri untuk menambahkan, atau muat template klasifikasi siap pakai.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<LayoutTemplate size={13} />}
                  onClick={loadStarterTemplate}
                  disabled={!specMap.size}
                >
                  Muat template pipeline
                </Button>
              </div>
            </div>
          )}

          {/* Slide-over Properties Panel */}
          {selectedNode && (
            <aside
              className="absolute top-3 right-3 bottom-3 w-72 max-w-[calc(100%-1.5rem)] bg-surface border border-line flex flex-col overflow-hidden z-20 dora-panel-enter"
              style={{
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--popover-shadow)",
              }}
              aria-label="Panel properti node"
            >
              <div className="px-4 py-3 bg-subtle border-b border-line flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal size={14} className="text-fg shrink-0" />
                  <h2 className="text-xs font-semibold text-fg truncate">
                    {selectedNode.data.spec.name}
                  </h2>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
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

                {Object.keys(selectedNode.data.parameters).length === 0 ? (
                  <p
                    className="text-xs text-muted bg-subtle p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    Node ini tidak memiliki parameter kustom.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(selectedNode.data.parameters).map(
                      ([key, val]) => {
                        const def = selectedNode.data.spec.params?.[key];
                        if (key === "target" && analysis?.column_names?.length) {
                          return (
                            <Select
                              key={key}
                              label="target"
                              value={String(val ?? "")}
                              onChange={(e) =>
                                setNodes((nds) =>
                                  nds.map((n) =>
                                    n.id === selectedNode.id
                                      ? {
                                          ...n,
                                          data: {
                                            ...n.data,
                                            parameters: {
                                              ...n.data.parameters,
                                              [key]: e.target.value,
                                            },
                                          },
                                        }
                                      : n
                                  )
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
                          );
                        }

                        return (
                          <Input
                            key={key}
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
                                  raw === "" ? null : Number.parseInt(raw, 10);
                              else if (def?.type === "float")
                                parsed =
                                  raw === "" ? null : Number.parseFloat(raw);
                              else if (def?.type === "bool")
                                parsed = raw === "true";
                              setNodes((nds) =>
                                nds.map((n) =>
                                  n.id === selectedNode.id
                                    ? {
                                        ...n,
                                        data: {
                                          ...n.data,
                                          parameters: {
                                            ...n.data.parameters,
                                            [key]: parsed,
                                          },
                                        },
                                      }
                                    : n
                                )
                              );
                            }}
                          />
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {runResult && (
        <Card padding="md" tone="good" className="space-y-3 dora-panel-enter">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">
              Hasil eksekusi pipeline
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRunResult(null)}
            >
              Tutup
            </Button>
          </div>
          {runResult.warnings.map((w, i) => (
            <p key={i} className="text-xs text-warning">
              • {w}
            </p>
          ))}
          <div
            className="divide-y divide-line border border-line text-xs bg-surface"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {runResult.nodes.map((n) => (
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
        <Card padding="md" className="space-y-3 dora-panel-enter">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">
              Kode Python hasil ekspor
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExportedCode(null)}
            >
              Tutup
            </Button>
          </div>
          <pre
            className="p-4 bg-subtle border border-line text-xs font-mono overflow-x-auto max-h-80"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {exportedCode}
          </pre>
        </Card>
      )}

      <p className="text-xs text-muted">
        Tersimpan di browser ini. Menghapus data browser akan menghapus susunan pipeline. Ekspor JSON secara berkala untuk cadangan.
      </p>
    </div>
  );
}
