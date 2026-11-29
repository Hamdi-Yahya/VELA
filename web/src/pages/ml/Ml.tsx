import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Copy,
  Cpu,
  Download,
  Eye,
  FileSpreadsheet,
  Info,
  LayoutGrid,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Table2,
  Target,
  Zap,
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
import { parseDelimitedText, serializeToCsv } from "../../lib/tabularImport";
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

/** Terjemahkan pesan ringkasan Inggris bawaan dari engine ml_readiness.py agar UI konsisten Bahasa Indonesia */
function localizeReadinessText(raw?: string | null): string {
  if (!raw) return "";
  let text = raw.trim();
  text = text.replace(
    /Recommendations are analytical suggestions, not decisions\.?/gi,
    "Rekomendasi ini bersifat saran analitis untuk membantu keputusan eksperimen, bukan keputusan mutlak."
  );
  text = text.replace(
    /(\d+)\s+suspicious feature\(s\) detected\.?/gi,
    "Terdeteksi $1 fitur yang berpotensi menyebabkan kebocoran data (data leakage)."
  );
  text = text.replace(
    /No obvious leakage features detected\.?/gi,
    "Tidak terdeteksi fitur dengan indikasi kebocoran data yang mencolok."
  );
  text = text.replace(
    /Reviewed\s+(\d+)\s+columns?\s+across\s+(\d[\d,]*)\s+rows?\.?/gi,
    "Memeriksa $1 kolom pada $2 baris data."
  );
  text = text.replace(
    /(\d+)\s+classes?\s+detected\s+for\s+target\s+'([^']+)'\.?/gi,
    "Terdeteksi $1 kelas pada kolom target '$2'."
  );
  text = text.replace(/Target not detected\.?/gi, "Kolom target belum terdeteksi.");
  text = text.replace(
    /Not applicable for this dataset\.?/gi,
    "Tidak berlaku untuk jenis tugas dataset ini."
  );
  text = text.replace(
    /Binary Classification target '([^']+)' detected\.?/gi,
    "Terdeteksi target klasifikasi biner '$1'."
  );
  text = text.replace(
    /Multiclass Classification target '([^']+)' detected\.?/gi,
    "Terdeteksi target klasifikasi multi-kelas '$1'."
  );
  text = text.replace(
    /Regression target '([^']+)' detected\.?/gi,
    "Terdeteksi target regresi '$1'."
  );
  text = text.replace(
    /Recommended\s+(\d+\/\d+)\s+split:\s*(\d[\d,]*)\s+train,\s*(\d[\d,]*)\s+test rows\.?/gi,
    "Rekomendasi pembagian data $1: $2 baris latih, $3 baris uji."
  );
  text = text.replace(
    /(\d+)\s+categorical column\(s\) need encoding;\s*(\d+)\s+numeric group\(s\) have scaling guidance\.?/gi,
    "$1 kolom kategori memerlukan encoding; $2 kelompok numerik memiliki panduan penskalaan."
  );
  return text;
}

function explainMetricPlain(metricKey: string, val: number): string {
  if (!Number.isFinite(val)) return "";
  switch (metricKey) {
    case "accuracy": {
      const pct = val <= 1 ? Math.round(val * 100) : Math.round(val);
      return `Akurasi ${formatNumber(val, 2)} = model menebak benar sekitar ${pct} dari 100 data.`;
    }
    case "f1_score":
      return `F1 Score ${formatNumber(val, 2)} = keseimbangan ketepatan dan kelengkapan tebakan (makin dekat 1 makin baik).`;
    case "r2_score": {
      const pct = Math.max(0, Math.round(val * 100));
      return `R² ${formatNumber(val, 2)} = model mampu menjelaskan sekitar ${pct}% pola variasi nilai target.`;
    }
    case "rmse":
      return `RMSE ${formatNumber(val, 2)} = rata-rata melesetnya prediksi (semakin kecil semakin akurat).`;
    case "mae":
      return `MAE ${formatNumber(val, 2)} = rata-rata selisih absolut prediksi terhadap nilai asli (semakin kecil semakin baik).`;
    case "silhouette_score":
      return `Silhouette ${formatNumber(val, 2)} = tingkat pemisahan antar kelompok (makin dekat 1 makin rapi).`;
    default:
      return `${METRIC_LABELS[metricKey] ?? metricKey}: ${formatNumber(val, 3)}.`;
  }
}

type NeedFilter = "all" | "accuracy" | "speed" | "explainable";

