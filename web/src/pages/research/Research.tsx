import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, ExternalLink, Search, ShieldCheck } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { Checkbox, Input, Select } from "../../components/ui/Input";
import Tabs from "../../components/ui/Tabs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import StatusBadge from "../../components/ui/StatusBadge";
import JobProgress from "../../components/ui/JobProgress";
import Term from "../../components/ui/Term";
import { MonochromeLineChart } from "../../components/charts/MonochromeCharts";
import { ApiError } from "../../lib/api/client";
import { useJob } from "../../lib/api/jobs";
import {
  searchResearch,
  verifyIndexJournals,
  verifySintaJournals,
} from "../../lib/api/research";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt } from "../../lib/format";
import type { IndexJournalResult, SintaJournalResult } from "../../lib/types.extra";
import type { ResearchPaper } from "../../lib/types";

function paperKey(paper: ResearchPaper, index: number): string {
  return paper.doi || paper.title || `paper-${index}`;
}

function buildSuggestions(analysis: ReturnType<typeof useDatasetStore.getState>["analysis"]): string[] {
  if (!analysis) return [];
  const rep = analysis.fingerprint.representation;
  const keywords = (rep.keywords ?? []).filter((k) => k.length > 2).slice(0, 4);
  const targets = rep.target_candidates ?? [];
  const items: string[] = [];
  if (keywords.length) items.push(keywords.slice(0, 3).join(" "));
  if (keywords.length >= 2) items.push(`${keywords[0]} ${keywords[1]} prediction`);
  if (targets.length) items.push(`${targets[0]} classification ${keywords[0] ?? ""}`.trim());
  if (keywords.length) items.push(`${keywords[0]} machine learning`);
  return Array.from(new Set(items)).slice(0, 5);
}

