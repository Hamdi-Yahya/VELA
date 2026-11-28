import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Cpu,
  Play,
  ShieldAlert,
  Sparkles,
  Zap,
  Eye,
  LayoutGrid,
  Table2,
  Trophy,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import ScoreBar from "../../components/ui/ScoreBar";
import StatusBadge from "../../components/ui/StatusBadge";
import Disclosure from "../../components/ui/Disclosure";
import { Dialog } from "../../components/ui/Dialog";
import { Checkbox, Select } from "../../components/ui/Input";
import JobProgress from "../../components/ui/JobProgress";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import { MonochromeBarChart } from "../../components/charts/MonochromeCharts";
import { fetchMlReadiness, type MlReadinessResult } from "../../lib/api/analysis";
import { fetchMlCatalog, startMlEvaluation } from "../../lib/api/ml";
import { useJob } from "../../lib/api/jobs";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { confidenceLabel } from "../../lib/summary";
import { formatInt, formatNumber } from "../../lib/format";
import type { MlEvaluationResult } from "../../lib/types.extra";
import type { MlRecommendation } from "../../lib/types";

const METRIC_LABELS: Record<string, string> = {
  accuracy: "Akurasi",
  f1_score: "F1 Score",
  precision: "Precision",
  recall: "Recall",
  roc_auc: "ROC AUC",
  r2_score: "R²",
  rmse: "RMSE",
  mae: "MAE",
  silhouette_score: "Silhouette",
  calinski_harabasz_score: "Calinski-Harabasz",
  davies_bouldin_score: "Davies-Bouldin",
};

type NeedFilter = "all" | "accuracy" | "speed" | "explainable";

function inferModelTraits(rec: MlRecommendation): {
  accuracy: 1 | 2 | 3;
  speed: 1 | 2 | 3;
  explainable: 1 | 2 | 3;
  tags: Exclude<NeedFilter, "all">[];
} {
  const key = `${rec.method_id} ${rec.method} ${rec.category ?? ""}`.toLowerCase();
  const isLinearOrTree =
    key.includes("linear") ||
    key.includes("logistic") ||
    key.includes("ridge") ||
    key.includes("lasso") ||
    key.includes("decision_tree") ||
    key.includes("decision tree") ||
    key.includes("naive") ||
    key.includes("bayes");
  const isEnsemble =
    key.includes("boost") ||
    key.includes("forest") ||
    key.includes("xgb") ||
    key.includes("lgbm") ||
    key.includes("catboost") ||
    key.includes("ensemble");
  const isHeavy = key.includes("svm") || key.includes("neural") || key.includes("mlp");

  const accuracy: 1 | 2 | 3 = isEnsemble ? 3 : isHeavy ? 3 : 2;
  const speed: 1 | 2 | 3 = isLinearOrTree || key.includes("kmeans") ? 3 : isHeavy ? 1 : 2;
  const explainable: 1 | 2 | 3 = isLinearOrTree ? 3 : isEnsemble ? 2 : 1;

  const tags: Exclude<NeedFilter, "all">[] = [];
  if (accuracy === 3 || (rec.score ?? 0) >= 82) tags.push("accuracy");
  if (speed === 3) tags.push("speed");
  if (explainable === 3) tags.push("explainable");
  if (!tags.length) tags.push("accuracy");

  return { accuracy, speed, explainable, tags };
}

function TraitDots({ level, label }: { level: 1 | 2 | 3; label: string }) {
  return (
    <div className="flex items-center gap-1.5" title={`${label}: ${level}/3`}>
      <span className="text-[11px] text-muted">{label}</span>
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={[
              "w-1.5 h-1.5 rounded-full",
              n <= level ? "bg-accent" : "bg-line",
            ].join(" ")}
          />
        ))}
      </span>
    </div>
  );
}

