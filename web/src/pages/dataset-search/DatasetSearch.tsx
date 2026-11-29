import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Search, Download, ThumbsUp } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Checkbox, Input } from "../../components/ui/Input";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonCard } from "../../components/ui/Skeleton";
import StatusBadge from "../../components/ui/StatusBadge";
import { searchDatasets } from "../../lib/api/datasets";
import { formatInt } from "../../lib/format";

const ALL_SOURCES = [
  { id: "huggingface", label: "Hugging Face", desc: "Dataset ML & NLP terbuka" },
  { id: "kaggle", label: "Kaggle", desc: "Dataset tabular & kompetisi" },
  { id: "zenodo", label: "Zenodo", desc: "Repositori riset akademik" },
  { id: "openml", label: "OpenML", desc: "Benchmark machine learning" },
];

const SUGGESTIONS = [
  "harga rumah",
  "diabetes",
  "sentimen ulasan",
  "kualitas air",
  "kredit",
];

/** Halaman Cari Dataset sesuai design.md §8.2 */
export default function DatasetSearch() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const initialSources = (
    searchParams.get("sources") ?? ALL_SOURCES.map((s) => s.id).join(",")
  )
    .split(",")
    .filter(Boolean);

  const [draftQuery, setDraftQuery] = useState(initialQuery);
  const [selectedSources, setSelectedSources] = useState<string[]>(
    initialSources.length ? initialSources : ALL_SOURCES.map((s) => s.id)
  );

  const activeQuery = searchParams.get("q") ?? "";
  const activeSources = (
    searchParams.get("sources") ?? ALL_SOURCES.map((s) => s.id).join(",")
  )
    .split(",")
    .filter(Boolean);

  const query = useQuery({
    queryKey: ["dataset-search", activeQuery, activeSources.join(",")],
    queryFn: () => searchDatasets(activeQuery, activeSources, 24),
    enabled: activeQuery.trim().length > 0 && activeSources.length > 0,
  });

  const submitSearch = (q: string, sources = selectedSources) => {
    const cleaned = q.trim();
    if (!cleaned || !sources.length) return;
    setDraftQuery(cleaned);
    setSearchParams({ q: cleaned, sources: sources.join(",") });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitSearch(draftQuery);
  };

  const toggleSource = (id: string) => {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Data"
        title="Di mana saya bisa mendapatkan data untuk topik saya?"
        lead="Cari dataset publik dari Hugging Face, Kaggle, Zenodo, dan OpenML dalam satu pencarian."
      />

      <Card padding="md" className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Contoh: diabetes, harga rumah, sentimen ulasan…"
              aria-label="Kata kunci pencarian dataset"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            icon={<Search size={14} strokeWidth={1.5} />}
            loading={query.isFetching}
            disabled={!draftQuery.trim() || selectedSources.length === 0}
          >
            Cari dataset
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-line">
          <div className="flex flex-wrap items-center gap-4">
            {ALL_SOURCES.map((src) => (
              <span key={src.id} title={src.desc}>
                <Checkbox
                  label={src.label}
                  checked={selectedSources.includes(src.id)}
                  onChange={() => toggleSource(src.id)}
                />
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted mr-1">Contoh:</span>
            {SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => submitSearch(chip)}
                className="px-2.5 py-1 text-xs border border-line bg-subtle text-fg-2 hover:text-fg hover:border-line-strong transition-colors duration-[120ms] ease-out cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {!activeQuery ? (
        <EmptyState
          icon={<Search size={24} strokeWidth={1.5} />}
          title="Masukkan topik penelitian kamu"
          description="Ketik kata kunci di atas atau klik salah satu contoh untuk mencari dataset publik."
        />
      ) : query.isLoading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Pencarian dataset gagal"
          reason={
            query.error instanceof Error
              ? query.error.message
              : "Terjadi gangguan koneksi ke server."
          }
          onRetry={() => query.refetch()}
        />
      ) : query.data && query.data.results.length === 0 ? (
        <EmptyState
          icon={<Search size={24} strokeWidth={1.5} />}
          title="Tidak ada dataset yang cocok"
          description={`Tidak ditemukan hasil untuk “${activeQuery}”. Coba kata kunci bahasa Inggris atau aktifkan semua sumber.`}
        />
      ) : query.data ? (
        <div className="space-y-4">
          <p className="text-[13px] text-fg-2">
            Menampilkan{" "}
            <strong className="text-fg tabular-nums">
              {formatInt(query.data.count)}
            </strong>{" "}
            dataset untuk <strong className="text-fg">“{query.data.query}”</strong>.
          </p>

          <div className="space-y-3">
            {query.data.results.map((item) => (
              <Card
                key={item.id}
                padding="md"
                interactive
                className="flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge kind="info" label={item.source} />
                    <h2 className="text-sm font-semibold text-fg break-words">
                      {item.name}
                    </h2>
                  </div>

                  {item.description && (
                    <p className="text-[13px] text-fg-2 leading-relaxed line-clamp-2 max-w-2xl">
                      {item.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    {item.downloads !== null && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Download size={12} strokeWidth={1.5} />{" "}
                        {formatInt(item.downloads)} unduhan
                      </span>
                    )}
                    {item.likes !== null && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <ThumbsUp size={12} strokeWidth={1.5} />{" "}
                        {formatInt(item.likes)} suka
                      </span>
                    )}
                    {item.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-subtle border border-line text-xs text-fg-2"
                        style={{ borderRadius: "var(--radius-sm)" }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line bg-surface text-fg hover:border-line-strong hover:bg-subtle transition-colors duration-[120ms] ease-out shrink-0 self-start"
                  style={{ borderRadius: "var(--radius-md)" }}
                >
                  Buka di sumber
                  <ExternalLink size={12} strokeWidth={1.5} />
                </a>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
        <p className="text-[13px] text-muted">
          Sudah menemukan dan mengunduh file CSV?
        </p>
        <Button variant="secondary" size="sm" onClick={() => navigate("/")}>
          Unggah di Overview →
        </Button>
      </div>
    </div>
  );
}
