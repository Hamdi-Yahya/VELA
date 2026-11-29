import { useState } from "react";
import { Check, Copy, FileText, Sparkles } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Disclosure from "../../components/ui/Disclosure";
import Tabs from "../../components/ui/Tabs";
import TanyaVelaWorkspace from "../../components/domain/TanyaVelaWorkspace";
import AiStudioPanel from "../../components/domain/AiStudioPanel";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { generateAcademicDatasetNarrative } from "../../lib/academicExplainer";

/** Halaman penuh Tanya VELA + Studio AI (DKB, Model, TDID & TDEB) + Narasi Akademik 6 Paragraf */
export default function TanyaVela() {
  const analysis = useDatasetStore((s) => s.analysis);
  const [copiedNarrative, setCopiedNarrative] = useState(false);
  const [activeTab, setActiveTab] = useState("chat");

  const academicParagraphs = analysis
    ? generateAcademicDatasetNarrative(analysis)
    : [];

  const copyNarrative = () => {
    if (!academicParagraphs.length) return;
    void navigator.clipboard?.writeText(academicParagraphs.join("\n\n"));
    setCopiedNarrative(true);
    setTimeout(() => setCopiedNarrative(false), 1600);
  };

  return (
    <div className="space-y-6 vela-panel-enter">
      <PageHeader
        overline="Kompas Utama · Asisten Riset AI & Studio RAG"
        compass="empiris"
        title="Tanya VELA"
        lead="Diskusikan temuan dataset, interpretasi statistik, rekomendasi model ML, research gap, serta kelola Knowledge Base DKB, model Ollama/LoRA, dan benchmark TDEB."
      />

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        compass="empiris"
        items={[
          {
            value: "chat",
            label: "Chat Tanya VELA",
            content: (
              <div className="space-y-6">
                {analysis && (
                  <Card padding="md" tone="empiris" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-empiris" />
                        <span className="text-xs font-semibold text-fg">
                          Sintesis Narasi Akademik Otomatis ({analysis.filename})
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={
                          copiedNarrative ? (
                            <Check size={12} className="text-good" />
                          ) : (
                            <Copy size={12} />
                          )
                        }
                        onClick={copyNarrative}
                      >
                        {copiedNarrative
                          ? "Narasi tersalin"
                          : "Salin 6 paragraf akademik"}
                      </Button>
                    </div>

                    <Disclosure
                      expandLabel="Buka draf interpretasi metodologis 6 paragraf (siap kutip ke laporan/bab analisis)"
                      collapseLabel="Sembunyikan draf narasi akademik"
                    >
                      <div
                        className="p-4 bg-subtle/60 border border-line space-y-3 text-[13px] text-fg-2 leading-relaxed"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        {academicParagraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    </Disclosure>
                  </Card>
                )}

                <TanyaVelaWorkspace />

                <p className="text-xs text-muted flex flex-wrap items-center gap-1.5">
                  <Sparkles size={12} className="text-empiris shrink-0" />
                  <span>
                    Pintasan cepat: buka panel samping Tanya VELA dari halaman mana pun dengan menekan
                  </span>
                  <kbd className="vela-kbd">Ctrl + J</kbd>
                </p>
              </div>
            ),
          },
          {
            value: "studio",
            label: "Studio AI · DKB, Model & Benchmark",
            content: <AiStudioPanel />,
          },
        ]}
      />
    </div>
  );
}
