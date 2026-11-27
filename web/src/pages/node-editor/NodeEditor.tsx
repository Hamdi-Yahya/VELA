import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ReactFlow,
  Background,
  Controls,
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
  Network,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input, Select } from "../../components/ui/Input";
import StatusBadge from "../../components/ui/StatusBadge";
import ErrorState from "../../components/ui/ErrorState";
import { exportGraph, fetchGraphNodes, runGraphPipeline, validateGraph } from "../../lib/api/graph";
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

/** Komponen node kustom monokrom untuk React Flow */
function DoraNode({ data, selected }: NodeProps<DoraFlowNode>) {
  const { spec, errorMsg } = data;
  return (
    <div
      className={[
        "bg-surface border px-3 py-2.5 min-w-[180px] max-w-[230px]",
        errorMsg
          ? "border-critical"
          : selected
            ? "border-line-strong"
            : "border-line",
      ].join(" ")}
      style={{ borderRadius: "var(--radius-md)" }}
    >
      {spec.inputs.map((inp, idx) => (
        <Handle
          key={`in-${inp.name}`}
          type="target"
          position={Position.Left}
          id={inp.name}
          style={{
            top: `${((idx + 1) / (spec.inputs.length + 1)) * 100}%`,
            width: 9,
            height: 9,
            background: "var(--surface)",
            border: "1.5px solid var(--fg)",
          }}
          title={`Input: ${inp.name} (${inp.type})`}
        />
      ))}

      <p className="text-[10px] uppercase tracking-wider text-muted">{spec.category}</p>
      <p className="text-xs font-semibold text-fg truncate mt-0.5">{spec.name}</p>
      {errorMsg && <p className="text-[11px] text-critical mt-1 leading-tight">{errorMsg}</p>}

      {spec.outputs.map((out, idx) => (
        <Handle
          key={`out-${out.name}`}
          type="source"
          position={Position.Right}
          id={out.name}
          style={{
            top: `${((idx + 1) / (spec.outputs.length + 1)) * 100}%`,
            width: 9,
            height: 9,
            background: "var(--fg)",
            border: "1.5px solid var(--fg)",
          }}
          title={`Output: ${out.name} (${out.type})`}
        />
      ))}
    </div>
  );
}

const NODE_TYPES = { dora: DoraNode };
const LOCAL_GRAPH_ID = "default-graph";