/** Halaman ML Intelligence — deteksi task, filter kebutuhan, comparison matrix, dan evaluasi interaktif */
export default function Ml() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const setMlEvaluation = useDatasetStore((s) => s.setMlEvaluation);
  const addToast = useUiStore((s) => s.addToast);

  const catalogQuery = useQuery({
    queryKey: ["ml-catalog"],
    queryFn: fetchMlCatalog,
    staleTime: Infinity,
  });

  const [evalDialogOpen, setEvalDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<string>("");
  const [selectedTarget, setSelectedTarget] = useState<string>("");
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [testSize, setTestSize] = useState<string>("0.2");
  const [cvFolds, setCvFolds] = useState<string>("5");
  const [jobId, setJobId] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [catalogTaskFilter, setCatalogTaskFilter] = useState<string>("all");

  // Interactive recommendation filters & view mode
  const [needFilter, setNeedFilter] = useState<NeedFilter>("all");
  const [recView, setRecView] = useState<"cards" | "matrix">("cards");
  const [evalMetricKey, setEvalMetricKey] = useState<string>("");

  const [readiness, setReadiness] = useState<MlReadinessResult | null>(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  const jobQuery = useJob<MlEvaluationResult>(jobId, (result) => {
    setMlEvaluation(result);
    setJobId(null);
    addToast("Evaluasi model ML selesai!", "success");
  });

  const openEvalDialog = (preselectedMethodId?: string) => {
    if (!analysis) return;
    const primary = analysis.ml_intelligence.task_detection.primary_task;
    const defaultTask = primary?.task || "binary_classification";
    const defaultTarget =
      primary?.target || analysis.column_names[analysis.column_names.length - 1] || "";
    const recs = preselectedMethodId
      ? [preselectedMethodId]
      : analysis.ml_intelligence.recommendation.recommendations
          .slice(0, 3)
          .map((r) => r.method_id)
          .filter(Boolean);

    setSelectedTask(defaultTask);
    setSelectedTarget(defaultTarget);
    setSelectedMethods(recs);
    setEvalError(null);
    setEvalDialogOpen(true);
  };

  const handleStartEvaluation = async () => {
    if (!analysis || !sourceFile) return;
    setEvalError(null);
    try {
      const isUnsupervised =
        selectedTask === "clustering" || selectedTask === "anomaly_detection";
      const res = await startMlEvaluation({
        filename: analysis.filename,
        file: sourceFile,
        task: selectedTask,
        target: isUnsupervised ? undefined : selectedTarget,
        methods: selectedMethods,
        testSize: Number(testSize),
        cvFolds: Number(cvFolds),
      });
      setEvalDialogOpen(false);
      setJobId(res.job_id);
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : "Gagal memulai evaluasi model."
      );
    }
  };

  const handleRunReadiness = async () => {
    if (!analysis || !sourceFile) return;
    setReadinessError(null);
    setReadinessBusy(true);
    try {
      const primary = analysis.ml_intelligence.task_detection.primary_task;
      const res = await fetchMlReadiness({
        filename: analysis.filename,
        file: sourceFile,
        target: primary?.target ?? undefined,
        task: primary?.task ?? undefined,
      });
      setReadiness(res);
    } catch (err) {
      setReadinessError(
        err instanceof Error ? err.message : "Gagal memeriksa kesiapan ML."
      );
    } finally {
      setReadinessBusy(false);
    }
  };

  const catalogMethods = useMemo(() => {
    if (!catalogQuery.data) return [];
    return Object.entries(catalogQuery.data.methods)
      .map(([id, m]) => ({ id, ...m }))
      .filter(
        (m) =>
          catalogTaskFilter === "all" || m.suitable_tasks.includes(catalogTaskFilter)
      );
  }, [catalogQuery.data, catalogTaskFilter]);

  const evalResults = mlEvaluation?.evaluation?.results ?? [];
  const evalMetricKeys = useMemo(() => {
    const keys = new Set<string>();
    evalResults.forEach((r) => {
      Object.entries(r.metrics || {}).forEach(([k, v]) => {
        if (typeof v === "number" && Number.isFinite(v)) keys.add(k);
      });
    });
    return Array.from(keys);
  }, [evalResults]);

  const activeEvalMetric =
    evalMetricKey && evalMetricKeys.includes(evalMetricKey)
      ? evalMetricKey
      : evalMetricKeys[0] ?? "";

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Model"
          title="ML Intelligence"
          lead="Deteksi task ML yang sesuai, bandingkan karakteristik model, audit kesiapan pemodelan, dan uji model nyata."
        />
        <EmptyState
          icon={<Cpu size={26} />}
          title="Belum ada dataset"
          description="Unggah dataset CSV di halaman Overview agar DORA dapat mendeteksi task ML dan menguji model."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const { task_detection, recommendation } = analysis.ml_intelligence;
  const primary = task_detection.primary_task;
  const bestMethodId = mlEvaluation?.best_method?.method_id;

  const filteredRecs = recommendation.recommendations.filter((rec) => {
    if (needFilter === "all") return true;
    return inferModelTraits(rec).tags.includes(needFilter);
  });

  const evalChartData = activeEvalMetric
    ? evalResults
        .filter((r) => typeof r.metrics?.[activeEvalMetric] === "number")
        .map((r) => ({
          label: r.method || r.method_id,
          value: Number(r.metrics[activeEvalMetric]),
        }))
    : [];

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Machine Learning Studio"
        title="ML Intelligence"
        lead={`Deteksi tugas, matriks perbandingan algoritma, audit kesiapan, dan pengujian silang untuk ${analysis.filename}.`}
        actions={
          sourceFile ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<ShieldAlert size={13} />}
                loading={readinessBusy}
                onClick={handleRunReadiness}
              >
                Audit Kesiapan ML
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Play size={13} />}
                onClick={() => openEvalDialog()}
                disabled={!!jobId}
              >
                Uji Model pada Data Saya
              </Button>
            </>
          ) : undefined
        }
      />

      {!sourceFile && (
        <Card padding="sm" tone="accent" className="text-xs text-fg-2">
          Mode pratinjau menampilkan estimasi rekomendasi awal. Unggah file CSV asli di Overview untuk menjalankan audit kesiapan ML dan pelatihan model nyata.
        </Card>
      )}

      {jobId && (
        <JobProgress
          job={jobQuery.data}
          jobId={jobId}
          onCancelled={() => setJobId(null)}
        />
      )}

      {jobQuery.data?.status === "failed" && (
        <ErrorState
          title="Evaluasi model gagal"
          reason={jobQuery.data.error || "Terjadi kesalahan saat melatih model."}
          onRetry={() => openEvalDialog()}
        />
      )}

      {readinessError && (
        <ErrorState title="Audit kesiapan ML gagal" reason={readinessError} />
      )}

      {/* Audit Kesiapan ML */}
      {readiness && (
        <section className="space-y-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Audit Kesiapan ML (Pre-Modeling)
              </h2>
              <p className="text-xs text-fg-2 mt-0.5">{readiness.summary_note}</p>
            </div>
            <StatusBadge
              kind={
                readiness.leakage.status === "Issue"
                  ? "critical"
                  : readiness.leakage.status === "Warning"
                    ? "warning"
                    : "good"
              }
              label={readiness.problem_definition.summary}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Kebocoran Data (Data Leakage)
              </h3>
              <p className="text-fg-2">{readiness.leakage.summary}</p>
              {readiness.leakage.items?.length > 0 && (
                <ul className="space-y-1 text-critical">
                  {readiness.leakage.items.map((item, i) => (
                    <li key={i}>
                      • <span className="font-mono">{item.column}</span>: {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Keseimbangan Kelas</h3>
              <p className="text-fg-2">{readiness.class_balance.summary}</p>
              {readiness.class_balance.applicable &&
                readiness.class_balance.classes.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {readiness.class_balance.classes.slice(0, 6).map((c) => (
                      <li key={c.label}>
                        <ScoreBar
                          label={`${c.label} (${formatInt(c.count)})`}
                          value={c.percentage}
                          tone="accent"
                        />
                      </li>
                    ))}
                  </ul>
                )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Saran Split & Preprocessing
              </h3>
              <p className="text-fg-2">{readiness.split.summary}</p>
              <p className="text-fg-2">{readiness.preprocessing.summary}</p>
              {readiness.preprocessing.recommendations?.slice(0, 4).map((rec, i) => (
                <p key={i} className="text-muted">
                  • {rec}
                </p>
              ))}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Tipe Kolom & Fitur</h3>
              <p className="text-fg-2">{readiness.data_types.summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {readiness.data_types.columns.slice(0, 12).map((col) => (
                  <span
                    key={col.column}
                    className="px-2 py-0.5 bg-subtle border border-line font-mono text-[11px]"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {col.column}: {col.detected_type}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          <Disclosure
            expandLabel="Lihat checklist 15 tahap pipeline ML"
            collapseLabel="Tutup checklist"
          >
            <Card padding="md">
              <div className="divide-y divide-line text-xs">
                {readiness.pipeline_checklist.map((step) => (
                  <div
                    key={step.stage}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-fg">{step.stage}</p>
                      <p className="text-muted">{step.details}</p>
                    </div>
                    <StatusBadge
                      kind={
                        step.status === "Done"
                          ? "good"
                          : step.status === "Recommended"
                            ? "warning"
                            : "info"
                      }
                      label={step.status}
                    />
                  </div>
                ))}
              </div>
            </Card>
          </Disclosure>
        </section>
      )}

      {/* Hasil Uji Model Empiris dengan Visualisasi Metrik Interaktif */}
      {mlEvaluation && (
        <section className="space-y-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Hasil Evaluasi Model Empiris
              </h2>
              <p className="text-xs text-fg-2 mt-0.5">
                {mlEvaluation.evaluation.message ||
                  `Task: ${mlEvaluation.primary_task?.label || mlEvaluation.primary_task?.task || "—"} · Validasi: ${mlEvaluation.evaluation.validation || "K-Fold"}`}
              </p>
            </div>
            {mlEvaluation.best_method && (
              <StatusBadge
                kind="good"
                label={`Terbaik: ${mlEvaluation.best_method.method}`}
              />
            )}
          </div>

          {evalChartData.length > 0 && (
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Trophy size={15} className="text-accent" />
                  <h3 className="text-sm font-semibold text-fg">
                    Perbandingan Visual Metrik ({METRIC_LABELS[activeEvalMetric] ?? activeEvalMetric})
                  </h3>
                </div>
                {evalMetricKeys.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {evalMetricKeys.map((mk) => (
                      <button
                        key={mk}
                        type="button"
                        onClick={() => setEvalMetricKey(mk)}
                        className={[
                          "px-2.5 py-1 text-xs font-medium border rounded-full transition-colors cursor-pointer",
                          mk === activeEvalMetric
                            ? "bg-accent-soft text-accent border-accent-border"
                            : "bg-surface text-muted border-line hover:text-fg",
                        ].join(" ")}
                      >
                        {METRIC_LABELS[mk] ?? mk}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <MonochromeBarChart
                data={evalChartData}
                valueLabel={METRIC_LABELS[activeEvalMetric] ?? activeEvalMetric}
                height={230}
                horizontal
                multiColor
                interactiveControls={false}
                exportName={`evaluasi_ml_${activeEvalMetric}`}
                exportTitle={`Perbandingan Model — ${METRIC_LABELS[activeEvalMetric] ?? activeEvalMetric}`}
              />
            </Card>
          )}

          {evalResults.length > 0 ? (
            <div
              className="border border-line bg-surface overflow-x-auto"
              style={{ borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-xs)" }}
            >
              <table className="w-full text-xs border-collapse text-left">
                <thead className="bg-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Peringkat</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Metode</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Metrik Evaluasi</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {evalResults.map((item, idx) => {
                    const isBest = item.method_id === bestMethodId || idx === 0;
                    return (
                      <tr key={item.method_id} className={isBest ? "bg-accent-soft/35" : "hover:bg-subtle/60"}>
                        <td className="px-4 py-3 font-bold tabular-nums text-fg">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3 font-semibold text-fg">
                          <div className="flex items-center gap-2">
                            <span>{item.method || item.method_id}</span>
                            {isBest && (
                              <StatusBadge kind="good" label="Terbaik" />
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                            {Object.entries(item.metrics || {}).map(([k, v]) => (
                              <span key={k} className="text-fg-2">
                                <span className="text-muted">{METRIC_LABELS[k] ?? k}: </span>
                                <strong className={k === activeEvalMetric ? "text-accent" : "text-fg"}>
                                  {typeof v === "number" ? formatNumber(v, 3) : String(v)}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {item.error ? (
                            <span className="text-critical">{item.error}</span>
                          ) : (
                            item.validation || "Selesai"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Card padding="md">
              <p className="text-sm text-fg-2">
                {mlEvaluation.evaluation.message ||
                  "Tidak ada model yang berhasil dievaluasi."}
              </p>
            </Card>
          )}
        </section>
      )}

      {/* Seksi 1: Deteksi Task */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg" tone="accent" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-fg">Tugas yang terdeteksi</h2>
            <StatusBadge kind="info" label="Estimasi otomatis" />
          </div>
          {primary ? (
            <>
              <p className="text-xl font-bold text-fg">
                {primary.label || primary.task}
              </p>
              <p className="text-xs text-fg-2">
                {primary.target ? (
                  <>
                    Kandidat <Term id="target">target</Term>:{" "}
                    <span className="font-mono font-semibold text-accent">
                      {primary.target}
                    </span>{" "}
                    ·{" "}
                  </>
                ) : null}
                {confidenceLabel(primary.score)}
              </p>
              {primary.reasons?.length ? (
                <ul className="list-disc list-inside text-xs text-fg-2 space-y-1 pt-1">
                  {primary.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-fg-2">
              {task_detection.message || "Belum ada task utama yang terdeteksi."}
            </p>
          )}
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-base font-semibold text-fg">Alternatif tugas lain</h2>
          {task_detection.tasks.length ? (
            <div className="space-y-3">
              {task_detection.tasks.slice(0, 4).map((t) => (
                <ScoreBar
                  key={t.task}
                  value={t.score ?? 0}
                  label={`${t.label || t.task}${t.target ? ` (${t.target})` : ""}`}
                  tone="accent"
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Tidak ada kandidat tugas alternatif.</p>
          )}
        </Card>
      </section>

      {/* Seksi 2: Rekomendasi Metode + Filter Kebutuhan & Comparison Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">
              Rekomendasi & Perbandingan Model
            </h2>
            <p className="text-xs text-muted mt-0.5">{recommendation.message}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter kebutuhan */}
            <div
              className="inline-flex flex-wrap items-center gap-1 bg-subtle border border-line p-1 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {(
                [
                  { id: "all", label: "Semua", icon: null },
                  { id: "accuracy", label: "Akurasi", icon: <Sparkles size={12} /> },
                  { id: "speed", label: "Cepat", icon: <Zap size={12} /> },
                  { id: "explainable", label: "Mudah Dijelaskan", icon: <Eye size={12} /> },
                ] as const
              ).map((f) => {
                const active = needFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNeedFilter(f.id)}
                    className={[
                      "inline-flex items-center gap-1 px-2.5 py-1 font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-surface text-accent shadow-[var(--shadow-xs)]"
                        : "text-muted hover:text-fg",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    {f.icon}
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* Toggle Kartu vs Matrix */}
            <div
              className="inline-flex items-center bg-subtle border border-line p-1 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <button
                type="button"
                onClick={() => setRecView("cards")}
                className={[
                  "inline-flex items-center gap-1 px-2 py-1 font-medium cursor-pointer",
                  recView === "cards"
                    ? "bg-surface text-accent shadow-[var(--shadow-xs)]"
                    : "text-muted hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
              >
                <LayoutGrid size={12} />
                Kartu
              </button>
              <button
                type="button"
                onClick={() => setRecView("matrix")}
                className={[
                  "inline-flex items-center gap-1 px-2 py-1 font-medium cursor-pointer",
                  recView === "matrix"
                    ? "bg-surface text-accent shadow-[var(--shadow-xs)]"
                    : "text-muted hover:text-fg",
                ].join(" ")}
                style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
              >
                <Table2 size={12} />
                Matriks
              </button>
            </div>
          </div>
        </div>

        {filteredRecs.length === 0 ? (
          <Card padding="md">
            <p className="text-xs text-muted">
              Tidak ada model rekomendasi yang cocok dengan filter ini. Klik “Semua” untuk melihat seluruh daftar.
            </p>
          </Card>
        ) : recView === "matrix" ? (
          <div
            className="border border-line bg-surface overflow-x-auto animate-fade-in"
            style={{ borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-xs)" }}
          >
            <table className="w-full text-xs border-collapse text-left">
              <thead className="bg-subtle border-b border-line">
                <tr>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Model</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Kategori</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2 text-right">Kecocokan</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Akurasi</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Kecepatan</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Interpretabilitas</th>
                  {sourceFile && <th className="px-4 py-2.5 font-semibold text-fg-2 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRecs.map((rec) => {
                  const traits = inferModelTraits(rec);
                  return (
                    <tr key={rec.method_id} className="hover:bg-subtle/60">
                      <td className="px-4 py-3 font-semibold text-fg">{rec.method}</td>
                      <td className="px-4 py-3">
                        {rec.category ? <StatusBadge kind="info" label={rec.category} /> : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-accent">
                        {rec.score !== undefined ? `${Math.round(rec.score)}/100` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <TraitDots level={traits.accuracy} label="" />
                      </td>
                      <td className="px-4 py-3">
                        <TraitDots level={traits.speed} label="" />
                      </td>
                      <td className="px-4 py-3">
                        <TraitDots level={traits.explainable} label="" />
                      </td>
                      {sourceFile && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEvalDialog(rec.method_id)}
                            disabled={!!jobId}
                          >
                            Uji
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
            {filteredRecs.map((rec, index) => {
              const traits = inferModelTraits(rec);
              return (
                <Card
                  key={rec.method_id}
                  padding="lg"
                  interactive
                  className="flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-xs font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <h3 className="text-sm font-semibold text-fg truncate">
                          {rec.method}
                        </h3>
                        {rec.category && (
                          <StatusBadge kind="info" label={rec.category} />
                        )}
                      </div>
                      {rec.score !== undefined && (
                        <span className="text-xs font-bold text-accent tabular-nums">
                          {Math.round(rec.score)}/100
                        </span>
                      )}
                    </div>

                    {rec.score !== undefined && (
                      <ScoreBar value={rec.score} showValue={false} tone="accent" />
                    )}

                    {rec.description && (
                      <p className="text-xs text-fg-2 leading-relaxed">
                        {rec.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-line">
                    <div className="flex flex-wrap items-center gap-3">
                      <TraitDots level={traits.accuracy} label="Akurasi" />
                      <TraitDots level={traits.speed} label="Cepat" />
                      <TraitDots level={traits.explainable} label="Jelas" />
                    </div>
                    {sourceFile && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Play size={11} />}
                        onClick={() => openEvalDialog(rec.method_id)}
                        disabled={!!jobId}
                      >
                        Uji
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Seksi 3: Katalog Lengkap */}
      <section className="space-y-3">
        <Disclosure
          expandLabel="Buka katalog lengkap semua metode ML"
          collapseLabel="Tutup katalog"
        >
          <Card padding="md" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Katalog algoritma DORA
                </h2>
                <p className="text-xs text-muted">
                  Daftar metode yang tersedia beserta tugas yang cocok.
                </p>
              </div>
              {catalogQuery.data && (
                <div className="w-56">
                  <Select
                    label="Filter tugas"
                    value={catalogTaskFilter}
                    onChange={(e) => setCatalogTaskFilter(e.target.value)}
                    options={[
                      { value: "all", label: "Semua tugas" },
                      ...catalogQuery.data.tasks.map((t) => ({
                        value: t.id,
                        label: t.label,
                      })),
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="divide-y divide-line border-t border-line">
              {catalogMethods.map((m) => (
                <div key={m.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-fg">{m.name}</span>
                    {m.category && <StatusBadge kind="info" label={m.category} />}
                  </div>
                  <p className="text-xs text-fg-2">{m.description}</p>
                </div>
              ))}
            </div>
          </Card>
        </Disclosure>
      </section>

      {/* Dialog Opsi Uji Model */}
      <Dialog
        open={evalDialogOpen}
        onClose={() => setEvalDialogOpen(false)}
        title="Uji model pada dataset aktif"
        description="Pilih jenis tugas, kolom target, dan hingga 5 metode untuk dilatih dengan validasi silang."
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Jenis tugas ML"
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              options={[
                { value: "binary_classification", label: "Klasifikasi Biner" },
                { value: "multiclass_classification", label: "Klasifikasi Multi-kelas" },
                { value: "regression", label: "Regresi" },
                { value: "clustering", label: "Clustering (Tanpa target)" },
                { value: "anomaly_detection", label: "Deteksi Anomali (Tanpa target)" },
              ]}
            />

            {selectedTask !== "clustering" && selectedTask !== "anomaly_detection" && (
              <Select
                label="Kolom target"
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                options={analysis.column_names.map((c) => ({ value: c, label: c }))}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Porsi data uji"
              value={testSize}
              onChange={(e) => setTestSize(e.target.value)}
              options={[
                { value: "0.15", label: "15%" },
                { value: "0.2", label: "20% (Standar)" },
                { value: "0.25", label: "25%" },
                { value: "0.3", label: "30%" },
              ]}
            />
            <Select
              label="Lipatan K-Fold"
              value={cvFolds}
              onChange={(e) => setCvFolds(e.target.value)}
              options={[
                { value: "3", label: "3-Fold" },
                { value: "5", label: "5-Fold (Standar)" },
                { value: "10", label: "10-Fold" },
              ]}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-fg">
              Pilih metode ({selectedMethods.length}/5 dipilih, kosongkan untuk otomatis)
            </p>
            <div
              className="max-h-40 overflow-y-auto border border-line p-3 space-y-2 bg-subtle/40"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {recommendation.recommendations.map((rec) => {
                const checked = selectedMethods.includes(rec.method_id);
                return (
                  <Checkbox
                    key={rec.method_id}
                    label={`${rec.method}${rec.category ? ` (${rec.category})` : ""}`}
                    checked={checked}
                    disabled={!checked && selectedMethods.length >= 5}
                    onChange={(e) =>
                      setSelectedMethods((prev) =>
                        e.target.checked
                          ? [...prev, rec.method_id]
                          : prev.filter((id) => id !== rec.method_id)
                      )
                    }
                  />
                );
              })}
            </div>
          </div>

          {evalError && <p className="text-xs text-critical">{evalError}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEvalDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Play size={12} />}
              onClick={handleStartEvaluation}
            >
              Mulai Uji Model
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
