import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, HardDrive, Info, Lightbulb, Trash2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import Metric from "../../components/ui/Metric";
import { GLOSSARY } from "../../content/glossary";
import { clearAllLocalData, localDb, useLiveQuery } from "../../lib/local/db";
import { useUiStore } from "../../lib/store/useUiStore";

/** Halaman Tentang DORA, Glosarium Istilah, dan Pengaturan Penyimpanan Lokal — patuh design.md §8.12 */
export default function About() {
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);
  const [glossarySearch, setGlossarySearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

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
    addToast("Seluruh workspace dan riwayat versi lokal telah dihapus.", "info");
  };

  return (
    <div className="space-y-10">
      <PageHeader
        overline="Informasi"
        title="Tentang DORA"
        lead="Data Overview & Research Assistant — aplikasi eksplorasi dataset, pemodelan machine learning, dan penelusuran literatur akademik yang mudah dipahami."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <Info size={16} className="text-fg" />
            <h2 className="text-base font-semibold text-fg">Identitas & tim</h2>
          </div>
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-xs">
            <dt className="text-muted">Versi Web</dt>
            <dd className="text-fg font-semibold">7.0.0</dd>
            <dt className="text-muted">Author</dt>
            <dd className="text-fg font-medium">Abdul Muhis (Metriks Studio)</dd>
            <dt className="text-muted">Tim Desain & Web</dt>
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
              <HardDrive size={16} className="text-fg" />
              <h2 className="text-base font-semibold text-fg">
                Penyimpanan lokal browser
              </h2>
            </div>
            <p className="text-xs text-fg-2 leading-relaxed">
              Tersimpan di browser ini. Workspace Editor Analisis, Node Editor, dan riwayat dataset bersih disimpan lokal di IndexedDB tanpa login. Menghapus data browser akan menghapus seluruh data ini.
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
              <BookOpen size={16} className="text-fg" />
              <h2 className="text-lg font-bold text-fg">Glosarium istilah data</h2>
            </div>
            <p className="text-xs text-fg-2">
              Penjelasan singkat istilah statistik, machine learning, dan riset akademik dilengkapi contoh sehari-hari.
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
              className="space-y-2.5 scroll-mt-20"
            >
              <h3 className="text-sm font-semibold text-fg">{item.term}</h3>
              <p className="text-xs text-fg-2 leading-relaxed">
                {item.definition}
              </p>
              {item.example && (
                <div
                  className="flex items-start gap-2 bg-subtle border border-line px-2.5 py-2 text-[11px] text-fg-2 leading-relaxed"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Lightbulb size={13} className="text-muted shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-fg">Contoh:</strong> {item.example}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-muted leading-relaxed">
                <span className="font-semibold text-fg-2">Kenapa penting: </span>
                {item.why}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <Card
        padding="md"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle"
      >
        <div>
          <p className="text-xs font-semibold text-fg">Siap menganalisis data?</p>
          <p className="text-xs text-fg-2 mt-0.5">
            Kembali ke halaman Overview untuk mengunggah file CSV atau mencoba data contoh.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={<ArrowRight size={14} />}
          onClick={() => navigate("/")}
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
    </div>
  );
}
