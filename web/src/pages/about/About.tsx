import { useMemo, useState } from "react";
import { BookOpen, HardDrive, Lightbulb, Sparkles, Trash2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import Metric from "../../components/ui/Metric";
import { GLOSSARY } from "../../content/glossary";
import { clearAllLocalData, localDb, useLiveQuery } from "../../lib/local/db";
import { useUiStore } from "../../lib/store/useUiStore";

/** Halaman Tentang DORA, Glosarium Istilah Interaktif, dan Pengaturan Penyimpanan Lokal */
export default function About() {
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
        overline="Informasi & Panduan"
        title="Tentang DORA Studio"
        lead="Data Overview & Research Assistant — studio eksplorasi dataset, pemodelan machine learning, dan penelusuran literatur akademik ramah awam."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg" tone="accent" className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-accent" />
            <h2 className="text-base font-semibold text-fg">Identitas & Tim</h2>
          </div>
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-xs">
            <dt className="text-muted">Versi Web</dt>
            <dd className="text-fg font-semibold">7.0.0 Studio</dd>
            <dt className="text-muted">Author</dt>
            <dd className="text-fg font-medium">Abdul Muhis (Metriks Studio)</dd>
            <dt className="text-muted">Tim Desain & Web</dt>
            <dd className="text-fg-2 leading-relaxed">
              Lyra Anindita Ferani, Muchammad Soufwan Fauzi, Ahmad Turmudi, Muhammad Zaki Musyaffa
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
              <HardDrive size={16} className="text-accent" />
              <h2 className="text-base font-semibold text-fg">
                Penyimpanan Lokal Browser
              </h2>
            </div>
            <p className="text-xs text-fg-2 leading-relaxed">
              Workspace Editor Analisis, Node Editor, dan timeline riwayat dataset bersih disimpan lokal di IndexedDB perangkat kamu tanpa login atau server cloud.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div
                className="p-3 bg-subtle/65 border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <Metric value={wsCount} label="Workspace" />
              </div>
              <div
                className="p-3 bg-subtle/65 border border-line"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <Metric value={verCount} label="Versi Bersih" />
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
              Hapus Semua Data Lokal
            </Button>
          </div>
        </Card>
      </div>

      {/* Glosarium Interaktif */}
      <section id="glosarium" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-accent" />
              <h2 className="text-lg font-bold text-fg">Glosarium Istilah Data</h2>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
          {glossaryItems.map((item) => (
            <Card
              key={item.id}
              id={`glosarium-${item.id}`}
              padding="md"
              interactive
              className="space-y-2.5 scroll-mt-20"
            >
              <h3 className="text-sm font-bold text-fg">{item.term}</h3>
              <p className="text-xs text-fg-2 leading-relaxed">
                {item.definition}
              </p>
              {item.example && (
                <div
                  className="flex items-start gap-2 bg-subtle/75 border border-line px-2.5 py-2 text-[11px] text-fg-2 leading-relaxed"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <Lightbulb size={13} className="text-warning shrink-0 mt-0.5" />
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

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => void handleClearLocal()}
        dangerous
        title="Hapus seluruh data lokal?"
        description="Semua notebook Editor Analisis, pipeline Node Editor, dan riwayat dataset bersih di browser ini akan terhapus permanen."
        confirmLabel="Ya, Hapus Semua"
      />
    </div>
  );
}
