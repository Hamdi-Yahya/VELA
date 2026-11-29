import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Library,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Checkbox, Input, Select } from "../../components/ui/Input";
import Tabs from "../../components/ui/Tabs";
import Disclosure from "../../components/ui/Disclosure";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import StatusBadge from "../../components/ui/StatusBadge";
import JobProgress from "../../components/ui/JobProgress";
import Term from "../../components/ui/Term";
import { Dialog } from "../../components/ui/Dialog";
import { MonochromeLineChart } from "../../components/charts/MonochromeCharts";
import { ApiError } from "../../lib/api/client";
import { useJob } from "../../lib/api/jobs";
import {
  searchResearch,
  verifyIndexJournals,
  verifySintaJournals,
} from "../../lib/api/research";
import {
  downloadTextFile,
  formatCitationApa,
  formatCitationBibtex,
  formatCitationRis,
  formatDoiUrl,
} from "../../lib/citations";
import { generateLocalResearchGapSynthesis } from "../../lib/academicExplainer";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt } from "../../lib/format";
import type { IndexJournalResult, SintaJournalResult } from "../../lib/types.extra";
import type { ResearchPaper } from "../../lib/types";

function paperKey(paper: ResearchPaper, index: number): string {
  return paper.doi || paper.title || `paper-${index}`;
}

function buildSuggestions(
  analysis: ReturnType<typeof useDatasetStore.getState>["analysis"]
): string[] {
  if (!analysis) return [];
  const rep = analysis.fingerprint?.representation;
  const keywords = (rep?.keywords ?? []).filter((k) => k.length > 2).slice(0, 4);
  const targets = rep?.target_candidates ?? [];
  const items: string[] = [];
  if (keywords.length) items.push(keywords.slice(0, 3).join(" "));
  if (keywords.length >= 2) items.push(`${keywords[0]} ${keywords[1]} prediction`);
  if (targets.length)
    items.push(`${targets[0]} classification ${keywords[0] ?? ""}`.trim());
  if (keywords.length) items.push(`${keywords[0]} machine learning`);
  return Array.from(new Set(items)).slice(0, 5);
}