/** Halaman Node Editor visual — ambil registry dari backend, validasi DAG/leakage, dan ekspor ke notebook */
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
    nodesQuery.data?.nodes.forEach((n) => map.set(n.id, n));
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
          style: { stroke: "var(--muted)", strokeWidth: 1.5 },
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
      setEdges((eds) =>
        addEdge({ ...conn, style: { stroke: "var(--muted)", strokeWidth: 1.5 } }, eds)
      );
    },
    [setEdges]
  );

  const addNodeToCanvas = (spec: GraphNodeSpec, pos?: { x: number; y: number }) => {
    const id = `n${Date.now().toString(36).slice(-4)}${nodes.length + 1}`;
    const newNode: DoraFlowNode = {
      id,
      type: "dora",
      position: pos ?? { x: 80 + (nodes.length % 4) * 230, y: 70 + Math.floor(nodes.length / 4) * 130 },
      data: { spec, parameters: { ...spec.default_params } },
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const loadStarterTemplate = () => {
    const loadSpec = specMap.get("load_dataset");
    const splitSpec = specMap.get("split");
    const prepSpec = specMap.get("preprocess");
    const modelSpec = specMap.get("model:random_forest_classifier") || Array.from(specMap.values()).find((s) => s.category === "Classification" || s.category === "Ensemble");
    const trainSpec = specMap.get("train");
    const evalSpec = specMap.get("evaluate");

    if (!loadSpec || !splitSpec || !prepSpec || !modelSpec || !trainSpec || !evalSpec) {
      addToast("Beberapa node template belum tersedia di registry.", "warning");
      return;
    }

    const targetCol = analysis?.ml_intelligence.task_detection.primary_task?.target || "target";
    const templateNodes: DoraFlowNode[] = [
      { id: "n1", type: "dora", position: { x: 40, y: 120 }, data: { spec: loadSpec, parameters: { ...loadSpec.default_params } } },
      { id: "n2", type: "dora", position: { x: 280, y: 120 }, data: { spec: splitSpec, parameters: { ...splitSpec.default_params, target: targetCol } } },
      { id: "n3", type: "dora", position: { x: 520, y: 120 }, data: { spec: prepSpec, parameters: { ...prepSpec.default_params, target: targetCol } } },
      { id: "n4", type: "dora", position: { x: 520, y: 270 }, data: { spec: modelSpec, parameters: { ...modelSpec.default_params } } },
      { id: "n5", type: "dora", position: { x: 770, y: 160 }, data: { spec: trainSpec, parameters: { ...trainSpec.default_params, target: targetCol } } },
      { id: "n6", type: "dora", position: { x: 1010, y: 160 }, data: { spec: evalSpec, parameters: { ...evalSpec.default_params, target: targetCol } } },
    ];
    const templateEdges: Edge[] = [
      { id: "e1", source: "n1", sourceHandle: "table", target: "n2", targetHandle: "table", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e2", source: "n2", sourceHandle: "train", target: "n3", targetHandle: "train", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e3", source: "n2", sourceHandle: "test", target: "n3", targetHandle: "test", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e4", source: "n3", sourceHandle: "train", target: "n5", targetHandle: "train", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e5", source: "n4", sourceHandle: "estimator", target: "n5", targetHandle: "estimator", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e6", source: "n5", sourceHandle: "model", target: "n6", targetHandle: "model", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
      { id: "e7", source: "n3", sourceHandle: "test", target: "n6", targetHandle: "test", style: { stroke: "var(--muted)", strokeWidth: 1.5 } },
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
      setValidationRes({ valid: res.valid, errors: res.errors, warnings: res.warnings });
      const errMap = new Map(res.node_errors.map((e) => [e.node_id, e.message]));
      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: { ...n.data, errorMsg: errMap.get(n.id) },
        }))
      );
      addToast(
        res.valid ? "Struktur pipeline valid." : "Ditemukan kesalahan koneksi pada pipeline.",
        res.valid ? "success" : "warning"
      );
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Gagal memvalidasi graph.", "error");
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
          analysis?.ml_intelligence.task_detection.primary_task?.target ||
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
      addToast(err instanceof Error ? err.message : "Gagal mengekspor kode.", "error");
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
      addToast(err instanceof Error ? err.message : "Gagal membuka di Editor.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!sourceFile) {
      addToast("Unggah dataset CSV di Overview terlebih dahulu untuk menjalankan pipeline.", "warning");
      return;
    }
    setBusy(true);
    try {
      const csvText = await sourceFile.text();
      const res = await runGraphPipeline(toPayload(), csvText);
      setRunResult({ warnings: res.warnings, nodes: res.nodes });
      addToast("Pipeline berhasil dijalankan pada dataset aktif.", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Gagal menjalankan pipeline.", "error");
    } finally {
      setBusy(false);
    }
  };

  const exportGraphJson = () => {
    const blob = new Blob([JSON.stringify(toPayload(), null, 2)], { type: "application/json" });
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
        style: { stroke: "var(--muted)", strokeWidth: 1.5 },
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
            n.name.toLowerCase().includes(q) || n.category.toLowerCase().includes(q)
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
    <div className="space-y-6">
      <PageHeader
        overline="Alat · Visual Pipeline"
        title="Node Editor"
        lead="Rancang alur preprocessing dan pemodelan secara visual, periksa potensi data leakage, lalu ekspor ke Python atau Editor Analisis."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<Sparkles size={13} />} onClick={loadStarterTemplate} disabled={!specMap.size}>
              Template Pipeline
            </Button>
            <Button variant="secondary" size="sm" icon={<CheckCircle2 size={13} />} loading={busy} onClick={handleValidate}>
              Validasi
            </Button>
            <Button variant="secondary" size="sm" icon={<Code2 size={13} />} loading={busy} onClick={handleExportCode}>
              Lihat Kode
            </Button>
            <Button variant="secondary" size="sm" icon={<Play size={13} />} loading={busy} onClick={handleRunPipeline} disabled={!nodes.length}>
              Jalankan
            </Button>
            <Button variant="primary" size="sm" icon={<Network size={13} />} loading={busy} onClick={handleOpenInEditor}>
              Buka di Editor
            </Button>
          </>
        }
      />

      {nodesQuery.isError && (
        <ErrorState
          title="Gagal memuat daftar node dari server"
          reason="Pastikan backend FastAPI berjalan di port 8000."
          onRetry={() => nodesQuery.refetch()}
        />
      )}

      {validationRes && (
        <Card padding="md" tone={validationRes.valid ? "good" : "critical"} className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge
              kind={validationRes.valid ? "good" : "critical"}
              label={validationRes.valid ? "Graph valid" : "Ada kesalahan graph"}
            />
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" icon={<Download size={12} />} onClick={exportGraphJson}>
                Simpan JSON
              </Button>
              <Button variant="ghost" size="sm" icon={<Upload size={12} />} onClick={() => importRef.current?.click()}>
                Impor JSON
              </Button>
            </div>
          </div>
          {validationRes.errors.map((err, i) => (
            <p key={i} className="text-critical">• {err}</p>
          ))}
          {validationRes.warnings.map((w, i) => (
            <p key={i} className="text-warning">• {w}</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr_260px] gap-4 items-start">
        {/* Palet Node */}
        <Card padding="sm" className="space-y-3 max-h-[540px] overflow-y-auto">
          <Input
            placeholder="Cari node…"
            value={paletteFilter}
            onChange={(e) => setPaletteFilter(e.target.value)}
            aria-label="Cari node"
          />
          <div className="space-y-3">
            {Object.entries(groupedSpecs).map(([cat, list]) => (
              <div key={cat} className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted px-1">
                  {cat}
                </p>
                <div className="space-y-1">
                  {list.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => addNodeToCanvas(spec)}
                      className="w-full text-left px-2 py-1.5 text-xs border border-line bg-surface hover:bg-subtle hover:border-fg-2 flex items-center justify-between gap-1 cursor-pointer"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <span className="truncate">{spec.name}</span>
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
          className="border border-line bg-bg h-[540px] w-full overflow-hidden"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, node) => setSelectedNodeId(node.id)}
            fitView
          >
            <Background color="var(--line)" gap={18} size={1} />
            <Controls />
          </ReactFlow>
        </div>

        {/* Inspector Node Terpilih */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-fg">Parameter Node</h2>
            {selectedNode && (
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={13} />}
                aria-label="Hapus node"
                onClick={() => {
                  setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
                  setEdges((eds) =>
                    eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id)
                  );
                  setSelectedNodeId(null);
                }}
              />
            )}
          </div>

          {!selectedNode ? (
            <p className="text-xs text-muted leading-relaxed">
              Klik salah satu node di kanvas untuk mengubah parameternya, atau klik node di palet kiri untuk menambahkan ke kanvas.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-fg">{selectedNode.data.spec.name}</p>
                <p className="text-[11px] text-muted">{selectedNode.data.spec.description}</p>
              </div>

              {Object.keys(selectedNode.data.parameters).length === 0 ? (
                <p className="text-xs text-muted">Node ini tidak memiliki parameter yang perlu diatur.</p>
              ) : (
                Object.entries(selectedNode.data.parameters).map(([key, val]) => {
                  const def = selectedNode.data.spec.params?.[key];
                  if (key === "target" && analysis?.column_names.length) {
                    return (
                      <Select
                        key={key}
                        label="target"
                        value={String(val ?? "")}
                        onChange={(e) =>
                          setNodes((nds) =>
                            nds.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, data: { ...n.data, parameters: { ...n.data.parameters, [key]: e.target.value } } }
                                : n
                            )
                          )
                        }
                        options={[
                          { value: "", label: "Pilih kolom…" },
                          ...analysis.column_names.map((c) => ({ value: c, label: c })),
                        ]}
                      />
                    );
                  }

                  return (
                    <Input
                      key={key}
                      label={key}
                      type={def?.type === "int" || def?.type === "float" ? "number" : "text"}
                      step={def?.type === "float" ? "0.05" : undefined}
                      value={val === null || val === undefined ? "" : String(val)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        let parsed: unknown = raw;
                        if (def?.type === "int") parsed = raw === "" ? null : Number.parseInt(raw, 10);
                        else if (def?.type === "float") parsed = raw === "" ? null : Number.parseFloat(raw);
                        else if (def?.type === "bool") parsed = raw === "true";
                        setNodes((nds) =>
                          nds.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, data: { ...n.data, parameters: { ...n.data.parameters, [key]: parsed } } }
                              : n
                          )
                        );
                      }}
                    />
                  );
                })
              )}
            </div>
          )}
        </Card>
      </div>

      {runResult && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">Hasil Eksekusi Pipeline</h2>
            <Button variant="ghost" size="sm" onClick={() => setRunResult(null)}>
              Tutup
            </Button>
          </div>
          {runResult.warnings.map((w, i) => (
            <p key={i} className="text-xs text-warning">• {w}</p>
          ))}
          <div className="divide-y divide-line border border-line text-xs" style={{ borderRadius: "var(--radius-sm)" }}>
            {runResult.nodes.map((n) => (
              <div key={n.node_id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-fg">{n.name}</span>{" "}
                  <span className="text-muted">({n.category})</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  {n.shape && <span className="text-muted">{n.shape[0]} × {n.shape[1]}</span>}
                  {n.metrics && (
                    <span className="text-fg font-medium">
                      {Object.entries(n.metrics)
                        .map(([k, v]) => `${k}: ${typeof v === "number" ? v.toFixed(3) : String(v)}`)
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
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">Kode Python Hasil Ekspor</h2>
            <Button variant="ghost" size="sm" onClick={() => setExportedCode(null)}>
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
    </div>
  );
}
