import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  FilePlus2,
  FlaskConical,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import StatusBadge from "../ui/StatusBadge";
import Tabs from "../ui/Tabs";
import { Input, Select } from "../ui/Input";
import {
  createBenchmarkVersion,
  deleteDkbDocument,
  fetchAiStudioOverview,
  fetchBackendAiModels,
  fetchDkbDocuments,
  reindexDkbDocument,
  searchDkbDocuments,
  uploadDkbDocument,
  validateFineTuneConfig,
  validateTdidJsonl,
  type AiStudioOverview,
  type DkbDocument,
  type DkbSearchHit,
} from "../../lib/api/ai";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatBytes, formatInt } from "../../lib/format";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

const SAMPLE_TDID_JSONL = JSON.stringify({
  id: "tdid-sample-001",
  category: "data_science",
  difficulty: "intermediate",
  instruction: "Jelaskan mengapa data leakage berbahaya pada validasi model ML.",
  response:
    "Data leakage membuat skor evaluasi tampak jauh lebih tinggi dari performa nyata karena informasi target atau distribusi data uji ikut bocor ke tahap pelatihan atau preprocessing.",
  verified: true,
});

const SAMPLE_TDEB_CASE = JSON.stringify(
  [
    {
      case_id: "tdeb-001",
      category: "data_science",
      prompt: "Apa perbedaan korelasi dan kausalitas dalam analisis data?",
      expected_answer:
        "Korelasi menunjukkan keterkaitan statistik antara dua variabel, tetapi tidak otomatis membuktikan sebab-akibat.",
      required_terms: ["korelasi", "sebab-akibat"],
    },
  ],
  null,
  2
);

/**
 * Studio AI Paritas Desktop (Tanya DORA Management):
 * - Knowledge Base (DKB) SQLite FTS5: unggah dokumen (.txt/.md/.html/.pdf/.docx), reindex, hapus, uji pencarian sitasi [S#].
 * - Model & Hardware Preflight: cek Ollama, daftar adapter LoRA, spesifikasi CPU/RAM/GPU/VRAM, validator LoRA/QLoRA.
 * - Dataset TDID & Benchmark TDEB: validasi JSONL TDID, buat versi benchmark TDEB, dan lihat ringkasan evaluasi + review.
 */
