import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BarChart2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { useQuickClean } from "../../lib/hooks/useQuickClean";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { formatInt } from "../../lib/format";
import AnalysisNavigator, {
  VALID_TABS,
  resolvePillar,
  type TabKey,
} from "./AnalysisNavigator";
import HealthPillar from "./pillars/HealthPillar";
import ProfilePillar from "./pillars/ProfilePillar";
import VisualCorrelationPillar from "./pillars/VisualCorrelationPillar";
import InferentialPillar from "./pillars/InferentialPillar";

/** Halaman Analisis VELA — terstruktur dalam 4 Pilar Utama (Kesehatan, Profil, Visualisasi, & Uji Hipotesis) */
export default function Analysis() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const { runQuickClean, isCleaning, cleaningStrategy, phase: cleanPhase } =
    useQuickClean();

  const [statSearch, setStatSearch] = useState("");
  const [confirmDropRows, setConfirmDropRows] = useState(false);

  const activeTab: TabKey = VALID_TABS.includes(tab as TabKey)
    ? (tab as TabKey)
    : "diagnosis";
  const activePillar = resolvePillar(activeTab);

  const numericColumns = useMemo(() => {
    if (!analysis) return [];
    return analysis.statistics
      .filter((s) => s.mean !== undefined && s.mean !== null)
      .map((s) => s.column);
  }, [analysis]);

  const categoricalColumns = useMemo(() => {
    if (!analysis) return [];
    return analysis.statistics
      .filter((s) => s.mean === undefined || s.mean === null)
      .map((s) => s.column);
  }, [analysis]);

  if (!analysis) {
    return (
      <div className="space-y-6 vela-panel-enter">
        <PageHeader
          overline="Eksplorasi Empiris"
          compass="empiris"
          title="Analisis & Visualisasi Data"
          lead="Audit kesehatan data 4 pilar, profil statistik, eksplorasi 10 jenis grafik, korelasi, dan 16 uji hipotesis inferensial."
        />
        <EmptyState
          icon={<BarChart2 size={28} />}
          title="Belum ada dataset aktif"
          description="Unggah dataset CSV di halaman Overview untuk membuka empat pilar analisis dan visualisasi VELA."
          action={{ label: "Ke Overview", onClick: () => navigate("/workspace") }}
        />
      </div>
    );
  }

  const counts = {
    qualityFindings: analysis.quality.length,
    missingCols: analysis.missing_values.filter((m) => m.missing_count > 0)
      .length,
    duplicateRows: analysis.duplicates.duplicate_count,
    outlierCols: analysis.outliers.filter((o) => o.outlier_count > 0).length,
    totalCols: analysis.profile.columns,
  };

  return (
    <div className="space-y-6 vela-panel-enter">
      <PageHeader
        overline="Eksplorasi Empiris · Analisis"
        compass="empiris"
        title="Analisis & Visualisasi Data"
        lead={`Audit kesehatan data, sebaran nilai, eksplorasi grafik, dan uji hipotesis statistik untuk ${analysis.filename}.`}
        meta={`${formatInt(analysis.limits.rows_total)} baris · ${formatInt(analysis.limits.columns_analyzed)} dari ${formatInt(analysis.limits.columns_total)} kolom dianalisis`}
      />

      {analysis.limits.truncated && (
        <Card padding="sm" className="text-xs text-fg-2 bg-subtle/70">
          Dataset memiliki {formatInt(analysis.limits.columns_total)} kolom. VELA
          menganalisis {formatInt(analysis.limits.columns_analyzed)} kolom
          pertama dan korelasi memakai maksimal 24 kolom numerik.
        </Card>
      )}

      <AnalysisNavigator
        activeTab={activeTab}
        onSelectTab={(next) => navigate(`/analisis/${next}`)}
        counts={counts}
      />

      <div className="pt-1">
        {activePillar === "health" && (
          <HealthPillar
            activeTab={
              activeTab as "diagnosis" | "kosong" | "duplikat" | "outlier"
            }
            analysis={analysis}
            sourceFile={sourceFile}
            isCleaning={isCleaning}
            cleaningStrategy={cleaningStrategy}
            cleanPhase={cleanPhase}
            onRunQuickClean={runQuickClean}
            onRequestDropRows={() => setConfirmDropRows(true)}
            onJumpToColumnStat={(col) => {
              setStatSearch(col);
              navigate("/analisis/statistik");
            }}
          />
        )}

        {activePillar === "profile" && (
          <ProfilePillar
            activeTab={activeTab as "statistik" | "distribusi" | "fingerprint"}
            analysis={analysis}
            statSearch={statSearch}
            onStatSearchChange={setStatSearch}
          />
        )}

        {activePillar === "visual" && (
          <VisualCorrelationPillar
            activeTab={activeTab as "visualisasi" | "korelasi"}
            analysis={analysis}
            sourceFile={sourceFile}
            numericColumns={numericColumns}
            categoricalColumns={categoricalColumns}
          />
        )}

        {activePillar === "inferential" && (
          <InferentialPillar
            analysis={analysis}
            sourceFile={sourceFile}
            numericColumns={numericColumns}
            categoricalColumns={categoricalColumns}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-line">
        <p className="text-[13px] text-muted">
          Langkah berikutnya setelah meninjau kualitas dan pola data:
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/dataset")}
          >
            Bersihkan di Dataset →
          </Button>
          <Button
            variant="empiris"
            size="sm"
            onClick={() => navigate("/ml")}
          >
            Lanjut ke ML Intelligence →
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDropRows}
        onClose={() => setConfirmDropRows(false)}
        onConfirm={() => {
          setConfirmDropRows(false);
          void runQuickClean("drop_rows");
        }}
        dangerous
        title="Hapus baris yang ada nilai kosongnya?"
        description={`Tindakan ini akan menghapus baris yang memiliki nilai kosong (${formatInt(analysis.profile.missing_values)} sel kosong terdeteksi). Data asli kamu tidak berubah.`}
        confirmLabel="Ya, hapus baris kosong"
      />
    </div>
  );
}