/** Halaman Pustaka Akademik, Verifikasi SINTA, Query Builder, & Keranjang Sitasi (.bib/.ris) */
export default function Research() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const analysis = useDatasetStore((s) => s.analysis);
  const result = useResearchStore((s) => s.result);
  const setResult = useResearchStore((s) => s.setResult);
  const addToast = useUiStore((s) => s.addToast);
  const savedGapKeys = useUiStore((s) => s.savedGapKeys);
  const toggleSavedGap = useUiStore((s) => s.toggleSavedGap);
  const savedPapers = useUiStore((s) => s.savedPapers);
  const toggleSavedPaper = useUiStore((s) => s.toggleSavedPaper);
  const removeSavedPaper = useUiStore((s) => s.removeSavedPaper);
  const clearSavedPapers = useUiStore((s) => s.clearSavedPapers);
  const setCopilotOpen = useUiStore((s) => s.setCopilotOpen);

  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "gap" || tabParam === "landscape" || tabParam === "saved"
      ? tabParam
      : "papers";

  const [queryText, setQueryText] = useState(result?.query ?? "");
  const [limit, setLimit] = useState("20");
  const [matchDataset, setMatchDataset] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  // Boolean Query Builder (setara Search Queries di research_page.py Desktop)
  const [qbTopic, setQbTopic] = useState("");
  const [qbMethod, setQbMethod] = useState("");
  const [qbContext, setQbContext] = useState("");

  const [yearFilter, setYearFilter] = useState<"all" | "3y" | "5y">("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [verifiedFilter, setVerifiedFilter] = useState<
    "all" | "sinta" | "indexed"
  >("all");
  const [previewPaper, setPreviewPaper] = useState<{
    paper: ResearchPaper;
    key: string;
  } | null>(null);
  const [copiedCite, setCopiedCite] = useState<"apa" | "bib" | "ris" | null>(
    null
  );

  const [sintaMap, setSintaMap] = useState<Record<string, SintaJournalResult>>(
    {}
  );
  const [indexMap, setIndexMap] = useState<Record<string, IndexJournalResult>>(
    {}
  );
  const [checkingKey, setCheckingKey] = useState<string | null>(null);
  const [sintaJobId, setSintaJobId] = useState<string | null>(null);
  const [indexJobId, setIndexJobId] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setInterval(
      () => setCooldownSec((s) => Math.max(0, s - 1)),
      1000
    );
    return () => clearInterval(t);
  }, [cooldownSec]);

  const sintaJob = useJob<{ results: SintaJournalResult[] }>(sintaJobId, {
    onDone: (data) => {
      const next: Record<string, SintaJournalResult> = {};
      (data.results ?? []).forEach((item) => {
        next[item.key] = item;
      });
      setSintaMap((prev) => ({ ...prev, ...next }));
      setSintaJobId(null);
      addToast("Verifikasi SINTA selesai.", "success");
    },
    onFailed: (errMsg) => {
      setSintaJobId(null);
      addToast(`Verifikasi SINTA gagal: ${errMsg}`, "error");
    },
    onCancelled: () => {
      setSintaJobId(null);
      addToast("Verifikasi SINTA dibatalkan.", "info");
    },
  });

  const indexJob = useJob<{ results: IndexJournalResult[] }>(indexJobId, {
    onDone: (data) => {
      const next: Record<string, IndexJournalResult> = {};
      (data.results ?? []).forEach((item) => {
        next[item.key] = item;
      });
      setIndexMap((prev) => ({ ...prev, ...next }));
      setIndexJobId(null);
      addToast("Verifikasi indeks jurnal selesai.", "success");
    },
    onFailed: (errMsg) => {
      setIndexJobId(null);
      addToast(`Verifikasi indeks jurnal gagal: ${errMsg}`, "error");
    },
    onCancelled: () => {
      setIndexJobId(null);
      addToast("Verifikasi indeks jurnal dibatalkan.", "info");
    },
  });

  const runSearchQuery = async (rawQ: string) => {
    const q = rawQ.trim();
    if (q.length < 3 || cooldownSec > 0) return;
    setSearchError(null);
    setSearching(true);
    try {
      const data = await searchResearch({
        query: q,
        limit: Number(limit),
        fingerprint: matchDataset && analysis ? analysis.fingerprint : null,
        ml_result: matchDataset && analysis ? analysis.ml_intelligence : null,
      });
      setResult(data);
      setSintaMap({});
      setIndexMap({});
      setYearFilter("all");
      setSourceFilter("all");
      setVerifiedFilter("all");
      if (activeTab === "saved") {
        setSearchParams({});
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCooldownSec(err.retryAfterSeconds ?? 60);
      }
      setSearchError(
        err instanceof Error ? err.message : "Pencarian pustaka gagal."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    await runSearchQuery(queryText);
  };

  const applyQueryBuilder = () => {
    const parts = [qbTopic.trim(), qbMethod.trim(), qbContext.trim()].filter(
      Boolean
    );
    if (!parts.length) return;
    const composed = parts.join(" ");
    setQueryText(composed);
    void runSearchQuery(composed);
  };

  const verifySingleSinta = async (paper: ResearchPaper, key: string) => {
    if (!paper.venue) {
      addToast("Paper ini tidak memiliki nama jurnal atau venue.", "warning");
      return;
    }
    setCheckingKey(`sinta:${key}`);
    try {
      const res = await verifySintaJournals([
        {
          key,
          name: paper.venue,
          year: paper.year ?? undefined,
          doi: paper.doi ?? undefined,
        },
      ]);
      const item = res.results?.[0];
      if (item) setSintaMap((prev) => ({ ...prev, [key]: item }));
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memeriksa SINTA.",
        "error"
      );
    } finally {
      setCheckingKey(null);
    }
  };

  const verifyAllSinta = async () => {
    if (!result?.papers?.length) return;
    const payload = result.papers
      .map((p, idx) => ({
        key: paperKey(p, idx),
        name: p.venue,
        year: p.year ?? undefined,
        doi: p.doi ?? undefined,
      }))
      .filter((x) => !!x.name);

    if (!payload.length) {
      addToast(
        "Tidak ada nama jurnal atau venue pada daftar paper.",
        "warning"
      );
      return;
    }
    try {
      const res = await verifySintaJournals(payload);
      if (res.mode === "direct" && res.results) {
        const next: Record<string, SintaJournalResult> = {};
        res.results.forEach((r) => (next[r.key] = r));
        setSintaMap((prev) => ({ ...prev, ...next }));
      } else if (res.job_id) {
        setSintaJobId(res.job_id);
      }
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memulai cek SINTA.",
        "error"
      );
    }
  };

  const verifyAllIndex = async () => {
    if (!result?.papers?.length) return;
    const payload = result.papers.map((p, idx) => ({
      key: paperKey(p, idx),
      name: p.venue,
      year: p.year ?? undefined,
      doi: p.doi ?? undefined,
    }));
    try {
      const res = await verifyIndexJournals(payload);
      if (res.mode === "direct" && res.results) {
        const next: Record<string, IndexJournalResult> = {};
        res.results.forEach((r) => (next[r.key] = r));
        setIndexMap((prev) => ({ ...prev, ...next }));
      } else if (res.job_id) {
        setIndexJobId(res.job_id);
      }
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal memulai cek indeks.",
        "error"
      );
    }
  };

  const copyCitation = (paper: ResearchPaper, fmt: "apa" | "bib" | "ris") => {
    const text =
      fmt === "apa"
        ? formatCitationApa(paper)
        : fmt === "bib"
          ? formatCitationBibtex(paper)
          : formatCitationRis(paper);
    void navigator.clipboard?.writeText(text);
    setCopiedCite(fmt);
    addToast(
      `Sitasi format ${fmt.toUpperCase()} disalin ke clipboard.`,
      "success"
    );
    setTimeout(() => setCopiedCite(null), 1600);
  };

  const handleExportSavedBib = () => {
    if (!savedPapers.length) return;
    const content = savedPapers
      .map((s, idx) => formatCitationBibtex(s.paper, idx))
      .join("\n\n");
    downloadTextFile(
      "daftar_pustaka_vela.bib",
      content,
      "application/x-bibtex;charset=utf-8"
    );
    addToast(
      `${savedPapers.length} referensi diekspor ke file .bib (BibTeX).`,
      "success"
    );
  };

  const handleExportSavedRis = () => {
    if (!savedPapers.length) return;
    const content = savedPapers
      .map((s) => formatCitationRis(s.paper))
      .join("\r\n\r\n");
    downloadTextFile(
      "daftar_pustaka_vela.ris",
      content,
      "application/x-research-info-systems;charset=utf-8"
    );
    addToast(
      `${savedPapers.length} referensi diekspor ke file .ris (Mendeley/Zotero).`,
      "success"
    );
  };

  const handleCopyAllApa = () => {
    if (!savedPapers.length) return;
    const content = savedPapers
      .map((s, idx) => `${idx + 1}. ${formatCitationApa(s.paper)}`)
      .join("\n");
    void navigator.clipboard?.writeText(content);
    addToast("Seluruh daftar pustaka format APA 7th disalin.", "success");
  };

  const papers = result?.papers ?? [];
  const gaps = result?.gaps?.gaps ?? [];
  const methods = result?.landscape?.methods ?? [];
  const topVenues = result?.landscape?.top_venues ?? [];

  const savedKeySet = useMemo(
    () => new Set(savedPapers.map((s) => s.key)),
    [savedPapers]
  );

  const trendPoints = useMemo(() => {
    if (!result?.trend?.publication_trend?.length) return [];
    return result.trend.publication_trend.map((pt) => ({
      label: String(pt.year),
      value: pt.paper_count,
    }));
  }, [result]);

  const availableSources = useMemo(() => {
    if (!papers.length) return [];
    return Array.from(
      new Set(papers.map((p) => p.source).filter((s): s is string => !!s))
    );
  }, [papers]);

  const filteredPapers = useMemo(() => {
    if (!papers.length) return [];
    const currentYear = new Date().getFullYear();
    return papers
      .map((paper, idx) => ({ paper, key: paperKey(paper, idx) }))
      .filter(({ paper, key }) => {
        if (
          yearFilter === "3y" &&
          (!paper.year || paper.year < currentYear - 3)
        )
          return false;
        if (
          yearFilter === "5y" &&
          (!paper.year || paper.year < currentYear - 5)
        )
          return false;
        if (sourceFilter !== "all" && paper.source !== sourceFilter)
          return false;
        if (verifiedFilter === "sinta" && !sintaMap[key]?.rank) return false;
        if (
          verifiedFilter === "indexed" &&
          !(indexMap[key]?.indexes?.length ?? 0)
        )
          return false;
        return true;
      });
  }, [papers, yearFilter, sourceFilter, verifiedFilter, sintaMap, indexMap]);

  const suggestions = useMemo(() => buildSuggestions(analysis), [analysis]);

  const providerEntries = useMemo(() => {
    if (!result?.provider_status) return [];
    return Object.entries(result.provider_status);
  }, [result]);

  const encodedQuery = encodeURIComponent(
    queryText.trim() || result?.query || "machine learning"
  );

  const tabItems = [
    {
      value: "papers",
      label: "Pustaka",
      badge: result ? result.result_count ?? papers.length : undefined,
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={24} />}
          title="Cari literatur akademik"
          description="Masukkan topik penelitian (minimal 3 karakter) untuk menemukan paper dari OpenAlex, Crossref, Semantic Scholar, Europe PMC, dan OpenAIRE."
        />
      ) : (
        <div className="space-y-4">
          {providerEntries.length > 0 && (
            <p className="text-xs text-muted">
              Sumber:{" "}
              {providerEntries
                .map(([name, rawStatus]) => {
                  const s = String(rawStatus ?? "").toLowerCase();
                  if (
                    s === "ok" ||
                    s === "success" ||
                    s === "enabled" ||
                    s.startsWith("ok")
                  ) {
                    return `${name} ✓`;
                  }
                  const friendly =
                    s.includes("rate") || s.includes("429")
                      ? "sibuk"
                      : s.includes("time")
                        ? "lambat"
                        : s === "not_configured"
                          ? "belum dikonfigurasi"
                          : s === "disabled"
                            ? "nonaktif"
                            : s || "tidak tersedia";
                  return `${name} (${friendly})`;
                })
                .join(" · ")}
            </p>
          )}

          {/* Toolbar verifikasi & filter */}
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>
                  Menampilkan{" "}
                  <strong className="text-fg tabular-nums">
                    {formatInt(filteredPapers.length)}
                  </strong>{" "}
                  dari{" "}
                  <strong className="text-fg tabular-nums">
                    {formatInt(result.result_count ?? papers.length)}
                  </strong>{" "}
                  paper
                </span>
                {result.cached && (
                  <StatusBadge kind="info" label="Dari cache (≤10 menit lalu)" />
                )}
                {result.ranked && (
                  <StatusBadge kind="good" label="Urut sesuai dataset" />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ShieldCheck size={13} />}
                  onClick={verifyAllSinta}
                  disabled={!!sintaJobId || !papers.length}
                >
                  Cek SINTA semua
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={verifyAllIndex}
                  disabled={!!indexJobId || !papers.length}
                >
                  Cek indeks DOAJ/Scopus
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-line text-xs">
              <span className="inline-flex items-center gap-1 text-muted font-medium">
                <Filter size={12} /> Filter:
              </span>

              <div
                className="inline-flex items-center bg-subtle border border-line p-0.5"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {(
                  [
                    { id: "all", label: "Semua tahun" },
                    { id: "5y", label: "5 thn terakhir" },
                    { id: "3y", label: "3 thn terakhir" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setYearFilter(opt.id)}
                    className={[
                      "px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors",
                      yearFilter === opt.id
                        ? "bg-surface text-fg border border-line font-semibold"
                        : "text-muted hover:text-fg border border-transparent",
                    ].join(" ")}
                    style={{ borderRadius: "calc(var(--radius-sm) - 2px)" }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {availableSources.length > 1 && (
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="bg-surface border border-line text-fg text-xs px-2.5 py-1 focus:outline-none focus:border-literatur cursor-pointer"
                  style={{ borderRadius: "var(--radius-sm)" }}
                  aria-label="Filter sumber paper"
                >
                  <option value="all">Semua sumber</option>
                  {availableSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={verifiedFilter}
                onChange={(e) =>
                  setVerifiedFilter(
                    e.target.value as "all" | "sinta" | "indexed"
                  )
                }
                className="bg-surface border border-line text-fg text-xs px-2.5 py-1 focus:outline-none focus:border-literatur cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
                aria-label="Filter verifikasi jurnal"
              >
                <option value="all">Semua status verifikasi</option>
                <option value="sinta">Terverifikasi SINTA</option>
                <option value="indexed">Terindeks DOAJ/Scopus</option>
              </select>
            </div>
          </Card>

          {sintaJobId && (
            <JobProgress
              job={sintaJob.data}
              jobId={sintaJobId}
              onCancelled={() => setSintaJobId(null)}
            />
          )}
          {indexJobId && (
            <JobProgress
              job={indexJob.data}
              jobId={indexJobId}
              onCancelled={() => setIndexJobId(null)}
            />
          )}

          {filteredPapers.length === 0 ? (
            <Card padding="md">
              <p className="text-xs text-muted">
                Tidak ada paper yang cocok dengan kombinasi filter saat ini.
                Coba reset filter tahun atau status verifikasi.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredPapers.map(({ paper, key }) => {
                const sinta = sintaMap[key];
                const idxInfo = indexMap[key];
                const isSaved = savedKeySet.has(key);
                const paperUrl = paper.url || formatDoiUrl(paper.doi);

                return (
                  <Card
                    key={key}
                    padding="md"
                    interactive
                    tone={isSaved ? "literatur" : "default"}
                    className="space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {paper.source && (
                            <StatusBadge kind="info" label={paper.source} />
                          )}
                          {paper.year && (
                            <span className="text-xs font-semibold text-fg-2 tabular-nums">
                              {paper.year}
                            </span>
                          )}
                          {sinta && (
                            <StatusBadge
                              kind={sinta.rank ? "good" : "info"}
                              label={
                                sinta.rank
                                  ? `SINTA ${sinta.rank.replace(/^S/i, "")}`
                                  : sinta.status
                              }
                            />
                          )}
                          {idxInfo && (
                            <StatusBadge
                              kind={idxInfo.indexes.length ? "good" : "info"}
                              label={
                                idxInfo.indexes.length
                                  ? `Terindeks: ${idxInfo.indexes.join(", ")}`
                                  : "Indeks tidak ditemukan"
                              }
                            />
                          )}
                        </div>

                        <h3 className="text-sm font-semibold text-fg leading-snug">
                          {paper.title}
                        </h3>

                        <p className="text-xs text-muted">
                          {paper.authors?.slice(0, 4).join(", ")}
                          {(paper.authors?.length ?? 0) > 4 ? " dkk." : ""}
                          {paper.venue ? ` · ${paper.venue}` : ""}
                          {paper.citation_count !== undefined
                            ? ` · ${formatInt(paper.citation_count)} sitasi`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          variant={isSaved ? "literatur" : "secondary"}
                          size="sm"
                          icon={
                            isSaved ? (
                              <BookmarkCheck size={12} />
                            ) : (
                              <Bookmark size={12} />
                            )
                          }
                          onClick={() => {
                            toggleSavedPaper({
                              key,
                              paper,
                              sintaRank: sinta?.rank ?? null,
                            });
                            addToast(
                              isSaved
                                ? "Dihapus dari Daftar Pustaka tersimpan."
                                : "Ditambahkan ke Daftar Pustaka & Laporan.",
                              isSaved ? "info" : "success"
                            );
                          }}
                        >
                          {isSaved ? "Tersimpan" : "Simpan"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Eye size={12} />}
                          onClick={() => setPreviewPaper({ paper, key })}
                        >
                          Sitasi
                        </Button>
                        {paper.venue && (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={checkingKey === `sinta:${key}`}
                            onClick={() => void verifySingleSinta(paper, key)}
                          >
                            Cek SINTA
                          </Button>
                        )}
                        {paperUrl && (
                          <a
                            href={paperUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-line bg-surface text-fg hover:border-fg/35 hover:bg-subtle transition-colors"
                            style={{ borderRadius: "var(--radius-sm)" }}
                          >
                            Buka <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    </div>

                    {paper.abstract && (
                      <p className="text-xs text-fg-2 leading-relaxed line-clamp-2">
                        {paper.abstract}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ),
    },
    {
      value: "landscape",
      label: "Lanskap & tren",
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={24} />}
          title="Belum ada hasil pencarian"
          description="Lakukan pencarian pustaka terlebih dahulu untuk melihat tren publikasi dan metode yang sering dipakai."
        />
      ) : (
        <div className="space-y-6">
          <Card padding="lg" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-fg">
                Tren publikasi per tahun
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted tabular-nums">
                {result.trend?.recent_direction && (
                  <span>
                    Arah:{" "}
                    <strong className="text-fg">
                      {result.trend.recent_direction === "RISING" ||
                      result.trend.recent_direction === "INCREASING"
                        ? "Naik"
                        : result.trend.recent_direction === "FALLING" ||
                            result.trend.recent_direction === "DECREASING"
                          ? "Turun"
                          : result.trend.recent_direction === "STABLE" ||
                              result.trend.recent_direction === "FLAT"
                            ? "Stabil"
                            : result.trend.recent_direction ===
                                "INSUFFICIENT_DATA"
                              ? "Data terbatas"
                              : result.trend.recent_direction}
                    </strong>
                  </span>
                )}
                {result.trend?.growth?.percentage !== undefined && (
                  <span>
                    Pertumbuhan: {result.trend.growth.percentage.toFixed(1)}%
                  </span>
                )}
                {result.trend?.peak_year && (
                  <span>
                    Puncak: {result.trend.peak_year} (
                    {formatInt(result.trend.peak_paper_count)} paper)
                  </span>
                )}
              </div>
            </div>
            <MonochromeLineChart
              data={trendPoints}
              valueLabel="Paper"
              height={240}
              exportName="tren_publikasi"
              exportTitle={`Tren Publikasi — ${result.query}`}
            />
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card padding="md" className="space-y-3">
              <h3 className="text-sm font-semibold text-fg">
                Metode paling sering muncul
              </h3>
              {methods.length ? (
                <ul className="divide-y divide-line text-xs">
                  {methods.slice(0, 8).map((m) => (
                    <li key={m.name} className="py-2 flex justify-between gap-2">
                      <span className="text-fg font-medium">{m.name}</span>
                      <span className="tabular-nums text-fg-2 font-semibold">
                        {formatInt(m.count)} paper
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">
                  Belum ada metode teridentifikasi dari abstrak.
                </p>
              )}
            </Card>

            <Card padding="md" className="space-y-3">
              <h3 className="text-sm font-semibold text-fg">
                Venue / jurnal teratas
              </h3>
              {topVenues.length ? (
                <ul className="divide-y divide-line text-xs">
                  {topVenues.slice(0, 8).map((v) => (
                    <li key={v.name} className="py-2 flex justify-between gap-2">
                      <span className="text-fg truncate">{v.name}</span>
                      <span className="tabular-nums text-muted shrink-0">
                        {formatInt(v.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">
                  Metadata venue belum tersedia.
                </p>
              )}
            </Card>
          </div>
        </div>
      ),
    },
    {
      value: "gap",
      label: "Research gap",
      badge: result ? gaps.length : undefined,
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={24} />}
          title="Belum ada analisis research gap"
          description="Cari pustaka terlebih dahulu agar VELA dapat mendeteksi celah penelitian dari literatur yang ditemukan."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg-2">
              VELA menganalisis{" "}
              <strong className="text-fg">
                {formatInt(
                  result.gaps?.summary?.papers_analyzed ?? papers.length
                )}
              </strong>{" "}
              paper untuk mengidentifikasi{" "}
              <Term id="research-gap">research gap</Term>. Tandai celah terbaik
              untuk dimasukkan ke laporan.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="empiris"
                size="sm"
                icon={<Sparkles size={13} />}
                onClick={() => setCopilotOpen(true)}
              >
                Diskusikan di Tanya VELA
              </Button>
              {savedGapKeys.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<FileText size={13} />}
                  onClick={() => navigate("/laporan")}
                >
                  Lihat di laporan ({savedGapKeys.length})
                </Button>
              )}
            </div>
          </div>

          {/* Sintesis Akademik Research Gap (setara ResearchGapExplainer Desktop) */}
          <Card padding="md" tone="literatur" className="space-y-2 text-xs">
            <p className="font-semibold text-literatur uppercase tracking-wider text-[11px]">
              Sintesis Celah Penelitian
            </p>
            <p className="text-fg-2 leading-relaxed whitespace-pre-line">
              {generateLocalResearchGapSynthesis(result).replace(/\*\*/g, "")}
            </p>
          </Card>

          {result.gaps?.warning && (
            <Card padding="sm" tone="warning" className="text-xs text-fg-2">
              {result.gaps.warning}
            </Card>
          )}

          {gaps.length === 0 ? (
            <Card padding="md">
              <p className="text-sm text-muted">
                Belum cukup pola untuk merumuskan research gap yang jelas. Coba
                perluas kata kunci pencarian.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gaps.map((gap, i) => {
                const gapKey = `${result.query}::${gap.title}`;
                const saved = savedGapKeys.includes(gapKey);
                return (
                  <Card
                    key={i}
                    padding="lg"
                    tone={saved ? "literatur" : "default"}
                    className="flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <StatusBadge
                          kind="info"
                          label={(gap.type ?? "celah").replaceAll("_", " ")}
                        />
                        <Button
                          variant={saved ? "literatur" : "secondary"}
                          size="sm"
                          icon={
                            saved ? (
                              <BookmarkCheck size={13} />
                            ) : (
                              <Bookmark size={13} />
                            )
                          }
                          onClick={() => {
                            toggleSavedGap(gapKey);
                            addToast(
                              saved
                                ? "Research gap dilepas dari daftar laporan."
                                : "Research gap ditandai untuk masuk ke laporan.",
                              saved ? "info" : "success"
                            );
                          }}
                        >
                          {saved ? "Tersimpan" : "Simpan ke laporan"}
                        </Button>
                      </div>

                      <h3 className="text-sm font-semibold text-fg leading-snug">
                        {gap.title}
                      </h3>
                      <p className="text-xs text-fg-2 leading-relaxed">
                        {gap.description}
                      </p>
                    </div>

                    {gap.evidence && Object.keys(gap.evidence).length > 0 && (
                      <dl className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-[11px]">
                        {Object.entries(gap.evidence).map(([k, v]) => (
                          <div
                            key={k}
                            className="bg-subtle px-2.5 py-1.5"
                            style={{ borderRadius: "var(--radius-sm)" }}
                          >
                            <dt className="text-muted capitalize">
                              {k.replaceAll("_", " ")}
                            </dt>
                            <dd className="font-semibold text-fg mt-0.5">
                              {String(v)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ),
    },
    {
      value: "saved",
      label: "Daftar Pustaka",
      badge: savedPapers.length > 0 ? savedPapers.length : undefined,
      content:
        savedPapers.length === 0 ? (
          <EmptyState
            icon={<Library size={24} />}
            title="Keranjang Daftar Pustaka masih kosong"
            description="Klik tombol Simpan pada paper mana saja dari berbagai pencarian untuk mengumpulkannya di sini, lalu ekspor ke Mendeley/Zotero (.bib / .ris) atau masukkan ke Laporan."
          />
        ) : (
          <div className="space-y-4">
            <Card
              padding="md"
              tone="literatur"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  {formatInt(savedPapers.length)} referensi dikumpulkan lintas
                  pencarian
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Daftar ini otomatis diprioritaskan pada seksi Referensi di
                  halaman Laporan A4.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="literatur"
                  size="sm"
                  icon={<Download size={13} />}
                  onClick={handleExportSavedBib}
                >
                  Unduh .bib (BibTeX)
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download size={13} />}
                  onClick={handleExportSavedRis}
                >
                  Unduh .ris (Mendeley/Zotero)
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Copy size={13} />}
                  onClick={handleCopyAllApa}
                >
                  Salin Semua APA
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={13} />}
                  onClick={() => {
                    clearSavedPapers();
                    addToast("Daftar pustaka tersimpan dikosongkan.", "info");
                  }}
                >
                  Kosongkan
                </Button>
              </div>
            </Card>

            <div className="space-y-2.5">
              {savedPapers.map((entry, idx) => (
                <Card
                  key={entry.key}
                  padding="md"
                  className="flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-muted">
                        [{idx + 1}]
                      </span>
                      {entry.paper.year && (
                        <span className="text-xs font-semibold text-fg tabular-nums">
                          {entry.paper.year}
                        </span>
                      )}
                      {entry.sintaRank && (
                        <StatusBadge
                          kind="good"
                          label={`SINTA ${entry.sintaRank.replace(/^S/i, "")}`}
                        />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-fg">
                      {entry.paper.title}
                    </p>
                    <p className="text-xs text-fg-2 font-mono leading-relaxed">
                      {formatCitationApa(entry.paper)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Eye size={12} />}
                      onClick={() =>
                        setPreviewPaper({
                          paper: entry.paper,
                          key: entry.key,
                        })
                      }
                    >
                      Detail
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} />}
                      aria-label="Hapus dari daftar pustaka"
                      onClick={() => removeSavedPaper(entry.key)}
                    />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-6 vela-panel-enter">
      <PageHeader
        overline="Eksplorasi Literatur · Pustaka & SINTA"
        compass="literatur"
        title="Pustaka Akademik & Research Gap"
        lead="Telusuri literatur lintas indeks internasional, verifikasi akreditasi SINTA/DOAJ/Scopus, kumpulkan daftar pustaka (.bib/.ris), dan petakan celah penelitian."
      />

      <Card padding="lg" className="space-y-4">
        <form
          onSubmit={handleSearch}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1">
            <Input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Contoh: student performance prediction machine learning…"
              aria-label="Topik pencarian paper"
            />
          </div>
          <div className="w-full sm:w-28">
            <Select
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              aria-label="Jumlah hasil"
              options={[
                { value: "10", label: "10 paper" },
                { value: "20", label: "20 paper" },
                { value: "40", label: "40 paper" },
              ]}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            icon={<Search size={14} />}
            loading={searching}
            disabled={queryText.trim().length < 3 || cooldownSec > 0}
          >
            {cooldownSec > 0 ? `Tunggu ${cooldownSec}d` : "Cari pustaka"}
          </Button>
        </form>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted mr-1">Saran dari dataset aktif:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setQueryText(s);
                  void runSearchQuery(s);
                }}
                className="px-2.5 py-1 bg-literatur-bg/60 border border-literatur-border text-literatur hover:border-literatur transition-colors cursor-pointer"
                style={{ borderRadius: 999 }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {analysis && (
          <Checkbox
            label={`Urutkan sesuai kecocokan fingerprint dataset "${analysis.filename}"`}
            checked={matchDataset}
            onChange={(e) => setMatchDataset(e.target.checked)}
          />
        )}

        {/* Penyusun Query Akademik & Pintasan Eksternal (setara Desktop research_page.py) */}
        <Disclosure
          expandLabel="Buka Penyusun Query Akademik & Pintasan Indeks Eksternal (Scholar / Garuda / Scopus)"
          collapseLabel="Tutup Penyusun Query"
        >
          <div className="pt-3 border-t border-line space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Objek / Domain"
                placeholder="Mis. student dropout"
                value={qbTopic}
                onChange={(e) => setQbTopic(e.target.value)}
              />
              <Input
                label="Metode / Algoritma"
                placeholder="Mis. random forest xgboost"
                value={qbMethod}
                onChange={(e) => setQbMethod(e.target.value)}
              />
              <Input
                label="Konteks / Wilayah"
                placeholder="Mis. higher education"
                value={qbContext}
                onChange={(e) => setQbContext(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="literatur"
                size="sm"
                icon={<Wand2 size={13} />}
                disabled={
                  !qbTopic.trim() && !qbMethod.trim() && !qbContext.trim()
                }
                onClick={applyQueryBuilder}
              >
                Susun &amp; Jalankan Query
              </Button>

              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                <span className="text-muted">Buka juga di:</span>
                {[
                  {
                    label: "Google Scholar",
                    href: `https://scholar.google.com/scholar?q=${encodedQuery}`,
                  },
                  {
                    label: "Garuda Kemdikbud",
                    href: `https://garuda.kemdikbud.go.id/documents?q=${encodedQuery}`,
                  },
                  {
                    label: "Semantic Scholar",
                    href: `https://www.semanticscholar.org/search?q=${encodedQuery}`,
                  },
                  {
                    label: "OpenAlex",
                    href: `https://openalex.org/works?page=1&filter=default.search:${encodedQuery}`,
                  },
                ].map((ext) => (
                  <a
                    key={ext.label}
                    href={ext.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 bg-subtle border border-line text-fg-2 hover:text-fg hover:border-fg/35"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {ext.label} <ExternalLink size={10} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </Disclosure>
      </Card>

      {searchError && (
        <ErrorState title="Pencarian literatur gagal" reason={searchError} />
      )}

      <Tabs
        items={tabItems}
        value={activeTab}
        compass="literatur"
        onValueChange={(next) =>
          setSearchParams(next === "papers" ? {} : { tab: next })
        }
      />

      {(result || savedPapers.length > 0) && (
        <Card
          padding="md"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-subtle/70"
        >
          <div>
            <p className="text-xs font-semibold text-fg">Langkah berikutnya</p>
            <p className="text-xs text-fg-2 mt-0.5">
              Masukkan daftar pustaka tersimpan ({savedPapers.length} paper) dan
              research gap ke lembar laporan A4 siap cetak.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={<ArrowRight size={14} />}
            onClick={() => navigate("/laporan")}
          >
            Susun laporan
          </Button>
        </Card>
      )}

      {/* Dialog Pratinjau & Sitasi (APA, BibTeX, RIS) */}
      <Dialog
        open={!!previewPaper}
        onClose={() => setPreviewPaper(null)}
        title={previewPaper?.paper.title ?? "Pratinjau paper"}
        description={
          previewPaper
            ? `${previewPaper.paper.venue ?? "Publikasi ilmiah"}${previewPaper.paper.year ? ` · ${previewPaper.paper.year}` : ""}`
            : undefined
        }
        size="lg"
      >
        {previewPaper && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {previewPaper.paper.source && (
                <StatusBadge kind="info" label={previewPaper.paper.source} />
              )}
              {previewPaper.paper.citation_count !== undefined && (
                <StatusBadge
                  kind="info"
                  label={`${formatInt(previewPaper.paper.citation_count)} sitasi`}
                />
              )}
              {sintaMap[previewPaper.key]?.rank && (
                <StatusBadge
                  kind="good"
                  label={`SINTA ${sintaMap[previewPaper.key].rank?.replace(/^S/i, "")}`}
                />
              )}
            </div>

            {previewPaper.paper.authors?.length ? (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                  Penulis
                </p>
                <p className="text-fg leading-relaxed">
                  {previewPaper.paper.authors.join(", ")}
                </p>
              </div>
            ) : null}

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                Abstrak
              </p>
              <p className="text-fg-2 leading-relaxed whitespace-pre-line">
                {previewPaper.paper.abstract ||
                  "Abstrak tidak tersedia dari penyedia metadata."}
              </p>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-line">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Salin Sitasi
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={
                      copiedCite === "apa" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )
                    }
                    onClick={() => copyCitation(previewPaper.paper, "apa")}
                  >
                    {copiedCite === "apa" ? "APA disalin" : "APA 7th"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={
                      copiedCite === "bib" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )
                    }
                    onClick={() => copyCitation(previewPaper.paper, "bib")}
                  >
                    {copiedCite === "bib" ? "BibTeX disalin" : "BibTeX"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={
                      copiedCite === "ris" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )
                    }
                    onClick={() => copyCitation(previewPaper.paper, "ris")}
                  >
                    {copiedCite === "ris" ? "RIS disalin" : "RIS (Mendeley)"}
                  </Button>
                </div>
              </div>
              <pre
                className="p-3 bg-subtle border border-line text-[11px] text-fg-2 whitespace-pre-wrap font-mono leading-relaxed"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {formatCitationApa(previewPaper.paper)}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
              <Button
                variant={
                  savedKeySet.has(previewPaper.key) ? "literatur" : "secondary"
                }
                size="sm"
                icon={
                  savedKeySet.has(previewPaper.key) ? (
                    <BookmarkCheck size={13} />
                  ) : (
                    <Bookmark size={13} />
                  )
                }
                onClick={() =>
                  toggleSavedPaper({
                    key: previewPaper.key,
                    paper: previewPaper.paper,
                    sintaRank: sintaMap[previewPaper.key]?.rank ?? null,
                  })
                }
              >
                {savedKeySet.has(previewPaper.key)
                  ? "Tersimpan di Daftar Pustaka"
                  : "Simpan ke Daftar Pustaka"}
              </Button>

              {(previewPaper.paper.url || previewPaper.paper.doi) && (
                <a
                  href={
                    previewPaper.paper.url ||
                    `https://doi.org/${previewPaper.paper.doi}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-inverse text-on-inverse hover:opacity-90 transition-opacity"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  Buka sumber asli <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