export default function AiStudioPanel() {
  const ollamaUrl = useUiStore((s) => s.ollamaUrl);
  const addToast = useUiStore((s) => s.addToast);

  const [subTab, setSubTab] = useState("dkb");
  const [loading, setLoading] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  // DKB state
  const [documents, setDocuments] = useState<DkbDocument[]>([]);
  const [totalChunks, setTotalChunks] = useState(0);
  const [categories, setCategories] = useState<string[]>([
    "data_science",
    "statistics",
    "machine_learning",
    "research_methods",
    "dora_docs",
  ]);
  const [docTitle, setDocTitle] = useState("");
  const [docAuthor, setDocAuthor] = useState("");
  const [docCategory, setDocCategory] = useState("data_science");
  const [docYear, setDocYear] = useState("2026");
  const [docDoi, setDocDoi] = useState("");
  const [docText, setDocText] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchingDkb, setSearchingDkb] = useState(false);
  const [searchHits, setSearchHits] = useState<DkbSearchHit[]>([]);

  // Overview & Models state
  const [overview, setOverview] = useState<AiStudioOverview | null>(null);
  const [ollamaInfo, setOllamaInfo] = useState<{
    available: boolean;
    base_url: string;
    detail: string;
    models: Array<{ name: string; size_bytes?: number; parameter_size?: string }>;
  } | null>(null);

  // Fine-tune validator state
  const [ftBaseModel, setFtBaseModel] = useState("Qwen/Qwen2.5-3B-Instruct");
  const [ftRank, setFtRank] = useState("16");
  const [ftEpochs, setFtEpochs] = useState("2");
  const [ftMethod, setFtMethod] = useState("qlora");
  const [ftValidation, setFtValidation] = useState<{
    valid: boolean;
    issues: string[];
  } | null>(null);
  const [validatingFt, setValidatingFt] = useState(false);

  // TDID & TDEB state
  const [tdidText, setTdidText] = useState(SAMPLE_TDID_JSONL);
  const [tdidResult, setTdidResult] = useState<{
    total_records: number;
    valid: boolean;
    issue_count: number;
    issues: Array<{ record_index?: number; field?: string; message?: string }>;
    duplicate_groups: number;
  } | null>(null);
  const [validatingTdid, setValidatingTdid] = useState(false);

  const [benchName, setBenchName] = useState("Benchmark VELA Dasar");
  const [benchCasesJson, setBenchCasesJson] = useState(SAMPLE_TDEB_CASE);
  const [savingBench, setSavingBench] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBackendError(null);
    try {
      const [dkbRes, ovRes, modelRes] = await Promise.all([
        fetchDkbDocuments(),
        fetchAiStudioOverview(ollamaUrl || undefined),
        fetchBackendAiModels(ollamaUrl || undefined),
      ]);
      setDocuments(dkbRes.documents);
      setTotalChunks(dkbRes.total_chunks);
      if (dkbRes.categories.length > 0) setCategories(dkbRes.categories);
      setOverview(ovRes);
      setOllamaInfo({
        available: modelRes.ollama.available,
        base_url: modelRes.ollama.base_url,
        detail: modelRes.ollama.detail,
        models: modelRes.ollama.models,
      });
    } catch (err) {
      setBackendError(
        err instanceof Error
          ? err.message
          : "Backend FastAPI Studio AI belum aktif."
      );
    } finally {
      setLoading(false);
    }
  }, [ollamaUrl]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setDocFile(file);
    if (file && !docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const handleUploadDkb = async () => {
    if (!docTitle.trim()) {
      addToast("Judul dokumen Knowledge Base wajib diisi.", "warning");
      return;
    }
    if (!docFile && !docText.trim()) {
      addToast("Pilih file dokumen atau tempel teks konten terlebih dahulu.", "warning");
      return;
    }
    setUploadingDoc(true);
    try {
      const filename =
        docFile?.name ||
        `${docTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
      const content_base64 = docFile ? await fileToBase64(docFile) : undefined;
      const yearNum = parseInt(docYear, 10);
      await uploadDkbDocument({
        filename,
        title: docTitle.trim(),
        author_or_org: docAuthor.trim() || "Tim Riset VELA",
        category: docCategory,
        publication_year: Number.isFinite(yearNum) ? yearNum : null,
        doi: docDoi.trim(),
        content_text: docFile ? undefined : docText.trim(),
        content_base64,
        verified: true,
      });
      setDocTitle("");
      setDocAuthor("");
      setDocDoi("");
      setDocText("");
      setDocFile(null);
      addToast("Dokumen berhasil diindeks ke Knowledge Base DKB.", "success");
      await loadAll();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal mengunggah dokumen DKB.",
        "error"
      );
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSearchDkb = async () => {
    if (!searchQuery.trim()) return;
    setSearchingDkb(true);
    try {
      const res = await searchDkbDocuments({ query: searchQuery.trim(), limit: 5 });
      setSearchHits(res.results);
      if (res.total_hits === 0) {
        addToast("Tidak ditemukan potongan DKB yang cocok.", "info");
      }
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal mencari di Knowledge Base.",
        "error"
      );
    } finally {
      setSearchingDkb(false);
    }
  };

  const handleReindexDoc = async (docId: string) => {
    try {
      await reindexDkbDocument(docId);
      addToast("Dokumen berhasil diindeks ulang.", "success");
      await loadAll();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal reindex dokumen.",
        "error"
      );
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await deleteDkbDocument(docId);
      addToast("Dokumen dihapus dari Knowledge Base DKB.", "info");
      await loadAll();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal menghapus dokumen.",
        "error"
      );
    }
  };

  const handleValidateFineTune = async () => {
    setValidatingFt(true);
    try {
      const res = await validateFineTuneConfig({
        base_model: ftBaseModel.trim(),
        method: ftMethod,
        lora_r: Number(ftRank) || 16,
        epochs: Number(ftEpochs) || 2,
      });
      setFtValidation({ valid: res.valid, issues: res.issues });
      addToast(
        res.valid
          ? "Konfigurasi LoRA/QLoRA valid."
          : `Ditemukan ${res.issues.length} catatan pada konfigurasi.`,
        res.valid ? "success" : "warning"
      );
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memvalidasi konfigurasi fine-tune.",
        "error"
      );
    } finally {
      setValidatingFt(false);
    }
  };

  const handleValidateTdid = async () => {
    setValidatingTdid(true);
    try {
      const res = await validateTdidJsonl(tdidText);
      setTdidResult(res);
      addToast(
        res.valid
          ? `Dataset TDID valid (${res.total_records} entri).`
          : `Ditemukan ${res.issue_count} masalah pada JSONL TDID.`,
        res.valid ? "success" : "warning"
      );
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memvalidasi dataset TDID.",
        "error"
      );
    } finally {
      setValidatingTdid(false);
    }
  };

  const handleCreateBenchmark = async () => {
    setSavingBench(true);
    try {
      const parsed = JSON.parse(benchCasesJson) as Array<Record<string, unknown>>;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error("Kasus benchmark harus berupa array JSON tidak kosong.");
      }
      const res = await createBenchmarkVersion({
        name: benchName.trim() || "Benchmark TDEB",
        cases: parsed,
      });
      if (res.saved) {
        addToast("Versi benchmark TDEB berhasil disimpan.", "success");
        await loadAll();
      } else {
        addToast(
          `Validasi TDEB gagal (${res.issues?.length ?? 0} catatan).`,
          "warning"
        );
      }
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal membuat versi benchmark TDEB.",
        "error"
      );
    } finally {
      setSavingBench(false);
    }
  };

  const dkbContent = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
              <FilePlus2 size={15} className="text-empiris" />
              Tambah Dokumen ke Knowledge Base (DKB)
            </h3>
            <StatusBadge
              kind="empiris"
              label={`${formatInt(documents.length)} dok · ${formatInt(totalChunks)} chunk`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Judul Dokumen"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Mis. Pedoman Evaluasi ML Klinis"
            />
            <Input
              label="Penulis / Institusi"
              value={docAuthor}
              onChange={(e) => setDocAuthor(e.target.value)}
              placeholder="Mis. Prof. Muis / Lab Riset"
            />
            <Select
              label="Kategori DKB"
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              options={categories.map((c) => ({ value: c, label: c }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Tahun"
                value={docYear}
                onChange={(e) => setDocYear(e.target.value)}
                placeholder="2026"
              />
              <Input
                label="DOI (opsional)"
                value={docDoi}
                onChange={(e) => setDocDoi(e.target.value)}
                placeholder="10.xxxx/..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-fg block">
              Unggah File (.txt, .md, .html, .pdf, .docx)
            </label>
            <input
              type="file"
              accept=".txt,.md,.markdown,.html,.htm,.pdf,.docx"
              onChange={handleFileChange}
              className="w-full text-xs text-fg-2 file:mr-3 file:py-1.5 file:px-3 file:border file:border-line file:bg-subtle file:text-fg file:rounded file:cursor-pointer"
            />
            {docFile && (
              <p className="text-[11.5px] text-empiris">
                File siap diindeks: {docFile.name} ({formatBytes(docFile.size)})
              </p>
            )}
          </div>

          {!docFile && (
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-fg block">
                Atau tempel teks referensi langsung
              </label>
              <textarea
                rows={4}
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                placeholder="Tempel ringkasan metodologi, definisi variabel, atau kutipan referensi ilmiah..."
                className="w-full border border-line bg-surface text-fg text-xs p-2.5 focus:outline-none focus:border-empiris-vivid"
                style={{ borderRadius: "var(--radius-sm)" }}
              />
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="empiris"
              size="sm"
              loading={uploadingDoc}
              icon={<Upload size={13} />}
              onClick={() => void handleUploadDkb()}
            >
              Indeks ke DKB
            </Button>
          </div>
        </Card>

        <Card padding="md" className="space-y-3.5">
          <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
            <Search size={15} className="text-literatur" />
            Uji Pencarian Semantik & Sitasi [S#] (FTS5)
          </h3>
          <p className="text-xs text-muted">
            Uji chunk yang akan diambil oleh mode <strong>Backend RAG + DKB</strong> di Tanya VELA sebelum dipakai dalam percakapan.
          </p>
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari konsep atau kata kunci di dokumen DKB..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSearchDkb();
                }}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={searchingDkb}
              icon={<Search size={13} />}
              onClick={() => void handleSearchDkb()}
            >
              Cari
            </Button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {searchHits.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">
                Belum ada hasil pencarian. Unggah dokumen atau masukkan kata kunci.
              </p>
            ) : (
              searchHits.map((hit) => (
                <div
                  key={`${hit.document_id}-${hit.chunk_id}`}
                  className="p-3 bg-subtle/60 border border-line space-y-1 text-xs"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-fg">
                      {hit.source_id} · {hit.title}
                    </span>
                    <StatusBadge kind="info" label={hit.category} />
                  </div>
                  <p className="text-[11px] text-muted">{hit.citation}</p>
                  <p className="text-fg-2 leading-relaxed">{hit.excerpt}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
            <Database size={15} className="text-empiris" />
            Daftar Dokumen Terindeks di Server DKB
          </h3>
          <Button
            variant="ghost"
            size="sm"
            loading={loading}
            icon={<RefreshCw size={12} />}
            onClick={() => void loadAll()}
          >
            Muat ulang
          </Button>
        </div>

        {documents.length === 0 ? (
          <p className="text-xs text-muted py-4 text-center">
            Belum ada dokumen yang diindeks di Knowledge Base DKB.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {documents.map((doc) => (
              <div
                key={doc.document_id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold text-fg truncate">{doc.title}</p>
                  <p className="text-muted text-[11.5px]">
                    {doc.author_or_org || "Tanpa penulis"} · {doc.category}
                    {doc.publication_year ? ` · ${doc.publication_year}` : ""} ·{" "}
                    {formatInt(doc.chunk_count)} chunk
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusBadge
                    kind={doc.status.toLowerCase() === "indexed" ? "good" : "warning"}
                    label={doc.status}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<RefreshCw size={12} />}
                    onClick={() => void handleReindexDoc(doc.document_id)}
                  >
                    Reindex
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={12} />}
                    onClick={() => void handleDeleteDoc(doc.document_id)}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  const hw = overview?.hardware;
  const modelsContent = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card padding="md" className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
            <Cpu size={15} className="text-empiris" />
            Hardware Preflight & Status Ollama
          </h3>
          <StatusBadge
            kind={ollamaInfo?.available ? "good" : "warning"}
            label={ollamaInfo?.available ? "Ollama Aktif" : "Ollama Offline"}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-subtle/60 border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
            <p className="text-muted">CPU Threads</p>
            <p className="text-sm font-semibold text-fg mt-0.5">
              {hw ? formatInt(hw.cpu_count) : "—"}
            </p>
          </div>
          <div className="p-3 bg-subtle/60 border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
            <p className="text-muted">RAM Tersedia / Total</p>
            <p className="text-sm font-semibold text-fg mt-0.5">
              {hw?.total_ram_bytes
                ? `${formatBytes(hw.available_ram_bytes ?? 0)} / ${formatBytes(hw.total_ram_bytes)}`
                : "—"}
            </p>
          </div>
          <div className="p-3 bg-subtle/60 border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
            <p className="text-muted">PyTorch & CUDA</p>
            <p className="text-sm font-semibold text-fg mt-0.5">
              {hw?.cuda_available
                ? `CUDA (${hw.cuda_device_name || "GPU"})`
                : hw?.torch_available
                  ? `CPU (${hw.torch_version || "PyTorch"})`
                  : "Belum terpasang"}
            </p>
          </div>
          <div className="p-3 bg-subtle/60 border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
            <p className="text-muted">Adapter LoRA Terkelola</p>
            <p className="text-sm font-semibold text-fg mt-0.5">
              {formatInt(overview?.models.adapter_count ?? 0)} adapter
            </p>
          </div>
        </div>

        <div className="space-y-1.5 text-xs">
          <p className="font-semibold text-fg">Model Ollama Terdeteksi ({ollamaInfo?.base_url || ollamaUrl})</p>
          {ollamaInfo?.models?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {ollamaInfo.models.map((m) => (
                <StatusBadge key={m.name} kind="info" label={m.name} />
              ))}
            </div>
          ) : (
            <p className="text-muted">
              {ollamaInfo?.detail || "Ollama tidak aktif; mode Backend RAG otomatis memakai jawaban DKB + lokal."}
            </p>
          )}
        </div>
      </Card>

      <Card padding="md" className="space-y-3.5">
        <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
          <Wrench size={15} className="text-literatur" />
          Validator Konfigurasi Fine-Tuning (LoRA / QLoRA)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Base Model HuggingFace"
            value={ftBaseModel}
            onChange={(e) => setFtBaseModel(e.target.value)}
          />
          <Select
            label="Metode Adapter"
            value={ftMethod}
            onChange={(e) => setFtMethod(e.target.value)}
            options={[
              { value: "qlora", label: "QLoRA (4-bit NF4)" },
              { value: "lora", label: "LoRA (FP16/BF16)" },
            ]}
          />
          <Input
            label="LoRA Rank (r)"
            type="number"
            value={ftRank}
            onChange={(e) => setFtRank(e.target.value)}
          />
          <Input
            label="Jumlah Epoch"
            type="number"
            value={ftEpochs}
            onChange={(e) => setFtEpochs(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          {ftValidation ? (
            <StatusBadge
              kind={ftValidation.valid ? "good" : "warning"}
              label={
                ftValidation.valid
                  ? "Konfigurasi Siap Latih"
                  : `${ftValidation.issues.length} Catatan`
              }
            />
          ) : (
            <span className="text-xs text-muted">
              Validasi parameter terhadap batas hardware perangkat.
            </span>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={validatingFt}
            icon={<CheckCircle2 size={13} />}
            onClick={() => void handleValidateFineTune()}
          >
            Validasi Preflight
          </Button>
        </div>

        {ftValidation && ftValidation.issues.length > 0 && (
          <ul className="list-disc pl-5 text-xs text-warning space-y-1">
            {ftValidation.issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );

  const benchmarkContent = (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
              <BookOpen size={15} className="text-empiris" />
              Validator Dataset Instruksi TDID (JSONL)
            </h3>
            {tdidResult && (
              <StatusBadge
                kind={tdidResult.valid ? "good" : "warning"}
                label={
                  tdidResult.valid
                    ? `Valid (${tdidResult.total_records} entri)`
                    : `${tdidResult.issue_count} isu`
                }
              />
            )}
          </div>
          <textarea
            rows={6}
            value={tdidText}
            onChange={(e) => setTdidText(e.target.value)}
            className="w-full font-mono text-[11.5px] border border-line bg-surface text-fg p-2.5 focus:outline-none focus:border-empiris-vivid"
            style={{ borderRadius: "var(--radius-sm)" }}
          />
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              loading={validatingTdid}
              icon={<CheckCircle2 size={13} />}
              onClick={() => void handleValidateTdid()}
            >
              Validasi JSONL TDID
            </Button>
          </div>
          {tdidResult && tdidResult.issues.length > 0 && (
            <div className="text-xs text-warning space-y-1 max-h-32 overflow-y-auto">
              {tdidResult.issues.slice(0, 6).map((i, idx) => (
                <p key={idx}>
                  Baris {(i.record_index ?? 0) + 1} ({i.field || "umum"}): {i.message}
                </p>
              ))}
            </div>
          )}
        </Card>

        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
              <FlaskConical size={15} className="text-literatur" />
              Buat Versi Benchmark Evaluasi TDEB
            </h3>
            <StatusBadge
              kind="info"
              label={`${formatInt(overview?.tdeb.version_count ?? 0)} versi`}
            />
          </div>
          <Input
            label="Nama Versi Benchmark"
            value={benchName}
            onChange={(e) => setBenchName(e.target.value)}
          />
          <textarea
            rows={5}
            value={benchCasesJson}
            onChange={(e) => setBenchCasesJson(e.target.value)}
            className="w-full font-mono text-[11.5px] border border-line bg-surface text-fg p-2.5 focus:outline-none focus:border-empiris-vivid"
            style={{ borderRadius: "var(--radius-sm)" }}
          />
          <div className="flex justify-end">
            <Button
              variant="empiris"
              size="sm"
              loading={savingBench}
              onClick={() => void handleCreateBenchmark()}
            >
              Simpan Versi TDEB
            </Button>
          </div>
        </Card>
      </div>

      <Card padding="md" className="space-y-3">
        <h3 className="text-sm font-semibold text-fg">
          Riwayat Benchmark TDEB & Ringkasan Review Manual
        </h3>
        {!overview?.tdeb.runs.length ? (
          <p className="text-xs text-muted">
            Belum ada run evaluasi TDEB tersimpan. Versi tersedia:{" "}
            {overview?.tdeb.versions.map((v) => `${v.name} (${v.case_count} kasus)`).join(", ") || "belum ada"}.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {overview.tdeb.runs.map((run) => (
              <div
                key={run.run_id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-fg">
                    {run.target_name} · {run.model_name}
                  </p>
                  <p className="text-muted text-[11.5px]">
                    Mode {run.mode} · {formatInt(run.case_count)} kasus ·{" "}
                    {run.review_summary
                      ? `Review: ${JSON.stringify(run.review_summary)}`
                      : "Belum direview manual"}
                  </p>
                </div>
                <StatusBadge
                  kind={run.status === "completed" ? "good" : "info"}
                  label={run.status}
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );

  return (
    <div className="space-y-4">
      {backendError && (
        <Card padding="sm" className="border-warning bg-warning-bg/30 text-xs text-fg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Server Backend AI belum merespons ({backendError}). Jalankan{" "}
              <code>uvicorn backend.web_api:app --reload</code> untuk mengaktifkan DKB RAG, Hardware Preflight, dan TDEB.
            </span>
            <Button size="sm" variant="secondary" onClick={() => void loadAll()}>
              Coba Lagi
            </Button>
          </div>
        </Card>
      )}

      <Tabs
        value={subTab}
        onValueChange={setSubTab}
        compass="empiris"
        items={[
          {
            value: "dkb",
            label: "Knowledge Base (DKB)",
            badge: documents.length,
            content: dkbContent,
          },
          {
            value: "models",
            label: "Model & Preflight",
            badge: ollamaInfo?.models.length ?? 0,
            content: modelsContent,
          },
          {
            value: "benchmark",
            label: "TDID & Benchmark TDEB",
            badge: overview?.tdeb.version_count ?? 0,
            content: benchmarkContent,
          },
        ]}
      />
    </div>
  );
}
