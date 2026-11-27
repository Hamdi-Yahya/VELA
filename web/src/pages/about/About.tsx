import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { ConfirmDialog } from "../../components/ui/Dialog";
import { GLOSSARY } from "../../content/glossary";
import { clearAllLocalData, localDb, useLiveQuery } from "../../lib/local/db";
import { useUiStore } from "../../lib/store/useUiStore";

/** Halaman Tentang DORA, Glosarium Istilah, dan Pengaturan Penyimpanan Lokal */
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
        g.definition.toLowerCase().includes(q)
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
        overline="Lainnya"
        title="Tentang DORA"
        lead="Data Overview & Research Assistant — asisten eksplorasi dataset, pemodelan machine learning, dan penelusuran literatur akademik."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-3">
          <h2 className="text-base font-semibold text-fg">Identitas & Tim</h2>
          <dl className="grid grid-cols-[130px_1fr] gap-y-2 text-xs">
            <dt className="text-muted">Versi Web</dt>
            <dd className="text-fg font-medium">7.0.0 (beta)</dd>
            <dt className="text-muted">Author</dt>
            <dd className="text-fg">Abdul Muhis (Metriks Studio)</dd>
            <dt className="text-muted">Tim Desain & Web</dt>
            <dd className="text-fg-2">Lyra Anindita Ferani, Muchammad Soufwan Fauzi, Ahmad Turmudi, Muhammad Zaki Musyaffa</dd>
            <dt className="text-muted">Pembimbing</dt>
            <dd className="text-fg-2">Rohmad Abidin, M.Kom.</dd>
            <dt className="text-muted">Lisensi</dt>
            <dd className="text-fg-2">MIT License</dd>
          </dl>
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold text-fg">Penyimpanan Lokal Browser</h2>
          <p className="text-xs text-fg-2 leading-relaxed">
            Workspace Editor Analisis, Node Editor, dan riwayat dataset bersih disimpan secara lokal di IndexedDB perangkat kamu tanpa login atau server cloud.
          </p>
          <div className="flex gap-6 text-xs tabular-nums">
            <div>
              <p className="text-muted">Workspace tersimpan</p>
              <p className="text-lg font-semibold text-fg">{wsCount}</p>
            </div>
            <div>
              <p className="text-muted">Versi dataset bersih</p>
              <p className="text-lg font-semibold text-fg">{verCount}</p>
            </div>
          </div>
          <div>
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

      {/* Glosarium */}
      <section id="glosarium" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-fg">Glosarium Istilah</h2>
            <p className="text-xs text-fg-2 mt-0.5">
              Penjelasan singkat istilah statistik, machine learning, dan riset akademik dalam bahasa sehari-hari.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              placeholder="Cari istilah…"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              aria-label="Cari istilah di glosarium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {glossaryItems.map((item) => (
            <Card key={item.id} id={`glosarium-${item.id}`} padding="md" className="space-y-1.5">
              <h3 className="text-sm font-semibold text-fg">{item.term}</h3>
              <p className="text-xs text-fg-2 leading-relaxed">{item.definition}</p>
              <p className="text-xs text-muted leading-relaxed">
                <span className="font-medium text-fg-2">Kenapa penting: </span>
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
