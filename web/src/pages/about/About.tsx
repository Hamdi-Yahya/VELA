import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Film,
  HardDrive,
  Info,
  Layers,
  Lightbulb,
  Trash2,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import Metric from "../../components/ui/Metric";
import StatusBadge from "../../components/ui/StatusBadge";
import { GLOSSARY } from "../../content/glossary";
import { clearAllLocalData, localDb, useLiveQuery } from "../../lib/local/db";
import { useUiStore } from "../../lib/store/useUiStore";
import CinematicCreditsModal from "./CinematicCreditsModal";

/** Halaman Tentang VELA, Filosofi Brand, Glosarium Istilah, & Penyimpanan Lokal */
export default function About() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const startTour = useUiStore((s) => s.startTour);
  const [glossarySearch, setGlossarySearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  const wsCount = useLiveQuery(() => localDb.workspaces.count(), [], 0);
  const verCount = useLiveQuery(() => localDb.datasetVersions.count(), [], 0);

  const glossaryItems = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    return Object.values(GLOSSARY).filter(
      (g) =>
        !q ||
        g.term.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        (g.example?.toLowerCase().includes(q) ?? false)
    );
  }, [glossarySearch]);

  const handleClearLocal = async () => {
    await clearAllLocalData();
    setConfirmClear(false);
    addToast(
      "Seluruh workspace dan riwayat versi lokal telah dihapus.",
      "info"
    );
  };

  return (
    <div className="space-y-9 vela-panel-enter">
      <PageHeader
        overline="Identitas & Filosofi"
        compass="empiris"
        title="Tentang VELA"
        lead="Visual Exploration & Literature Assistant — platform riset SaaS modern yang menyatukan eksplorasi data empiris, pemodelan machine learning berbasis visual, dan navigasi literatur akademik."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Film size={13} strokeWidth={1.6} />}
              onClick={() => setCreditsOpen(true)}
            >
              Kredit Sinematik
            </Button>
            <Button
              variant="empiris"
              size="sm"
              icon={<Compass size={13} strokeWidth={1.6} />}
              onClick={() => {
                navigate("/workspace");
                startTour();
              }}
            >
              Ulangi Tur Panduan
            </Button>
          </div>
        }
      />

      {/* Showcase Brand & Filosofi Logo VELA */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-stretch">
        <div
          className="relative overflow-hidden flex flex-col items-center justify-center p-7 border border-line text-center"
          style={{
            backgroundColor: "#080a12",
            borderRadius: "var(--radius-lg)",
            boxShadow:
              "inset 0 1px 0 rgba(255, 255, 255, 0.08), var(--card-shadow)",
          }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-empiris-vivid opacity-90"
          />
          <img
            src="/vela-brand-dark.png"
            alt="Logo VELA — Visual Exploration & Literature Assistant"
            className="w-48 h-48 object-contain"
          />
          <p className="text-xs text-slate-400 mt-2 tracking-wide">
            Visual Exploration &amp; Literature Assistant
          </p>
        </div>

        <Card padding="lg" className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="vela-heading text-base font-semibold text-fg">
                Filosofi Brand &amp; Logo VELA
              </h2>
              <div className="flex items-center gap-1.5">
                <StatusBadge kind="empiris" label="Eksplorasi Empiris" />
                <StatusBadge kind="literatur" label="Eksplorasi Literatur" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div
                className="p-4 bg-subtle/60 border border-line space-y-2"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-empiris">
                  <Compass size={15} strokeWidth={1.75} />
                  Bentuk Layar Terkembang (Sail / Ribbon)
                </div>
                <p className="text-xs text-fg-2 leading-relaxed">
                  Terinspirasi dari rasi bintang{" "}
                  <strong className="text-fg">Vela</strong> (layar kapal) yang
                  menjadi penunjuk arah navigasi. Dua bidang berpadu pada logo
                  melambangkan dua kompas utama dalam riset:{" "}
                  <strong className="text-empiris">Eksplorasi Empiris</strong>{" "}
                  (olah data &amp; vision intelligence) serta{" "}
                  <strong className="text-literatur">
                    Eksplorasi Literatur
                  </strong>{" "}
                  (pencarian jurnal &amp; verifikasi SINTA/Scopus).
                </p>
              </div>

              <div
                className="p-4 bg-subtle/60 border border-line space-y-2"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-literatur">
                  <Layers size={15} strokeWidth={1.75} />
                  Sudut Melengkung Presisi
                </div>
                <p className="text-xs text-fg-2 leading-relaxed">
                  Menandakan pendekatan analisis yang presisi secara metodologis
                  namun tetap ramah pengguna (<em>user-centric</em>) —
                  menjembatani kerumitan algoritma <em>node-based</em> machine
                  learning dengan antarmuka visual yang jernih dan intuitif.
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-muted border-t border-line pt-3">
            Dirancang dengan karakter SaaS global: elegan, <em>tech-forward</em>
            , dan transparan terhadap batasan maupun asumsi statistik.
          </p>
        </Card>
      </div>

      {/* Identitas Tim & Penyimpanan Lokal */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <Info size={16} className="text-empiris" />
            <h2 className="text-base font-semibold text-fg">
              Identitas &amp; Tim Pengembang
            </h2>
          </div>
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-xs">
            <dt className="text-muted">Platform</dt>
            <dd className="text-fg font-semibold">VELA Web v7.0</dd>
            <dt className="text-muted">Author</dt>
            <dd className="text-fg font-medium">Abdul Muhis (Metriks Studio)</dd>
            <dt className="text-muted">Tim Desain &amp; Web</dt>
            <dd className="text-fg-2 leading-relaxed">
              Lyra Anindita Ferani, Muchammad Soufwan Fauzi, Ahmad Turmudi,
              Muhammad Zaki Musyaffa
            </dd>
            <dt className="text-muted">Pembimbing</dt>
            <dd className="text-fg-2">Rohmad Abidin, M.Kom.</dd>
            <dt className="text-muted">Lisensi</dt>
            <dd className="text-fg-2">MIT License</dd>
          </dl>
        </Card>

        <Card padding="lg" className="space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive size={16} className="text-empiris" />
              <h2 className="text-base font-semibold text-fg">
                Penyimpanan lokal browser
              </h2>
            </div>
            <p className="text-xs text-fg-2 leading-relaxed">
              Workspace Editor Analisis, Node Editor, dan riwayat dataset bersih
              disimpan lokal di IndexedDB pada perangkat kamu tanpa perlu akun.
              Menghapus data situs browser akan mengosongkan ruang kerja ini.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <Metric value={wsCount} label="Workspace" />
              </div>
              <div
                className="p-3 bg-subtle border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <Metric value={verCount} label="Versi bersih" />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-line">
            <Button
              variant="danger-outline"
              size="sm"
              icon={<Trash2 size={13} />}
              onClick={() => setConfirmClear(true)}
            >
              Hapus semua data lokal
            </Button>
          </div>
        </Card>
      </div>

      {/* Glosarium Istilah */}
      <section id="glosarium" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-literatur" />
              <h2 className="text-lg font-bold text-fg">
                Glosarium istilah riset &amp; data
              </h2>
            </div>
            <p className="text-xs text-fg-2">
              Penjelasan ringkas istilah statistik, machine learning, dan
              publikasi akademik dilengkapi contoh praktis.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              placeholder="Cari istilah atau contoh…"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              aria-label="Cari istilah di glosarium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {glossaryItems.map((item) => (
            <Card
              key={item.id}
              id={`glosarium-${item.id}`}
              padding="md"
              interactive
              className="space-y-2.5 scroll-mt-20"
            >
              <h3 className="vela-heading text-sm font-semibold text-fg">{item.term}</h3>
              <p className="text-xs text-fg-2 leading-relaxed">
                {item.definition}
              </p>
              {item.example && (
                <div
                  className="flex items-start gap-2 bg-subtle border border-line px-2.5 py-2 text-[11px] text-fg-2 leading-relaxed"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Lightbulb
                    size={13}
                    className="text-literatur shrink-0 mt-0.5"
                  />
                  <span>
                    <strong className="text-fg">Contoh:</strong> {item.example}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-muted leading-relaxed">
                <span className="font-semibold text-fg-2">
                  Kenapa penting:{" "}
                </span>
                {item.why}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <Card
        padding="md"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle/70"
      >
        <div>
          <p className="text-xs font-semibold text-fg">
            Siap memulai eksplorasi riset?
          </p>
          <p className="text-xs text-fg-2 mt-0.5">
            Kembali ke halaman Overview untuk mengunggah file CSV, mencoba data
            contoh, atau menelusuri literatur.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={<ArrowRight size={14} />}
          onClick={() => navigate("/workspace")}
        >
          Ke Overview
        </Button>
      </Card>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => void handleClearLocal()}
        dangerous
        title="Hapus seluruh data lokal?"
        description="Semua notebook Editor Analisis, pipeline Node Editor, dan riwayat dataset bersih di browser ini akan terhapus permanen."
        confirmLabel="Ya, hapus semua"
      />

      <CinematicCreditsModal
        open={creditsOpen}
        onClose={() => setCreditsOpen(false)}
      />
    </div>
  );
}
