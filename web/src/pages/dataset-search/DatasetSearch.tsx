import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ExternalLink,
  Search,
  Download,
  ThumbsUp,
  Check,
  Sparkles,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonCard } from "../../components/ui/Skeleton";
import StatusBadge from "../../components/ui/StatusBadge";
import { searchDatasets } from "../../lib/api/datasets";
import { formatInt } from "../../lib/format";

const ALL_SOURCES = [
  { id: "huggingface", label: "Hugging Face" },
  { id: "kaggle", label: "Kaggle" },
  { id: "zenodo", label: "Zenodo" },
  { id: "openml", label: "OpenML" },
];

const SUGGESTIONS = [
  "harga rumah",
  "diabetes",
  "sentimen ulasan",
  "kualitas air",
  "kredit",
];

/** Halaman Cari Dataset publik dari Hugging Face, Kaggle, Zenodo, dan OpenML */
export default function DatasetSearch() {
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
    <div className="space-y-6">
      <PageHeader
        overline="Eksplorasi Data Publik"
        title="Cari Dataset"
        lead="Temukan dataset riset terbuka dari Hugging Face, Kaggle, Zenodo, dan OpenML dalam satu kotak pencarian."
      />

      <Card padding="lg" className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Contoh: diabetes, house prices, sentiment analysis…"
              aria-label="Kata kunci pencarian dataset"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            icon={<Search size={14} />}
            loading={query.isFetching}
            disabled={!draftQuery.trim() || selectedSources.length === 0}
          >
            Cari Dataset
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-line">
          <div className="flex flex-wrap items-center gap-2 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted mr-1">
              Sumber:
            </span>
            {ALL_SOURCES.map((src) => {
              const active = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => toggleSource(src.id)}
                  className={[
                    "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border rounded-full transition-all cursor-pointer active:scale-[0.97]",
                    active
                      ? "bg-accent-soft text-accent border-accent-border"
                      : "bg-surface text-muted border-line hover:text-fg hover:border-line-hover",
                  ].join(" ")}
                >
                  {active && <Check size={11} strokeWidth={2.5} />}
                  {src.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 sm:pt-3">
            <span className="inline-flex items-center gap-1 text-xs text-muted mr-1">
              <Sparkles size={12} className="text-accent" />
              Coba:
            </span>
            {SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => submitSearch(chip)}
                className="px-2.5 py-1 text-xs border border-line bg-subtle/70 text-fg-2 hover:text-accent hover:border-accent-border hover:bg-accent-soft/50 transition-colors cursor-pointer"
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
          icon={<Search size={26} />}
          title="Masukkan topik penelitian kamu"
          description="Ketik kata kunci di atas atau klik salah satu chip topik untuk menemukan dataset publik siap unduh."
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
              : "Terjadi gangguan koneksi."
          }
          onRetry={() => query.refetch()}
        />
      ) : query.data && query.data.results.length === 0 ? (
        <EmptyState
          icon={<Search size={26} />}
          title="Tidak ada dataset yang cocok"
          description={`Tidak ditemukan hasil untuk "${activeQuery}". Coba kata kunci bahasa Inggris atau aktifkan semua sumber.`}
        />
      ) : query.data ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <p>
              Menampilkan{" "}
              <strong className="text-fg tabular-nums">
                {formatInt(query.data.count)}
              </strong>{" "}
              dataset untuk{" "}
              <span className="text-accent font-semibold">“{query.data.query}”</span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 stagger-children">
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
                    <p className="text-xs text-fg-2 leading-relaxed line-clamp-2 max-w-2xl">
                      {item.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted pt-0.5">
                    {item.downloads !== null && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Download size={12} /> {formatInt(item.downloads)} unduhan
                      </span>
                    )}
                    {item.likes !== null && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <ThumbsUp size={12} /> {formatInt(item.likes)} suka
                      </span>
                    )}
                    {item.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 bg-subtle border border-line text-[11px] text-fg-2 rounded-full"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-line bg-surface text-fg hover:border-accent-border hover:text-accent hover:bg-accent-soft/40 transition-all shrink-0 self-start"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  Buka di sumber
                  <ExternalLink size={12} />
                </a>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