function inferModelTraits(rec: MlRecommendation): {
  accuracy: 1 | 2 | 3;
  speed: 1 | 2 | 3;
  explainable: 1 | 2 | 3;
  tags: Exclude<NeedFilter, "all">[];
} {
  const key = `${rec.method_id ?? ""} ${rec.method ?? ""} ${rec.category ?? ""}`.toLowerCase();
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
    <div className="flex items-center gap-1.5" title={`${label || "Skor"}: ${level}/3`}>
      {label ? <span className="text-[11px] text-muted">{label}</span> : null}
      <span className="inline-flex items-center gap-0.5" aria-label={`${level} dari 3`}>
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={[
              "w-1.5 h-1.5 rounded-full",
              n <= level ? "bg-fg" : "bg-line",
            ].join(" ")}
          />
        ))}
      </span>
    </div>
  );
}

/** Halaman ML Intelligence — patuh pada design.md §8.5 */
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
  const [evalDialogTab, setEvalDialogTab] = useState<"config" | "features">(
    "config"
  );
  const [selectedTask, setSelectedTask] = useState<string>("");
  const [selectedTarget, setSelectedTarget] = useState<string>("");
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [testSize, setTestSize] = useState<string>("0.2");
  const [cvFolds, setCvFolds] = useState<string>("5");
  const [jobId, setJobId] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [catalogTaskFilter, setCatalogTaskFilter] = useState<string>("all");

  const [needFilter, setNeedFilter] = useState<NeedFilter>("all");
  const [recView, setRecView] = useState<"cards" | "matrix">("cards");
  const [evalMetricKey, setEvalMetricKey] = useState<string>("");
  const [detailMethodId, setDetailMethodId] = useState<string | null>(null);

  const [readiness, setReadiness] = useState<MlReadinessResult | null>(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  const jobQuery = useJob<MlEvaluationResult>(jobId, (result) => {
    setMlEvaluation(result);
    setJobId(null);
    addToast("Evaluasi model selesai. Lihat peringkat model di halaman ini.", "success");
  });

  const openEvalDialog = (preselectedMethodId?: string) => {
    if (!analysis) return;
    const primary = analysis.ml_intelligence?.task_detection?.primary_task;
    const cols = analysis.column_names ?? [];
    const defaultTask = primary?.task || "binary_classification";
    const defaultTarget = primary?.target || cols[cols.length - 1] || "";
    const recList = analysis.ml_intelligence?.recommendation?.recommendations ?? [];
    const recs = preselectedMethodId
      ? [preselectedMethodId]
      : recList
          .slice(0, 3)
          .map((r) => r.method_id)
          .filter(Boolean);

    const isUnsup =
      defaultTask === "clustering" || defaultTask === "anomaly_detection";
    const defaultFeatures = isUnsup
      ? cols
      : cols.filter((c) => c !== defaultTarget);

    setSelectedTask(defaultTask);
    setSelectedTarget(defaultTarget);
    setSelectedMethods(recs);
    setSelectedFeatures(defaultFeatures);
    setEvalDialogTab("config");
    setEvalError(null);
    setEvalDialogOpen(true);
  };

  const handleStartEvaluation = async () => {
    if (!analysis || !sourceFile) return;
    setEvalError(null);
    try {
      const isUnsupervised =
        selectedTask === "clustering" || selectedTask === "anomaly_detection";
      const allCols = analysis.column_names ?? [];
      const activeFeatures = selectedFeatures.filter(
        (c) => isUnsupervised || c !== selectedTarget
      );

      if (activeFeatures.length === 0) {
        setEvalError(
          "Pilih minimal 1 kolom fitur pada tab Seleksi Fitur sebelum menjalankan evaluasi."
        );
        return;
      }

      const requiredCols = isUnsupervised
        ? activeFeatures
        : [...activeFeatures, selectedTarget];

      let uploadFile = sourceFile;
      if (requiredCols.length < allCols.length) {
        const matrix = parseDelimitedText(await sourceFile.text(), ",");
        if (matrix.length > 0) {
          const header = matrix[0];
          const keepIndices = requiredCols
            .map((col) => header.indexOf(col))
            .filter((idx) => idx >= 0);
          if (keepIndices.length > 0) {
            const subHeader = keepIndices.map((idx) => header[idx] ?? "");
            const subRows = matrix
              .slice(1)
              .map((row) => keepIndices.map((idx) => row[idx] ?? ""));
            const subCsv = serializeToCsv(subHeader, subRows);
            uploadFile = new File([subCsv], sourceFile.name, {
              type: "text/csv;charset=utf-8",
            });
          }
        }
      }

      const res = await startMlEvaluation({
        filename: analysis.filename,
        file: uploadFile,
        task: selectedTask,
        target: isUnsupervised ? undefined : selectedTarget,
        methods: selectedMethods,
        testSize: Number(testSize),
        cvFolds: Number(cvFolds),
      });
      setEvalDialogOpen(false);
      setJobId(res.job_id);
      if (requiredCols.length < allCols.length) {
        addToast(
          `Evaluasi dimulai menggunakan ${activeFeatures.length} fitur terpilih.`,
          "info"
        );
      }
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
      const primary = analysis.ml_intelligence?.task_detection?.primary_task;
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
    if (!catalogQuery.data?.methods) return [];
    return Object.entries(catalogQuery.data.methods)
      .map(([id, m]) => ({ id, ...m }))
      .filter(
        (m) =>
          catalogTaskFilter === "all" ||
          (m.suitable_tasks ?? []).includes(catalogTaskFilter)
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

  const exportEvalCsv = () => {
    if (!evalResults.length) return;
    const headers = [
      "Peringkat",
      "Metode",
      ...evalMetricKeys.map((k) => METRIC_LABELS[k] ?? k),
      "Validasi",
    ];
    const rows = evalResults.map((item, idx) => [
      String(idx + 1),
      item.method || item.method_id,
      ...evalMetricKeys.map((k) => {
        const v = item.metrics?.[k];
        return typeof v === "number" && Number.isFinite(v) ? v.toFixed(4) : "";
      }),
      item.error ? `Error: ${item.error}` : item.validation || "Selesai",
    ]);
    const csv = serializeToCsv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `evaluasi_ml_${(analysis?.filename ?? "dataset").replace(/\.[^.]+$/, "")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast("Tabel evaluasi ML diunduh sebagai CSV.", "success");
  };

  const copyEvalMarkdown = () => {
    if (!evalResults.length) return;
    const headers = [
      "Peringkat",
      "Metode",
      ...evalMetricKeys.map((k) => METRIC_LABELS[k] ?? k),
      "Validasi",
    ];
    const sep = headers.map(() => "---");
    const rows = evalResults.map((item, idx) => [
      `#${idx + 1}`,
      item.method || item.method_id,
      ...evalMetricKeys.map((k) => {
        const v = item.metrics?.[k];
        return typeof v === "number" && Number.isFinite(v) ? v.toFixed(3) : "—";
      }),
      item.error ? item.error : item.validation || "Selesai",
    ]);
    const md = [
      `| ${headers.join(" | ")} |`,
      `| ${sep.join(" | ")} |`,
      ...rows.map((r) => `| ${r.join(" | ")} |`),
    ].join("\n");
    void navigator.clipboard.writeText(md);
    addToast("Tabel evaluasi ML disalin dalam format Markdown.", "success");
  };

  const copyEvalLatex = () => {
    if (!evalResults.length) return;
    const escapeTex = (s: string) =>
      s.replace(/([_%&#$])/g, "\\$1");
    const colSpec = `cl${"r".repeat(evalMetricKeys.length)}`;
    const headers = [
      "Peringkat",
      "Metode",
      ...evalMetricKeys.map((k) => escapeTex(METRIC_LABELS[k] ?? k)),
    ];
    const body = evalResults
      .map((item, idx) => {
        const vals = evalMetricKeys.map((k) => {
          const v = item.metrics?.[k];
          return typeof v === "number" && Number.isFinite(v)
            ? v.toFixed(3)
            : "--";
        });
        return `${idx + 1} & ${escapeTex(item.method || item.method_id)} & ${vals.join(" & ")} \\\\`;
      })
      .join("\n");
    const tex = [
      "\\begin{table}[htbp]",
      "\\centering",
      `\\caption{Perbandingan hasil evaluasi model pada dataset ${escapeTex(analysis?.filename ?? "aktif")}}`,
      `\\begin{tabular}{${colSpec}}`,
      "\\hline",
      `${headers.join(" & ")} \\\\`,
      "\\hline",
      body,
      "\\hline",
      "\\end{tabular}",
      "\\end{table}",
    ].join("\n");
    void navigator.clipboard.writeText(tex);
    addToast("Tabel evaluasi ML disalin dalam format LaTeX.", "success");
  };

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Model"
          title="ML Intelligence"
          lead="Deteksi jenis tugas ML, bandingkan kecocokan metode, periksa kesiapan data, dan uji model secara nyata."
        />
        <EmptyState
          icon={<Cpu size={24} />}
          title="Belum ada dataset"
          description="Unggah dataset CSV di halaman Overview agar VELA bisa mendeteksi tugas ML dan merekomendasikan metode yang cocok."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const taskDetection = analysis.ml_intelligence?.task_detection ?? {
    primary_task: null,
    tasks: [],
    message: "",
  };
  const recommendation = analysis.ml_intelligence?.recommendation ?? {
    recommendations: [],
    message: "",
  };
  const primary = taskDetection.primary_task;
  const recommendations = recommendation.recommendations ?? [];
  const bestMethodId = mlEvaluation?.best_method?.method_id;

  const filteredRecs = recommendations.filter((rec) => {
    if (needFilter === "all") return true;
    return inferModelTraits(rec).tags.includes(needFilter);
  });

  const evalChartData = activeEvalMetric
    ? evalResults
        .filter(
          (r) =>
            typeof r.metrics?.[activeEvalMetric] === "number" &&
            Number.isFinite(r.metrics[activeEvalMetric])
        )
        .map((r) => ({
          label: r.method || r.method_id,
          value: Number(r.metrics[activeEvalMetric]),
        }))
    : [];

  const bestResult = evalResults.find(
    (r, idx) => r.method_id === bestMethodId || idx === 0
  );
  const bestMetricValue =
    bestResult && activeEvalMetric
      ? bestResult.metrics?.[activeEvalMetric]
      : undefined;

  const detailRec = detailMethodId
    ? recommendations.find((r) => r.method_id === detailMethodId) ?? null
    : null;
  const detailCatalog =
    detailMethodId && catalogQuery.data?.methods
      ? catalogQuery.data.methods[detailMethodId] ?? null
      : null;

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Model"
        title="ML Intelligence"
        lead={`Deteksi jenis tugas, perbandingan metode, audit kesiapan, dan pengujian model untuk ${analysis.filename}.`}
        actions={
          sourceFile ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<ShieldAlert size={14} />}
                loading={readinessBusy}
                onClick={handleRunReadiness}
              >
                Audit kesiapan ML
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Play size={14} />}
                onClick={() => openEvalDialog()}
                disabled={!!jobId}
              >
                Uji model pada data saya
              </Button>
            </>
          ) : undefined
        }
      />

      {!sourceFile && (
        <Card padding="sm" className="bg-subtle text-xs text-fg-2">
          Kamu sedang melihat data pratinjau. Unggah file CSV asli di Overview untuk menjalankan audit kesiapan ML dan melatih model nyata.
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
        <section className="space-y-4 dora-panel-enter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Audit kesiapan ML (sebelum melatih model)
              </h2>
              <p className="text-xs text-fg-2 mt-0.5">
                {localizeReadinessText(readiness.summary_note)}
              </p>
            </div>
            <StatusBadge
              kind={
                readiness.leakage?.status === "Issue"
                  ? "critical"
                  : readiness.leakage?.status === "Warning"
                    ? "warning"
                    : "good"
              }
              label={
                localizeReadinessText(readiness.problem_definition?.summary) ||
                "Audit selesai"
              }
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Kebocoran data (data leakage)
              </h3>
              <p className="text-fg-2">
                {localizeReadinessText(readiness.leakage?.summary)}
              </p>
              {(readiness.leakage?.items?.length ?? 0) > 0 && (
                <ul className="space-y-1 text-critical">
                  {readiness.leakage.items.map((item, i) => (
                    <li key={`${item.column}-${i}`}>
                      • <span className="font-mono">{item.column}</span>:{" "}
                      {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Keseimbangan kelas
              </h3>
              <p className="text-fg-2">
                {localizeReadinessText(readiness.class_balance?.summary)}
              </p>
              {readiness.class_balance?.applicable &&
                (readiness.class_balance.classes?.length ?? 0) > 0 && (
                  <ul className="space-y-2 pt-1">
                    {readiness.class_balance.classes
                      .slice(0, 6)
                      .map((c, idx) => {
                        const clsLabel =
                          c.class ?? c.label ?? `Kelas ${idx + 1}`;
                        return (
                          <li key={`${clsLabel}-${idx}`}>
                            <ScoreBar
                              label={`${clsLabel} (${formatInt(c.count)})`}
                              value={c.percentage}
                            />
                          </li>
                        );
                      })}
                  </ul>
                )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Saran pembagian data &amp; preprocessing
              </h3>
              <p className="text-fg-2">
                {localizeReadinessText(readiness.split?.summary)}
              </p>
              <p className="text-fg-2">
                {localizeReadinessText(readiness.preprocessing?.summary)}
              </p>
              {(readiness.preprocessing?.recommendations ?? [])
                .slice(0, 4)
                .map((rec, i) => (
                  <p key={i} className="text-muted">
                    • {rec}
                  </p>
                ))}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">
                Tipe kolom &amp; fitur
              </h3>
              <p className="text-fg-2">
                {localizeReadinessText(readiness.data_types?.summary)}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(readiness.data_types?.columns ?? []).slice(0, 12).map((col) => (
                  <span
                    key={col.column}
                    className="px-2 py-0.5 bg-subtle border border-line font-mono text-[11px] text-fg-2"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {col.column}: {col.detected_type}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          {(readiness.pipeline_checklist?.length ?? 0) > 0 && (
            <Disclosure
              storageKey="ml-pipeline-checklist"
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
          )}
        </section>
      )}

      {/* Hasil Evaluasi Model Empiris */}
      {mlEvaluation && (
        <section className="space-y-4 dora-panel-enter">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Hasil uji model pada data kamu
              </h2>
              <p className="text-xs text-fg-2 mt-0.5">
                {mlEvaluation.evaluation?.message ||
                  `Tugas: ${mlEvaluation.primary_task?.label || mlEvaluation.primary_task?.task || "—"} · Validasi: ${mlEvaluation.evaluation?.validation || "K-Fold"}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {evalResults.length > 0 && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Download size={12} />}
                    onClick={exportEvalCsv}
                  >
                    CSV
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Copy size={12} />}
                    onClick={copyEvalMarkdown}
                  >
                    Markdown
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FileSpreadsheet size={12} />}
                    onClick={copyEvalLatex}
                  >
                    LaTeX
                  </Button>
                </>
              )}
              {mlEvaluation.best_method && (
                <span
                  className="inline-flex items-center px-2.5 py-1 text-xs font-semibold bg-inverse text-on-inverse"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  Terbaik: {mlEvaluation.best_method.method}
                </span>
              )}
            </div>
          </div>

          {typeof bestMetricValue === "number" && activeEvalMetric && (
            <Card padding="sm" className="bg-subtle text-xs text-fg-2">
              <strong className="text-fg">Arti angka utama:</strong>{" "}
              {explainMetricPlain(activeEvalMetric, bestMetricValue)}
            </Card>
          )}

          {selectedMethods.length > evalResults.length &&
            evalResults.length > 0 && (
              <Card padding="sm" tone="empiris" className="text-xs text-fg-2">
                <strong className="text-fg">Catatan metode:</strong>{" "}
                {evalResults.length} dari {selectedMethods.length} metode terpilih berhasil dievaluasi. Metode opsional (seperti XGBoost/CatBoost/LightGBM) dilewati otomatis apabila pustakanya belum terpasang di server Python atau tidak sesuai dengan karakteristik target.
              </Card>
            )}

          {evalChartData.length > 0 && (
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-fg">
                  Perbandingan metrik ({METRIC_LABELS[activeEvalMetric] ?? activeEvalMetric})
                </h3>
                {evalMetricKeys.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {evalMetricKeys.map((mk) => (
                      <button
                        key={mk}
                        type="button"
                        onClick={() => setEvalMetricKey(mk)}
                        className={[
                          "px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer",
                          mk === activeEvalMetric
                            ? "bg-inverse text-on-inverse border-line-strong"
                            : "bg-surface text-fg-2 border-line hover:text-fg hover:border-line-strong",
                        ].join(" ")}
                        style={{ borderRadius: "var(--radius-sm)" }}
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
                exportName={`evaluasi_ml_${activeEvalMetric}`}
                exportTitle={`Perbandingan Model — ${METRIC_LABELS[activeEvalMetric] ?? activeEvalMetric}`}
              />
            </Card>
          )}

          {evalResults.length > 0 ? (
            <div
              className="border border-line bg-surface overflow-x-auto"
              style={{ borderRadius: "var(--radius-md)" }}
            >
              <table className="w-full text-xs border-collapse text-left">
                <thead className="bg-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Peringkat</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Metode</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Metrik evaluasi</th>
                    <th className="px-4 py-2.5 font-semibold text-fg-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {evalResults.map((item, idx) => {
                    const isBest = item.method_id === bestMethodId || idx === 0;
                    return (
                      <tr
                        key={item.method_id}
                        className={isBest ? "bg-subtle" : "hover:bg-subtle/60"}
                      >
                        <td className="px-4 py-3 font-semibold tabular-nums text-fg">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3 font-semibold text-fg">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{item.method || item.method_id}</span>
                            {isBest && (
                              <span
                                className="px-2 py-0.5 text-[11px] font-semibold bg-inverse text-on-inverse"
                                style={{ borderRadius: "var(--radius-sm)" }}
                              >
                                Terbaik
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                            {Object.entries(item.metrics || {}).map(([k, v]) => (
                              <span key={k} className="text-fg-2">
                                <span className="text-muted">
                                  {METRIC_LABELS[k] ?? k}:{" "}
                                </span>
                                <strong className="text-fg">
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
                {mlEvaluation.evaluation?.message ||
                  "Tidak ada model yang berhasil dievaluasi."}
              </p>
            </Card>
          )}
        </section>
      )}

      {/* Seksi 1: Deteksi Task */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-3 border-line-strong">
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
                    <span className="font-mono font-semibold text-fg">
                      {primary.target}
                    </span>{" "}
                    ·{" "}
                  </>
                ) : null}
                {confidenceLabel(primary.score)}
              </p>
              {(primary.reasons?.length ?? 0) > 0 && (
                <ul className="list-disc list-inside text-xs text-fg-2 space-y-1 pt-1">
                  {primary.reasons!.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="text-sm text-fg-2">
              {taskDetection.message || "Belum ada tugas utama yang terdeteksi."}
            </p>
          )}
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-base font-semibold text-fg">Alternatif tugas lain</h2>
          {(taskDetection.tasks?.length ?? 0) > 0 ? (
            <div className="space-y-3">
              {taskDetection.tasks.slice(0, 4).map((t) => (
                <ScoreBar
                  key={t.task}
                  value={t.score ?? 0}
                  label={`${t.label || t.task}${t.target ? ` (${t.target})` : ""}`}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Tidak ada kandidat tugas alternatif.</p>
          )}
        </Card>
      </section>

      {/* Seksi 2: Rekomendasi Metode + Filter & Matriks */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-fg">
              Rekomendasi & perbandingan metode
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {recommendation.message ||
                "Klik salah satu metode untuk membaca penjelasan singkat dan melihat tugas yang cocok."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex flex-wrap items-center gap-1 bg-subtle border border-line p-1 text-xs"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {(
                [
                  { id: "all", label: "Semua", icon: null },
                  { id: "accuracy", label: "Akurasi", icon: <Target size={12} /> },
                  { id: "speed", label: "Cepat", icon: <Zap size={12} /> },
                  { id: "explainable", label: "Mudah dijelaskan", icon: <Eye size={12} /> },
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
                        ? "bg-surface text-fg border border-line font-semibold"
                        : "text-muted hover:text-fg border border-transparent",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    {f.icon}
                    {f.label}
                  </button>
                );
              })}
            </div>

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
                    ? "bg-surface text-fg border border-line font-semibold"
                    : "text-muted hover:text-fg border border-transparent",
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
                    ? "bg-surface text-fg border border-line font-semibold"
                    : "text-muted hover:text-fg border border-transparent",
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
              Tidak ada metode yang cocok dengan filter ini. Klik “Semua” untuk melihat seluruh daftar.
            </p>
          </Card>
        ) : recView === "matrix" ? (
          <div
            className="border border-line bg-surface overflow-x-auto"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <table className="w-full text-xs border-collapse text-left">
              <thead className="bg-subtle border-b border-line">
                <tr>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Model</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Kategori</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2 text-right">
                    Kecocokan
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Akurasi</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">Kecepatan</th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2">
                    Mudah dijelaskan
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-fg-2 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRecs.map((rec) => {
                  const traits = inferModelTraits(rec);
                  return (
                    <tr key={rec.method_id} className="hover:bg-subtle/60">
                      <td className="px-4 py-3 font-semibold text-fg">
                        <button
                          type="button"
                          onClick={() => setDetailMethodId(rec.method_id)}
                          className="hover:underline underline-offset-4 text-left cursor-pointer"
                        >
                          {rec.method}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {rec.category ? (
                          <StatusBadge kind="info" label={rec.category} />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-fg">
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
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDetailMethodId(rec.method_id)}
                          >
                            Detail
                          </Button>
                          {sourceFile && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openEvalDialog(rec.method_id)}
                              disabled={!!jobId}
                            >
                              Uji
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                        <span className="w-6 h-6 rounded-full bg-subtle border border-line text-fg text-xs font-semibold inline-flex items-center justify-center shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailMethodId(rec.method_id)}
                          className="text-sm font-semibold text-fg hover:underline underline-offset-4 truncate text-left cursor-pointer"
                        >
                          {rec.method}
                        </button>
                        {rec.category && (
                          <StatusBadge kind="info" label={rec.category} />
                        )}
                      </div>
                      {rec.score !== undefined && (
                        <span className="text-xs font-semibold text-fg tabular-nums">
                          {Math.round(rec.score)}/100
                        </span>
                      )}
                    </div>

                    {rec.score !== undefined && (
                      <ScoreBar value={rec.score} showValue={false} />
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
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Info size={12} />}
                        onClick={() => setDetailMethodId(rec.method_id)}
                      >
                        Detail
                      </Button>
                      {sourceFile && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Play size={11} />}
                          onClick={() => openEvalDialog(rec.method_id)}
                          disabled={!!jobId}
                        >
                          Uji
                        </Button>
                      )}
                    </div>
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
          storageKey="ml-catalog-open"
          expandLabel="Buka katalog lengkap semua metode ML"
          collapseLabel="Tutup katalog"
        >
          <Card padding="md" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Katalog algoritma VELA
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
                      ...(catalogQuery.data.tasks ?? []).map((t) => ({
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

      {/* Footer langkah berikutnya */}
      <Card
        padding="md"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle"
      >
        <div>
          <p className="text-xs font-semibold text-fg">Langkah berikutnya</p>
          <p className="text-xs text-fg-2 mt-0.5">
            Cari referensi paper terkait metode yang kamu pilih atau langsung susun laporan akhir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/riset")}
          >
            Cari pustaka &amp; gap
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<ArrowRight size={14} />}
            onClick={() => navigate("/laporan")}
          >
            Susun laporan
          </Button>
        </div>
      </Card>

      {/* Dialog Detail Metode (dari Katalog / Rekomendasi) */}
      <Dialog
        open={detailMethodId !== null}
        onClose={() => setDetailMethodId(null)}
        title={detailCatalog?.name || detailRec?.method || "Detail metode ML"}
        description={detailCatalog?.category || detailRec?.category || undefined}
        size="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-fg-2 leading-relaxed">
            {detailCatalog?.description ||
              detailRec?.description ||
              "Penjelasan detail metode ini sedang dimuat dari katalog."}
          </p>

          {(detailCatalog?.suitable_tasks?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-fg">Cocok untuk tugas:</p>
              <div className="flex flex-wrap gap-1.5">
                {detailCatalog!.suitable_tasks.map((t) => (
                  <StatusBadge key={t} kind="info" label={t.replaceAll("_", " ")} />
                ))}
              </div>
            </div>
          )}

          {detailRec?.score !== undefined && (
            <ScoreBar
              label="Skor kecocokan pada dataset kamu"
              value={detailRec.score}
            />
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDetailMethodId(null)}
            >
              Tutup
            </Button>
            {sourceFile && detailMethodId && (
              <Button
                variant="primary"
                size="sm"
                icon={<Play size={12} />}
                disabled={!!jobId}
                onClick={() => {
                  const id = detailMethodId;
                  setDetailMethodId(null);
                  openEvalDialog(id);
                }}
              >
                Uji model ini
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      {/* Dialog Opsi Uji Model (Konfigurasi & Seleksi Fitur — setara ml_run_options_dialog.py) */}
      <Dialog
        open={evalDialogOpen}
        onClose={() => setEvalDialogOpen(false)}
        title="Uji model pada dataset aktif"
        description="Atur jenis tugas, kolom target, metode (maks. 5), serta pilih subset fitur prediktor sebelum melatih model."
        size="lg"
      >
        {(() => {
          const isUnsup =
            selectedTask === "clustering" ||
            selectedTask === "anomaly_detection";
          const allCols = analysis.column_names ?? [];
          const candidateFeatures = isUnsup
            ? allCols
            : allCols.filter((c) => c !== selectedTarget);
          const colMetaMap = new Map(
            (analysis.statistics ?? []).map((c) => [c.column, c])
          );
          const leakageSet = new Set(
            (readiness?.leakage?.items ?? []).map((i) => i.column)
          );
          const activeFeatureCount = selectedFeatures.filter((c) =>
            candidateFeatures.includes(c)
          ).length;

          return (
            <div className="space-y-4">
              {/* Tab Dialog */}
              <div
                className="inline-flex items-center bg-subtle border border-line p-1 text-xs"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <button
                  type="button"
                  onClick={() => setEvalDialogTab("config")}
                  className={[
                    "inline-flex items-center gap-1.5 px-3 py-1 font-medium cursor-pointer transition-colors",
                    evalDialogTab === "config"
                      ? "bg-surface text-fg border border-line font-semibold"
                      : "text-muted hover:text-fg border border-transparent",
                  ].join(" ")}
                  style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                >
                  <SlidersHorizontal size={12} />
                  Konfigurasi &amp; Algoritma
                </button>
                <button
                  type="button"
                  onClick={() => setEvalDialogTab("features")}
                  className={[
                    "inline-flex items-center gap-1.5 px-3 py-1 font-medium cursor-pointer transition-colors",
                    evalDialogTab === "features"
                      ? "bg-surface text-fg border border-line font-semibold"
                      : "text-muted hover:text-fg border border-transparent",
                  ].join(" ")}
                  style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                >
                  <Table2 size={12} />
                  Seleksi Fitur ({activeFeatureCount}/{candidateFeatures.length})
                </button>
              </div>

              {evalDialogTab === "config" ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      label="Jenis tugas ML"
                      value={selectedTask}
                      onChange={(e) => setSelectedTask(e.target.value)}
                      options={[
                        {
                          value: "binary_classification",
                          label: "Klasifikasi biner",
                        },
                        {
                          value: "multiclass_classification",
                          label: "Klasifikasi multi-kelas",
                        },
                        { value: "regression", label: "Regresi" },
                        {
                          value: "clustering",
                          label: "Clustering (tanpa target)",
                        },
                        {
                          value: "anomaly_detection",
                          label: "Deteksi anomali (tanpa target)",
                        },
                      ]}
                    />

                    {!isUnsup && (
                      <Select
                        label="Kolom target"
                        value={selectedTarget}
                        onChange={(e) => {
                          const nextTarget = e.target.value;
                          setSelectedTarget(nextTarget);
                          setSelectedFeatures((prev) =>
                            prev.filter((c) => c !== nextTarget)
                          );
                        }}
                        options={allCols.map((c) => ({
                          value: c,
                          label: c,
                        }))}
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
                        { value: "0.2", label: "20% (standar)" },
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
                        { value: "5", label: "5-Fold (standar)" },
                        { value: "10", label: "10-Fold" },
                      ]}
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-fg">
                      Pilih metode ({selectedMethods.length}/5 dipilih, kosongkan
                      untuk otomatis)
                    </p>
                    <div
                      className="max-h-44 overflow-y-auto border border-line p-3 space-y-2 bg-subtle"
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      {recommendations.map((rec) => {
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
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-fg-2">
                      Hapus centang pada kolom ID, nama unik, atau fitur yang
                      berpotensi menyebabkan <em>data leakage</em>.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedFeatures(candidateFeatures)}
                      >
                        Pilih semua
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const numericOnly = candidateFeatures.filter(
                            (col) => {
                              const dt = (
                                colMetaMap.get(col)?.dtype ?? ""
                              ).toLowerCase();
                              return (
                                dt.includes("int") ||
                                dt.includes("float") ||
                                dt.includes("num") ||
                                dt.includes("double")
                              );
                            }
                          );
                          setSelectedFeatures(numericOnly);
                        }}
                      >
                        Hanya numerik
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const cleaned = candidateFeatures.filter((col) => {
                            if (leakageSet.has(col)) return false;
                            if (/^(id|unnamed|index|no)$/i.test(col))
                              return false;
                            if (/_id$/i.test(col)) return false;
                            return true;
                          });
                          setSelectedFeatures(cleaned);
                        }}
                      >
                        Singkirkan ID/Bocor
                      </Button>
                    </div>
                  </div>

                  <div
                    className="max-h-60 overflow-y-auto border border-line divide-y divide-line bg-surface"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {candidateFeatures.map((col) => {
                      const meta = colMetaMap.get(col);
                      const checked = selectedFeatures.includes(col);
                      const isLeaky =
                        leakageSet.has(col) ||
                        /^(id|unnamed|index)$/i.test(col) ||
                        /_id$/i.test(col);
                      return (
                        <div
                          key={col}
                          className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-subtle/40"
                        >
                          <Checkbox
                            label={col}
                            checked={checked}
                            onChange={(e) =>
                              setSelectedFeatures((prev) =>
                                e.target.checked
                                  ? [...prev, col]
                                  : prev.filter((c) => c !== col)
                              )
                            }
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isLeaky && (
                              <StatusBadge
                                kind="warning"
                                label="Potensi ID/Bocor"
                              />
                            )}
                            {meta && (
                              <span className="px-1.5 py-0.5 text-[10px] font-mono bg-subtle border border-line text-muted">
                                {meta.dtype}
                                {meta.missing_percentage > 0
                                  ? ` · ${formatNumber(meta.missing_percentage, 0)}% kosong`
                                  : ""}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {evalError && <p className="text-xs text-critical">{evalError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                <span className="text-[11px] text-muted tabular-nums">
                  {activeFeatureCount} dari {candidateFeatures.length} fitur
                  aktif
                </span>
                <div className="flex items-center gap-2">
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
                    Mulai uji model
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
      </Dialog>
    </div>
  );
}