/** Halaman Pustaka Akademik, Lanskap & Tren, Verifikasi Jurnal (SINTA/Indeks), dan Research Gap */
export default function Research() {
  const [searchParams, setSearchParams] = useSearchParams();
  const analysis = useDatasetStore((s) => s.analysis);
  const result = useResearchStore((s) => s.result);
  const setResult = useResearchStore((s) => s.setResult);
  const addToast = useUiStore((s) => s.addToast);

  const tabParam = searchParams.get("tab");
  const activeTab =
    tabParam === "gap" || tabParam === "landscape" ? tabParam : "papers";

  const [queryText, setQueryText] = useState(result?.query ?? "");
  const [limit, setLimit] = useState("20");
  const [matchDataset, setMatchDataset] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  const [sintaMap, setSintaMap] = useState<Record<string, SintaJournalResult>>({});
  const [indexMap, setIndexMap] = useState<Record<string, IndexJournalResult>>({});
  const [checkingKey, setCheckingKey] = useState<string | null>(null);
  const [sintaJobId, setSintaJobId] = useState<string | null>(null);
  const [indexJobId, setIndexJobId] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setInterval(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldownSec]);

  const sintaJob = useJob<{ results: SintaJournalResult[] }>(sintaJobId, (data) => {
    const next: Record<string, SintaJournalResult> = {};
    data.results.forEach((item) => {
      next[item.key] = item;
    });
    setSintaMap((prev) => ({ ...prev, ...next }));
    setSintaJobId(null);
    addToast("Verifikasi SINTA massal selesai.", "success");
  });

  const indexJob = useJob<{ results: IndexJournalResult[] }>(indexJobId, (data) => {
    const next: Record<string, IndexJournalResult> = {};
    data.results.forEach((item) => {
      next[item.key] = item;
    });
    setIndexMap((prev) => ({ ...prev, ...next }));
    setIndexJobId(null);
    addToast("Verifikasi indeks jurnal selesai.", "success");
  });

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = queryText.trim();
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
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCooldownSec(err.retryAfterSeconds ?? 60);
      }
      setSearchError(err instanceof Error ? err.message : "Pencarian pustaka gagal.");
    } finally {
      setSearching(false);
    }
  };

  const verifySingleSinta = async (paper: ResearchPaper, key: string) => {
    if (!paper.venue) {
      addToast("Paper ini tidak memiliki nama jurnal/venue.", "warning");
      return;
    }
    setCheckingKey(`sinta:${key}`);
    try {
      const res = await verifySintaJournals([
        { key, name: paper.venue, year: paper.year ?? undefined, doi: paper.doi ?? undefined },
      ]);
      const item = res.results?.[0];
      if (item) setSintaMap((prev) => ({ ...prev, [key]: item }));
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Gagal memeriksa SINTA.", "error");
    } finally {
      setCheckingKey(null);
    }
  };

  const verifyAllSinta = async () => {
    if (!result?.papers.length) return;
    const payload = result.papers
      .map((p, idx) => ({
        key: paperKey(p, idx),
        name: p.venue,
        year: p.year ?? undefined,
        doi: p.doi ?? undefined,
      }))
      .filter((x) => !!x.name);

    if (!payload.length) {
      addToast("Tidak ada nama jurnal/venue pada daftar paper.", "warning");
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
      addToast(err instanceof Error ? err.message : "Gagal memulai cek SINTA.", "error");
    }
  };

  const verifyAllIndex = async () => {
    if (!result?.papers.length) return;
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
      addToast(err instanceof Error ? err.message : "Gagal memulai cek indeks.", "error");
    }
  };

  const trendPoints = useMemo(() => {
    if (!result?.trend?.publication_trend) return [];
    return result.trend.publication_trend.map((pt) => ({
      label: String(pt.year),
      value: pt.paper_count,
    }));
  }, [result]);

  const suggestions = useMemo(() => buildSuggestions(analysis), [analysis]);

  const tabItems = [
    {
      value: "papers",
      label: `Pustaka${result ? ` (${result.result_count})` : ""}`,
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={28} />}
          title="Cari literatur akademik"
          description="Masukkan topik penelitian (minimal 3 karakter) untuk menemukan paper dari OpenAlex, Crossref, Semantic Scholar, Europe PMC, dan OpenAIRE."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>Ditemukan {formatInt(result.result_count)} paper</span>
              {result.cached && <StatusBadge kind="info" label="Dari cache" />}
              {result.ranked && <StatusBadge kind="good" label="Diurutkan sesuai dataset" />}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<ShieldCheck size={13} />}
                onClick={verifyAllSinta}
                disabled={!!sintaJobId || !result.papers.length}
              >
                Cek <Term id="sinta">SINTA</Term> Semua
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={verifyAllIndex}
                disabled={!!indexJobId || !result.papers.length}
              >
                Cek Indeks DOAJ/Scopus
              </Button>
            </div>
          </div>

          {sintaJobId && (
            <JobProgress job={sintaJob.data} jobId={sintaJobId} onCancelled={() => setSintaJobId(null)} />
          )}
          {indexJobId && (
            <JobProgress job={indexJob.data} jobId={indexJobId} onCancelled={() => setIndexJobId(null)} />
          )}

          {Object.keys(result.provider_status).length > 0 && (
            <p className="text-xs text-muted">
              Sumber:{" "}
              {Object.entries(result.provider_status)
                .map(([name, st]) => `${name} (${st})`)
                .join(" · ")}
            </p>
          )}

          <div className="space-y-3">
            {result.papers.map((paper, idx) => {
              const key = paperKey(paper, idx);
              const sinta = sintaMap[key];
              const idxInfo = indexMap[key];
              const paperUrl = paper.url || (paper.doi ? `https://doi.org/${paper.doi}` : null);

              return (
                <Card key={key} padding="md" className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {paper.source && <StatusBadge kind="info" label={paper.source} />}
                        {paper.year && (
                          <span className="text-xs text-muted tabular-nums">{paper.year}</span>
                        )}
                        {sinta && (
                          <StatusBadge
                            kind={sinta.rank ? "good" : "info"}
                            label={sinta.rank ? `SINTA ${sinta.rank.replace(/^S/i, "")}` : sinta.status}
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

                      <h3 className="text-sm font-semibold text-fg leading-snug">{paper.title}</h3>

                      <p className="text-xs text-muted">
                        {paper.authors?.slice(0, 4).join(", ")}
                        {(paper.authors?.length ?? 0) > 4 ? " dkk." : ""}
                        {paper.venue ? ` · ${paper.venue}` : ""}
                        {paper.citation_count !== undefined ? ` · ${formatInt(paper.citation_count)} sitasi` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-line text-fg hover:border-line-strong"
                          style={{ borderRadius: "var(--radius-sm)" }}
                        >
                          Buka <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>

                  {paper.abstract && (
                    <p className="text-xs text-fg-2 leading-relaxed line-clamp-3">
                      {paper.abstract}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      ),
    },
    {
      value: "landscape",
      label: "Lanskap & tren",
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={28} />}
          title="Belum ada hasil pencarian"
          description="Lakukan pencarian pustaka terlebih dahulu untuk melihat tren publikasi dan metode yang sering dipakai."
        />
      ) : (
        <div className="space-y-6">
          <Card padding="lg" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-fg">Tren publikasi per tahun</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted tabular-nums">
                {result.trend.recent_direction && (
                  <span>
                    Arah:{" "}
                    <strong className="text-fg">
                      {result.trend.recent_direction === "RISING"
                        ? "Naik"
                        : result.trend.recent_direction === "FALLING"
                          ? "Turun"
                          : result.trend.recent_direction === "STABLE"
                            ? "Stabil"
                            : result.trend.recent_direction}
                    </strong>
                  </span>
                )}
                {result.trend.growth?.percentage !== undefined && (
                  <span>Pertumbuhan: {result.trend.growth.percentage.toFixed(1)}%</span>
                )}
                {result.trend.peak_year && (
                  <span>
                    Puncak: {result.trend.peak_year} ({formatInt(result.trend.peak_paper_count)} paper)
                  </span>
                )}
              </div>
            </div>
            <MonochromeLineChart data={trendPoints} valueLabel="Paper" height={240} />
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card padding="md" className="space-y-3">
              <h3 className="text-sm font-semibold text-fg">Metode paling sering muncul</h3>
              {result.landscape.methods.length ? (
                <ul className="divide-y divide-line text-xs">
                  {result.landscape.methods.slice(0, 8).map((m) => (
                    <li key={m.name} className="py-2 flex justify-between gap-2">
                      <span className="text-fg">{m.name}</span>
                      <span className="tabular-nums text-muted">{formatInt(m.count)} paper</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">Belum ada metode teridentifikasi dari abstrak.</p>
              )}
            </Card>

            <Card padding="md" className="space-y-3">
              <h3 className="text-sm font-semibold text-fg">Venue / Jurnal teratas</h3>
              {result.landscape.top_venues.length ? (
                <ul className="divide-y divide-line text-xs">
                  {result.landscape.top_venues.slice(0, 8).map((v) => (
                    <li key={v.name} className="py-2 flex justify-between gap-2">
                      <span className="text-fg truncate">{v.name}</span>
                      <span className="tabular-nums text-muted shrink-0">{formatInt(v.count)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">Metadata venue belum tersedia.</p>
              )}
            </Card>
          </div>
        </div>
      ),
    },
    {
      value: "gap",
      label: "Research gap",
      content: !result ? (
        <EmptyState
          icon={<BookOpen size={28} />}
          title="Belum ada analisis research gap"
          description="Cari pustaka terlebih dahulu agar DORA dapat mendeteksi celah penelitian dari literatur yang ditemukan."
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-fg-2">
            DORA menganalisis {formatInt(result.gaps.summary.papers_analyzed)} paper untuk mengidentifikasi{" "}
            <Term id="research-gap">research gap</Term> potensial.
          </p>

          {result.gaps.warning && (
            <Card padding="sm" className="text-xs text-fg-2 bg-subtle">
              {result.gaps.warning}
            </Card>
          )}

          {result.gaps.gaps.length === 0 ? (
            <Card padding="md">
              <p className="text-sm text-muted">
                Belum cukup pola untuk merumuskan research gap yang jelas. Coba perluas kata kunci pencarian.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {result.gaps.gaps.map((gap, i) => (
                <Card key={i} padding="md" className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge kind="info" label={gap.type.replaceAll("_", " ")} />
                    <h3 className="text-sm font-semibold text-fg">{gap.title}</h3>
                  </div>
                  <p className="text-xs text-fg-2 leading-relaxed">{gap.description}</p>
                  {gap.evidence && Object.keys(gap.evidence).length > 0 && (
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-line pt-2 text-[11px]">
                      {Object.entries(gap.evidence).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-muted">{k.replaceAll("_", " ")}</dt>
                          <dd className="font-medium text-fg">{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </Card>
              ))}
              <Card padding="md" className="bg-subtle space-y-1.5 text-xs">
                <p className="font-semibold text-fg">Catatan membaca research gap</p>
                <p className="text-fg-2">
                  Gap dihitung dari distribusi metode, tahun, dan topik pada paper yang berhasil ditemukan saja. Tinjau 5–10 paper teratas secara manual sebelum mengklaim kebaruan.
                </p>
              </Card>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        overline="Riset"
        title="Pustaka Akademik & Research Gap"
        lead="Telusuri literatur ilmiah, verifikasi peringkat SINTA atau indeks DOAJ/Scopus, dan identifikasi peluang riset baru."
      />

      <Card padding="md" className="space-y-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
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
            {cooldownSec > 0 ? `Tunggu ${cooldownSec}d` : "Cari Pustaka"}
          </Button>
        </form>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted mr-1">Saran dari dataset:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQueryText(s)}
                className="px-2.5 py-1 bg-subtle border border-line text-fg-2 hover:text-fg hover:border-fg-2 cursor-pointer"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {analysis && (
          <Checkbox
            label={`Urutkan sesuai kecocokan dengan dataset "${analysis.filename}"`}
            checked={matchDataset}
            onChange={(e) => setMatchDataset(e.target.checked)}
          />
        )}
      </Card>

      {searchError && (
        <ErrorState title="Pencarian literatur gagal" reason={searchError} />
      )}

      <Tabs
        items={tabItems}
        value={activeTab}
        onValueChange={(next) =>
          setSearchParams(next === "papers" ? {} : { tab: next })
        }
      />
    </div>
  );
}
