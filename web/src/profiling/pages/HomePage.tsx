import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowRight,
  GitFork as Github,
  Database,
  Workflow,
  BookOpen,
  Check,
  Copy,
  Monitor,
  Maximize2,
  Code2,
  GitPullRequest,
  ShieldCheck,
  Plus,
  Terminal,
  Cpu,
  HardDrive,
  Layers,
  Puzzle,
  FileCode2,
  Wrench,
  ChevronLeft,
  ChevronRight,
  Activity,
  Globe,
  Compass,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { productConfig } from '../config/product.config';
import type { FeatureItem } from '../types/product.types';
import { ContentDialog } from '../components/ContentDialog';
import {
  platformMeta,
  repositoryUrl,
  workspacePath,
  workspacePreviewPath,
} from '../config/site.config';
import {
  addonCategories,
  verifiedAddons,
  addonsCatalogMeta,
  type AddonCategoryId,
} from '../config/addons.config';

const flagshipModules = [
  {
    id: 'analysis-four-pillars',
    title: 'Pahami & visualisasikan data.',
    text: 'Audit kesehatan 4 pilar, eksplorasi 10 jenis grafik publikasi (PNG/SVG), cek matriks korelasi, hingga 16 uji hipotesis inferensial.',
    icon: Database,
    label: 'Kompas Empiris · Analisis',
    compass: 'empiris' as const,
  },
  {
    id: 'node-editor-visual',
    title: 'Rangkai pipeline & diskusi AI.',
    text: 'Susun pipeline ML visual dari 117+ palet node, jalankan notebook Python Pyodide di browser, atau berdiskusi dengan Tanya VELA AI/RAG.',
    icon: Workflow,
    label: 'Workspace Studio & AI',
    compass: 'utama' as const,
  },
  {
    id: 'academic-literature-sinta',
    title: 'Verifikasi pustaka & celah riset.',
    text: 'Cari paper lintas 6 provider ilmiah, cek akreditasi SINTA 1–6 terpisah dari DOAJ/Scopus, petakan Research Gap, dan cetak laporan A4.',
    icon: BookOpen,
    label: 'Kompas Literatur · SINTA',
    compass: 'literatur' as const,
  },
];

const heroViews = [
  {
    id: 'overview',
    label: 'Overview',
    stage: '01 · Kompas Utama & KPI Dataset',
    src: '/screenshots/overview.png',
    title: 'Overview · Pusat Kendali Riset VELA',
    summary:
      'Ringkasan dataset aktif (18.420 baris), diagnosis kualitas data, Peta Navigasi 4 tahap, rekomendasi ML, dan pintasan Kompas Literatur.',
    routeTo: '/workspace?preview',
  },
  {
    id: 'analysis',
    label: 'Analisis',
    stage: '02 · 4 Pilar Analisis & 10 Grafik',
    src: '/screenshots/analysis-visual.png',
    title: 'Analisis · Visualisasi 10 Grafik & Uji Inferensial',
    summary:
      'Eksplorasi sebaran fitur dengan ekspor PNG/SVG standar publikasi, matriks korelasi, sidik jari SHA-256, dan 16 uji hipotesis.',
    routeTo: '/analisis/visualisasi?preview',
  },
  {
    id: 'node-editor',
    label: 'Node Editor',
    stage: '03 · 117+ Node ML Visual',
    src: '/screenshots/node-editor.png',
    title: 'Node Editor · Pipeline Machine Learning Visual',
    summary:
      'Kanvas visual dengan palet 117+ node, preset Klasifikasi/Regresi/Clustering satu klik, validasi koneksi, dan ekspor artefak lengkap.',
    routeTo: '/node-editor?preview',
  },
  {
    id: 'research',
    label: 'Pustaka & AI',
    stage: '04 · SINTA/Scopus & Tanya VELA',
    src: '/screenshots/research.png',
    title: 'Pustaka Akademik · Verifikasi SINTA/Scopus & Research Gap',
    summary:
      'Pencarian literatur otomatis dari fingerprint dataset dengan pemeriksaan SINTA 1–6, keranjang sitasi BibTeX/RIS, dan pemetaan Research Gap.',
    routeTo: '/riset?preview',
  },
] as const;

const researchFlowSteps = [
  {
    step: '01',
    label: 'Cari / unggah data',
    detail: 'CSV, Excel, TSV, JSON atau katalog HF, Kaggle, Zenodo & OpenML',
    viewIndex: 0,
    compass: 'empiris' as const,
  },
  {
    step: '02',
    label: 'Kamus & bersihkan',
    detail: 'Spreadsheet pratinjau, studio cleaning & riwayat versi lokal',
    viewIndex: 0,
    compass: 'empiris' as const,
  },
  {
    step: '03',
    label: 'Analisis 4 pilar',
    detail: 'Kesehatan data, 10 grafik PNG/SVG, korelasi & 16 uji inferensial',
    viewIndex: 1,
    compass: 'empiris' as const,
  },
  {
    step: '04',
    label: 'ML & Studio visual',
    detail: 'ML Intelligence, 117+ Node Editor, Vision & Notebook Pyodide',
    viewIndex: 2,
    compass: 'empiris' as const,
  },
  {
    step: '05',
    label: 'Pustaka & SINTA',
    detail: '6 provider paper, akreditasi SINTA 1–6, BibTeX/RIS & Research Gap',
    viewIndex: 3,
    compass: 'literatur' as const,
  },
  {
    step: '06',
    label: 'Laporan akhir A4',
    detail: 'Kompilasi 7 bagian + narasi 6 paragraf siap cetak PDF / HTML',
    viewIndex: 3,
    compass: 'literatur' as const,
  },
] as const;

const categoryIcons: Record<AddonCategoryId, typeof Puzzle> = {
  plugin: Puzzle,
  integration: Layers,
  template: FileCode2,
  companion: Wrench,
};

const specIcons = {
  globe: Globe,
  cpu: Cpu,
  layers: Layers,
  'hard-drive': HardDrive,
} as const;

const previewCategories = [
  { id: 'all', label: `Semua (${productConfig.previews.length})` },
  {
    id: 'utama',
    label: 'Kompas Utama',
    tags: ['Overview', 'Tanya VELA', 'Pengaturan', 'Tentang VELA'],
  },
  {
    id: 'empiris',
    label: 'Eksplorasi Empiris',
    tags: [
      'Cari Dataset',
      'Dataset',
      'Kesehatan Data',
      'Statistik',
      'Visualisasi',
      'Uji Inferensial',
      'ML Intelligence',
      'Vision',
    ],
  },
  {
    id: 'studio',
    label: 'Workspace Studio',
    tags: ['Editor Python', 'Node Editor'],
  },
  {
    id: 'literatur',
    label: 'Eksplorasi Literatur',
    tags: ['Pustaka & SINTA', 'Research Gap', 'Laporan A4'],
  },
] as const;

type PreviewCategoryId = (typeof previewCategories)[number]['id'];

function CopyControl({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
      window.setTimeout(() => setStatus('idle'), 2400);
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="copy-control">
      <div className="copy-heading">
        <span>{label}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="copy-button"
          aria-label={`Salin ${label}`}
        >
          {status === 'copied' ? <Check size={14} /> : <Copy size={14} />}
          {status === 'copied' ? 'Tersalin' : 'Salin'}
        </button>
      </div>
      <code tabIndex={0}>{value}</code>
      <span className="copy-status" role="status">
        {status === 'error'
          ? 'Tidak dapat menyalin otomatis. Pilih perintah di atas lalu salin manual.'
          : status === 'copied'
            ? `${label} berhasil disalin.`
            : ''}
      </span>
    </div>
  );
}

function Screenshot({
  src,
  title,
  eager = false,
}: {
  src: string;
  title: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setFailed(false);
    if (imageRef.current?.complete && imageRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (failed) {
    return (
      <div className="image-fallback">
        <Monitor size={32} />
        <p>Pratinjau belum dapat dimuat.</p>
        <Link to={workspacePreviewPath}>Buka langsung di Workspace VELA</Link>
      </div>
    );
  }

  return (
    <div className={`screenshot-content ${loaded ? 'is-loaded' : ''}`}>
      <img
        ref={imageRef}
        src={src}
        alt={title}
        width="1440"
        height="900"
        loading={eager ? 'eager' : 'lazy'}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      {!loaded && (
        <span className="screenshot-loading" role="status">
          Memuat pratinjau antarmuka VELA…
        </span>
      )}
    </div>
  );
}

export function HomePage() {
  const [feature, setFeature] = useState<FeatureItem | null>(null);
  const [heroViewIndex, setHeroViewIndex] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [activeCategory, setActiveCategory] = useState<PreviewCategoryId>('all');
  const [scanPulse, setScanPulse] = useState(0);
  const [imageOpen, setImageOpen] = useState(false);
  const [imageTarget, setImageTarget] = useState<'hero' | 'gallery'>('gallery');
  const [guideTab, setGuideTab] = useState<'web-stack' | 'desktop'>('web-stack');

  const { features, previews, systemRequirements, installationGuides, faqList } =
    productConfig;
  const activeHeroView = heroViews[heroViewIndex];
  const activePreview = previews[previewIndex];
  const guide =
    installationGuides.find((g) => g.id === guideTab) ?? installationGuides[0];

  const openPreview = (target: 'hero' | 'gallery') => {
    setImageTarget(target);
    setImageOpen(true);
  };

  const prevPreview = () => {
    setPreviewIndex((prev) => (prev > 0 ? prev - 1 : previews.length - 1));
    setScanPulse((p) => p + 1);
  };

  const nextPreview = () => {
    setPreviewIndex((prev) => (prev < previews.length - 1 ? prev + 1 : 0));
    setScanPulse((p) => p + 1);
  };

  const handleCategorySelect = (catId: PreviewCategoryId) => {
    setActiveCategory(catId);
    if (catId === 'all') return;
    const cat = previewCategories.find((c) => c.id === catId);
    if (!cat || !('tags' in cat)) return;
    const firstMatch = previews.findIndex((p) =>
      (cat.tags as readonly string[]).includes(p.tag)
    );
    if (firstMatch !== -1) {
      setPreviewIndex(firstMatch);
      setScanPulse((p) => p + 1);
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setPreviewIndex((prev) => (prev > 0 ? prev - 1 : previews.length - 1));
        setScanPulse((p) => p + 1);
      }
      if (e.key === 'ArrowRight') {
        setPreviewIndex((prev) => (prev < previews.length - 1 ? prev + 1 : 0));
        setScanPulse((p) => p + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [previews.length]);

  return (
    <>
      <section id="hero" className="new-hero">
        <div className="hero-light" aria-hidden="true" />
        <div className="hero-orbital-backdrop" aria-hidden="true">
          <div className="hero-engine-centerpiece">
            <div className="engine-quantum-halo" />
            <div className="engine-radar-ring" />
            <svg className="engine-gyro-svg" viewBox="0 0 600 600" fill="none">
              <circle
                cx="300"
                cy="300"
                r="280"
                stroke="currentColor"
                strokeWidth="0.8"
                strokeDasharray="3 7"
                opacity="0.25"
                className="engine-spin-slow"
              />
              <circle
                cx="300"
                cy="300"
                r="230"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeDasharray="18 10 4 10"
                opacity="0.35"
                className="engine-spin-rev"
              />
              <ellipse
                cx="300"
                cy="300"
                rx="260"
                ry="110"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="8 6"
                opacity="0.28"
                className="engine-orbit-x"
              />
              <ellipse
                cx="300"
                cy="300"
                rx="110"
                ry="260"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="8 6"
                opacity="0.28"
                className="engine-orbit-y"
              />
              <circle cx="300" cy="300" r="160" stroke="currentColor" strokeWidth="1" opacity="0.2" />
              <circle
                cx="300"
                cy="300"
                r="90"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="24 16"
                opacity="0.38"
                className="engine-spin-medium"
              />
              <circle cx="300" cy="300" r="40" stroke="currentColor" strokeWidth="1" opacity="0.24" />
              <line
                x1="300"
                y1="20"
                x2="300"
                y2="580"
                stroke="currentColor"
                strokeWidth="0.75"
                strokeDasharray="4 8"
                opacity="0.22"
              />
              <line
                x1="20"
                y1="300"
                x2="580"
                y2="300"
                stroke="currentColor"
                strokeWidth="0.75"
                strokeDasharray="4 8"
                opacity="0.22"
              />
              <circle cx="300" cy="70" r="3.5" fill="currentColor" opacity="0.85" className="quantum-node pulse-dot-1" />
              <circle
                cx="530"
                cy="300"
                r="3.5"
                fill="currentColor"
                opacity="0.85"
                className="quantum-node quantum-node-literatur pulse-dot-2"
              />
              <circle cx="300" cy="530" r="3.5" fill="currentColor" opacity="0.85" className="quantum-node pulse-dot-3" />
              <circle
                cx="70"
                cy="300"
                r="3.5"
                fill="currentColor"
                opacity="0.85"
                className="quantum-node quantum-node-literatur pulse-dot-4"
              />
            </svg>
          </div>
        </div>

        <div className="site-container hero-inner">
          <div className="hero-compass-pill">
            <span className="pill-dot-empiris" aria-hidden="true" />
            <span>Eksplorasi Empiris</span>
            <span aria-hidden="true">×</span>
            <span className="pill-dot-literatur" aria-hidden="true" />
            <span>Eksplorasi Literatur</span>
          </div>

          <h1>
            Dari data empiris,
            <br />
            menuju <span>arah riset.</span>
          </h1>
          <p className="hero-lead">
            <strong>VELA</strong> (Visual Exploration &amp; Literature Assistant) menyatukan analisis data 4 pilar,
            <br className="desktop-break" /> pipeline ML visual, asisten AI Tanya VELA, dan verifikasi pustaka SINTA/Scopus dalam satu ruang kerja.
          </p>

          <div className="hero-actions">
            <Link className="button primary" to={workspacePath}>
              <Compass size={17} />
              <span>Buka Workspace VELA</span>
            </Link>
            <a className="button secondary" href="#preview">
              <span>Lihat {previews.length} ruang kerja</span>
              <ArrowRight size={16} />
            </a>
            <Link className="button tertiary" to={workspacePreviewPath}>
              <Sparkles size={15} />
              <span>Coba Mode Pratinjau</span>
              <span className="badge-beta">Live</span>
            </Link>
          </div>

          <div className="hero-caption">
            <span>VELA Web {platformMeta.version} · Paritas Desktop PySide6</span>
            <span className="caption-dot" />
            <span>Penyimpanan Lokal IndexedDB</span>
            <span className="caption-dot" />
            <a href="#github">Lisensi MIT (Open Source)</a>
          </div>

          <div className="hero-product-stage">
            <div
              className="hero-view-bar"
              role="toolbar"
              aria-label="Pilih tampilan ruang kerja VELA di hero"
            >
              <div className="hero-view-pill-cluster">
                <div className="hero-view-cluster-label">
                  <span className="cluster-beacon" aria-hidden="true" />
                  <span>Observatorium:</span>
                </div>
                <div className="hero-view-cluster-divider" aria-hidden="true" />
                <div className="hero-view-tabs">
                  {heroViews.map((view, idx) => (
                    <button
                      key={view.id}
                      type="button"
                      className="hero-view-tab"
                      aria-pressed={heroViewIndex === idx}
                      onClick={() => {
                        setHeroViewIndex(idx);
                        setActiveStep(idx === 0 ? 0 : idx === 1 ? 2 : idx === 2 ? 3 : 4);
                      }}
                    >
                      <span className="hero-view-tab-num">0{idx + 1}</span>
                      <span>{view.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="hero-product-frame">
              <div className="hero-frame-border-beam" aria-hidden="true" />
              <div className="product-frame-top">
                <div className="frame-window-title">
                  <span className="frame-decor-dots" aria-hidden="true">
                    <i className="dot-red" />
                    <i className="dot-yellow" />
                    <i className="dot-green" />
                  </span>
                  <img src="/vela-mark.png" width="16" height="16" alt="" />
                  <strong>VELA Web {platformMeta.version}</strong>
                  <span className="frame-stage-badge">{activeHeroView.stage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openPreview('hero')}
                  aria-label={`Perbesar pratinjau ${activeHeroView.label}`}
                >
                  <Maximize2 size={13} />
                  <span>Perbesar layar</span>
                </button>
              </div>
              <div className="hero-screenshot">
                <div key={`beam-${heroViewIndex}`} className="hero-scan-beam" aria-hidden="true" />
                <Screenshot
                  key={activeHeroView.id}
                  src={activeHeroView.src}
                  title={activeHeroView.title}
                  eager
                />
              </div>
              <div className="product-frame-footer">
                <p>
                  <strong>{activeHeroView.label}:</strong> {activeHeroView.summary}
                </p>
                <Link to={activeHeroView.routeTo} className="inline-link" style={{ minHeight: 'auto' }}>
                  <span>Buka modul ini</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="flow-strip-section"
        aria-label="Alur kerja riset 6 tahapan di VELA"
      >
        <div className="site-container flow-strip-inner">
          <div className="flow-strip-header">
            <span className="flow-context-tag">
              Cetak biru alur kerja riset 6 tahapan di VELA
            </span>
            <p>
              Pilih tahapan dari Kompas Empiris hingga Kompas Literatur untuk menyorot tampilan terkait di atas.
            </p>
          </div>
          <ol className="flow-steps-grid">
            {researchFlowSteps.map((item, idx) => {
              const isHighlighted = activeStep === idx;
              return (
                <li
                  key={item.step}
                  className={`flow-step-item ${item.compass === 'literatur' ? 'is-literatur' : ''} ${
                    isHighlighted ? 'is-active' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="flow-step-trigger"
                    aria-pressed={isHighlighted}
                    onClick={() => {
                      setHeroViewIndex(item.viewIndex);
                      setActiveStep(idx);
                    }}
                    aria-label={`Tampilkan ruang kerja untuk tahap ${item.label}`}
                  >
                    <span className="flow-step-num">{item.step}</span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="features" className="site-container content-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Dua Kompas. Satu Observatorium.</span>
            <h2>
              Lebih sedikit berpindah.
              <br />
              <span>Lebih dalam menemukan.</span>
            </h2>
          </div>
          <p>
            Terinspirasi dari rasi bintang Vela sebagai penunjuk navigasi, VELA menghubungkan eksplorasi data empiris dan telaah literatur akademik dalam satu ruang kerja terpadu.
          </p>
        </div>

        <div className="module-grid">
          {flagshipModules.map((module, index) => {
            const Icon = module.icon;
            const item = features.find((f) => f.id === module.id);
            return (
              <article
                className={`module-card ${module.compass === 'literatur' ? 'is-literatur' : ''}`}
                key={module.id}
              >
                <div className="module-top">
                  <Icon size={25} />
                  <span>0{index + 1}</span>
                </div>
                <span className="module-label">{module.label}</span>
                <h3>{module.title}</h3>
                <p>{module.text}</p>
                {item && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setFeature(item)}
                  >
                    <span>Pelajari modul</span>
                    <Plus size={16} />
                  </button>
                )}
              </article>
            );
          })}
        </div>

        <details className="all-features">
          <summary>
            Semua kemampuan bawaan VELA
            <span>
              {features.length} modul terpadu
              <Plus size={18} />
            </span>
          </summary>
          <div className="feature-directory">
            {features.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setFeature(item)}
              >
                <span className="feature-dir-left">
                  <span
                    className={`feature-dir-dot ${
                      item.compass === 'literatur' ? 'is-literatur' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.title}</span>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        </details>
      </section>

      <section className="workflow-section">
        <div className="site-container">
          <div className="node-pipeline-motion-banner" aria-hidden="true">
            <div className="pipeline-banner-header">
              <span className="pipeline-live-tag">
                <span className="pulse-dot" /> ALUR TERPADU DUAL-COMPASS VELA
              </span>
              <span className="pipeline-latency">
                EMPIRIS (CERULEAN) → LITERATUR (TERRACOTTA)
              </span>
            </div>
            <svg
              className="pipeline-graph-svg"
              viewBox="0 0 960 110"
              fill="none"
              preserveAspectRatio="xMidYMid meet"
            >
              <path d="M 180 55 C 240 55, 240 55, 300 55" className="wire-track" />
              <path d="M 180 55 C 240 55, 240 55, 300 55" className="wire-laser wire-laser-1" />

              <path d="M 440 55 C 500 55, 500 55, 560 55" className="wire-track" />
              <path d="M 440 55 C 500 55, 500 55, 560 55" className="wire-laser wire-laser-2" />

              <path d="M 700 55 C 760 55, 760 55, 820 55" className="wire-track" />
              <path d="M 700 55 C 760 55, 760 55, 820 55" className="wire-laser wire-laser-3" />

              <g className="node-group" transform="translate(40, 20)">
                <rect width="140" height="70" rx="8" className="node-box" />
                <circle cx="18" cy="24" r="4.5" className="node-port" />
                <text x="32" y="28" className="node-title">01 · DATASET</text>
                <text x="18" y="50" className="node-sub">CSV, Excel, HF, Kaggle</text>
              </g>

              <g className="node-group" transform="translate(300, 20)">
                <rect width="140" height="70" rx="8" className="node-box" />
                <circle cx="18" cy="24" r="4.5" className="node-port" />
                <text x="32" y="28" className="node-title">02 · 4-PILAR EDA</text>
                <text x="18" y="50" className="node-sub">10 Grafik, 16 Uji</text>
              </g>

              <g className="node-group" transform="translate(560, 20)">
                <rect width="140" height="70" rx="8" className="node-box active-node" />
                <circle cx="18" cy="24" r="4.5" className="node-port active-port" />
                <text x="32" y="28" className="node-title">03 · NODE &amp; AI</text>
                <text x="18" y="50" className="node-sub">117+ Node, Tanya VELA</text>
              </g>

              <g className="node-group" transform="translate(820, 20)">
                <rect width="140" height="70" rx="8" className="node-box literatur-node" />
                <circle cx="18" cy="24" r="4.5" className="node-port literatur-port" />
                <text x="32" y="28" className="node-title">04 · PUSTAKA &amp; A4</text>
                <text x="18" y="50" className="node-sub">SINTA, Gap, PDF A4</text>
              </g>
            </svg>
          </div>

          <div className="workflow-layout">
            <div className="workflow-copy">
              <span className="eyebrow">Workspace Studio · Visual &amp; Kode</span>
              <h2>
                Susun alurnya.
                <br />
                <span>Hubungkan nodenya.</span>
              </h2>
              <p>
                Visual Node Editor VELA menyediakan 117+ palet node machine learning lengkap dengan preset otomatis, validasi koneksi, Plugin ML, dan integrasi langsung ke Editor Python Pyodide.
              </p>
              <ul className="check-list">
                <li>
                  <Check size={16} />
                  <span>Preset Klasifikasi, Regresi &amp; Clustering siap pakai dalam satu klik</span>
                </li>
                <li>
                  <Check size={16} />
                  <span>Multi-pipeline dengan Undo/Redo, validasi koneksi &amp; dukungan Plugin ML</span>
                </li>
                <li>
                  <Check size={16} />
                  <span>Ekspor artefak .py, .ipynb, .pkl, .csv, .zip atau buka langsung di Editor</span>
                </li>
              </ul>
              <div className="workflow-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setFeature(
                      features.find((f) => f.id === 'node-editor-visual') || null
                    )
                  }
                >
                  <span>Detail Node Editor</span>
                  <ArrowUpRight size={17} />
                </button>
                <Link className="button secondary" to="/node-editor?preview">
                  <span>Coba Node Editor</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
            <div className="workflow-image">
              <div className="image-caption">
                <Workflow size={15} />
                <span>Visual Node Editor · 117 Palet Node</span>
                <span className="caption-spacer" />
                <span>VELA Studio</span>
              </div>
              <Screenshot
                src="/screenshots/node-editor.png"
                title="Pratinjau Visual Node Editor VELA dengan preset pipeline klasifikasi"
              />
            </div>
          </div>
        </div>
      </section>

      <section
        id="preview"
        className="site-container content-section preview-section"
        aria-labelledby="preview-heading"
      >
        <div className="section-heading centered-heading">
          <span className="eyebrow">
            <Activity size={13} className="motion-pulse-icon" /> Pratinjau Antarmuka VELA
          </span>
          <h2 id="preview-heading">
            Dirancang untuk presisi.
            <br />
            <span>Disusun untuk alur riset.</span>
          </h2>
          <p>
            Dokumentasi visual antarmuka asli VELA Web {platformMeta.version} di seluruh tahapan kerja — dari Overview, Tanya VELA AI, 4 Pilar Analisis, Vision, hingga Pustaka SINTA/Scopus dan Laporan A4.
          </p>
        </div>

        <div className="preview-theater">
          <div
            className="preview-filter-strip"
            role="tablist"
            aria-label="Kategori pratinjau VELA"
          >
            {previewCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat.id}
                className={`preview-filter-pill ${
                  activeCategory === cat.id ? 'is-active' : ''
                }`}
                onClick={() => handleCategorySelect(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="preview-hud-wrapper" key={scanPulse}>
            <div className="preview-hud-top">
              <div className="frame-decor-dots" aria-hidden="true">
                <i className="dot-red" />
                <i className="dot-yellow" />
                <i className="dot-green" />
              </div>
              <div className="hud-center-title">
                <span
                  className={`hud-tag-pill ${
                    activePreview.compass === 'literatur' ? 'is-literatur' : ''
                  }`}
                >
                  {activePreview.tag}
                </span>
                <strong>{activePreview.title}</strong>
              </div>
              <div className="hud-actions">
                <span className="hud-metric">
                  {previewIndex + 1} / {previews.length} · 16:10
                </span>
                <Link
                  to={activePreview.routeTo}
                  className="hud-expand-btn"
                  title={`Buka halaman ${activePreview.tag} di VELA`}
                >
                  <ExternalLink size={13} />
                  <span>Buka Modul</span>
                </Link>
                <button
                  type="button"
                  className="hud-expand-btn"
                  onClick={() => openPreview('gallery')}
                  aria-label={`Perbesar pratinjau ${activePreview.title} layar penuh`}
                >
                  <Maximize2 size={13} />
                  <span>Perbesar</span>
                </button>
              </div>
            </div>

            <div className="preview-screen-viewport">
              <Screenshot
                key={activePreview.id}
                src={activePreview.imageSrc}
                title={activePreview.title}
              />
            </div>

            <div className="preview-hud-bottom">
              <button
                type="button"
                className="hud-nav-btn prev"
                onClick={prevPreview}
                aria-label="Tampilan sebelumnya (Panah Kiri)"
              >
                <ChevronLeft size={18} />
                <span>Sebelumnya</span>
              </button>

              <div className="hud-progress-track" aria-hidden="true">
                <div
                  className="hud-progress-fill"
                  style={{
                    width: `${((previewIndex + 1) / previews.length) * 100}%`,
                  }}
                />
              </div>

              <button
                type="button"
                className="hud-nav-btn next"
                onClick={nextPreview}
                aria-label="Tampilan berikutnya (Panah Kanan)"
              >
                <span>Berikutnya</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div
            className="preview-thumb-strip"
            role="tablist"
            aria-label="Daftar pratinjau modul VELA"
          >
            {previews.map((item, index) => {
              const isCurrent = previewIndex === index;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  className={`preview-thumb-btn ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => {
                    setPreviewIndex(index);
                    setScanPulse((p) => p + 1);
                  }}
                  title={item.title}
                >
                  <span className="thumb-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="thumb-label">{item.tag}</span>
                </button>
              );
            })}
          </div>

          <div className="preview-meta-panel">
            <div className="preview-meta-copy">
              <span
                className={`preview-badge-lead ${
                  activePreview.compass === 'literatur' ? 'is-literatur' : ''
                }`}
              >
                {activePreview.badge || 'Modul VELA'}
              </span>
              <p>{activePreview.caption}</p>
            </div>
            <ul className="preview-capabilities-chips">
              {activePreview.details.map((detail, idx) => (
                <li key={idx}>
                  <Check size={13} />
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        id="addons"
        className="addons-section"
        aria-labelledby="addons-heading"
      >
        <div className="site-container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Ekosistem &amp; Ekstensi Modular</span>
              <h2 id="addons-heading">
                Ekosistem VELA.
                <br />
                <span>Perluas saat dibutuhkan.</span>
              </h2>
            </div>
            <p>
              VELA hadir lengkap sejak awal dengan konektor dataset, literatur, AI, dan studio analisis bawaan. Katalog ini mendokumentasikan arsitektur ekstensi resmi untuk riset lanjutan.
            </p>
          </div>

          <div
            className="addons-category-strip"
            aria-label="Kategori ekosistem ekstensi VELA"
          >
            {addonCategories.map((cat) => {
              const Icon = categoryIcons[cat.id];
              return (
                <div key={cat.id} className="addon-category-item">
                  <div className="addon-category-head">
                    <Icon size={18} />
                    <strong>{cat.label}</strong>
                  </div>
                  <p>{cat.description}</p>
                  <span className="addon-format-tag">{cat.exampleFormat}</span>
                </div>
              );
            })}
          </div>

          {verifiedAddons.length > 0 ? (
            <div className="addons-catalog-grid">
              {verifiedAddons.map((item) => (
                <article key={item.id} className="addon-card">
                  <div className="addon-card-top">
                    <span className="addon-type-badge">{item.category}</span>
                    <span className="addon-compat">
                      VELA {item.velaVersionCompatibility}
                    </span>
                  </div>
                  <h3>{item.name}</h3>
                  <p>{item.summary}</p>
                  <div className="addon-usage">
                    <strong>Cara penggunaan:</strong>
                    <span>{item.usageGuide}</span>
                  </div>
                  <div className="addon-actions">
                    <a
                      className="button secondary"
                      href={item.repositoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Repositori resmi
                      <ArrowUpRight size={15} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div
              className="addons-empty-state"
              role="region"
              aria-label="Status katalog ekstensi eksternal VELA"
            >
              <div className="addons-empty-main">
                <span className="addons-status-pill">
                  Status katalog · Diperiksa {addonsCatalogMeta.lastChecked}
                </span>
                <h3>Seluruh integrasi inti sudah tertanam di dalam VELA.</h3>
                <p>
                  Hingga pembaruan terakhir, belum ada paket add-on pihak ketiga mandiri yang diterbitkan terpisah dari repositori inti VELA. Semua kapabilitas utama dapat langsung digunakan tanpa pemasangan ekstensi tambahan.
                </p>
                <p className="addons-builtin-note">
                  Konektor katalog publik{' '}
                  <strong>Hugging Face, Kaggle, Zenodo, OpenML</strong>, indeks
                  ilmiah{' '}
                  <strong>
                    OpenAlex, Crossref, Semantic Scholar, Europe PMC, OpenAIRE,
                    Scopus, SINTA &amp; DOAJ
                  </strong>
                  , runtime <strong>Pyodide</strong>, asisten{' '}
                  <strong>Tanya VELA (Akademik Lokal / RAG DKB / Ollama / Gemini)</strong>
                  , serta dukungan plugin Node ML (<code>xgboost</code>,{' '}
                  <code>lightgbm</code>, <code>imbalanced-learn</code>,{' '}
                  <code>optuna</code>, <code>shap</code>) sudah terintegrasi
                  langsung di dalam ekosistem VELA.
                </p>
                <div className="addons-empty-actions">
                  <a
                    className="button secondary"
                    href={addonsCatalogMeta.mainRepositoryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Github size={16} />
                    <span>Periksa repositori VELA</span>
                    <ArrowUpRight size={15} />
                  </a>
                  <a
                    className="inline-link"
                    href={addonsCatalogMeta.submissionIssuesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Usulkan ekstensi lewat GitHub Issues</span>
                    <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>

              <div className="addons-verification-box">
                <h4>Kriteria verifikasi ekstensi</h4>
                <p>
                  Setiap ekstensi komunitas wajib memenuhi empat standar sebelum masuk katalog resmi VELA:
                </p>
                <ul className="check-list">
                  {addonsCatalogMeta.verificationCriteria.map((criterion) => (
                    <li key={criterion}>
                      <Check size={15} />
                      <span>{criterion}</span>
                    </li>
                  ))}
                </ul>
                <dl className="addons-schema-preview">
                  <div>
                    <dt>Cakupan ekosistem</dt>
                    <dd>Plugin Node ML · Konektor AI/Literatur · Preset .vela.json · Studio DKB</dd>
                  </div>
                  <div>
                    <dt>Sumber rujukan</dt>
                    <dd>
                      GitHub {platformMeta.repositorySlug} ({platformMeta.version})
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </div>
      </section>

      <section id="access" className="download-section">
        <div className="site-container download-layout">
          <div>
            <span className="eyebrow">Akses Instan · Web &amp; Lokal</span>
            <h2>
              Siap menavigasi
              <br />
              <span>data &amp; literatur Anda?</span>
            </h2>
            <p>
              Masuk langsung ke ruang kerja VELA Web dari browser yang sama, coba data contoh tanpa perlu menyalakan server, atau jalankan stack lengkap (FastAPI + Vite + Desktop PySide6) secara lokal dari repositori resmi.
            </p>
            <div className="download-facts">
              <span>
                <Globe size={17} />
                VELA Web {platformMeta.version}
              </span>
              <span>
                <HardDrive size={17} />
                IndexedDB Lokal (Tanpa Akun)
              </span>
              <span>
                <Code2 size={17} />
                MIT Open Source
              </span>
            </div>

            <div className="web-access-box">
              <div className="web-access-header">
                <span className="badge-beta badge-literatur">INSTAN</span>
                <strong>Coba Mode Pratinjau Tanpa Backend</strong>
              </div>
              <p>
                Eksplorasi seluruh tampilan Overview, Analisis 4 Pilar, ML Intelligence, Laporan A4, Editor Python Pyodide, dan Tanya VELA memakai dataset contoh 18.420 baris secara instan.
              </p>
              <Link className="button primary web-button" to={workspacePreviewPath}>
                <Sparkles size={15} />
                <span>Buka Mode Pratinjau</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <a className="inline-link" href="#installation">
              <span>Lihat panduan lengkap jalankan lokal (FastAPI &amp; Desktop)</span>
              <ArrowRight size={16} />
            </a>
          </div>

          <div className="download-cards-container">
            <div className="download-card">
              <div className="download-card-heading">
                <span className="download-icon">
                  <Compass size={22} />
                </span>
                <div className="download-card-title-group">
                  <strong>VELA Web Workspace</strong>
                  <small>Terintegrasi langsung · Dual-Compass Observatory</small>
                </div>
                <span className="release-label">{platformMeta.version}</span>
              </div>
              <div className="download-file">
                {platformMeta.webStack} · {platformMeta.desktopParity}
              </div>
              <dl className="release-facts">
                <div>
                  <dt>Versi Web</dt>
                  <dd>{platformMeta.version}</dd>
                </div>
                <div>
                  <dt>Modul Utama</dt>
                  <dd>{features.length} Ruang Kerja</dd>
                </div>
                <div>
                  <dt>Lisensi</dt>
                  <dd>MIT (Gratis)</dd>
                </div>
              </dl>
              <Link className="button primary full-width" to={workspacePath}>
                <Compass size={16} />
                <span>Masuk ke Workspace VELA</span>
                <ArrowRight size={15} />
              </Link>
              <p className="download-origin">
                <ShieldCheck size={14} />
                Terhubung langsung dalam satu aplikasi · Tanpa login
              </p>
              <details className="checksum-details">
                <summary>
                  <span>Perintah cepat jalankan stack lokal</span>
                  <Plus size={15} />
                </summary>
                <CopyControl
                  value={`git clone ${repositoryUrl}.git && cd VELA`}
                  label="1. Clone Repositori"
                />
                <CopyControl
                  value={`.\\.venv\\Scripts\\python.exe -m uvicorn backend.web_api:app --host 127.0.0.1 --port 8000 --reload`}
                  label="2. Jalankan Backend FastAPI"
                />
                <CopyControl value="npm run dev" label="3. Jalankan Frontend VELA" />
              </details>
            </div>

            <div className="local-engine-card">
              <div className="web-access-header">
                <span className="badge-beta">DESKTOP PARITY</span>
                <strong>Butuh Aplikasi Desktop Offline (PySide6)?</strong>
              </div>
              <p>
                Repositori VELA menyertakan versi desktop native (<code>run.py</code>) yang berbagi mesin Python sama untuk riset offline, SQLite lokal, dan Studio AI Ollama/DKB.
              </p>
              <a
                className="inline-link"
                href="#installation"
                onClick={() => setGuideTab('desktop')}
                style={{ minHeight: 36 }}
              >
                <Terminal size={15} />
                <span>Buka panduan menjalankan Desktop (run.py)</span>
                <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="requirements" className="site-container requirements-section-new">
        <div>
          <span className="eyebrow">Spesifikasi Lingkungan</span>
          <h2>
            Pastikan perangkat
            <br />
            Anda siap.
          </h2>
          <p>
            VELA Web dapat diakses langsung lewat browser modern. Untuk analisis dataset penuh, pelatihan ML, dan paritas desktop lokal, siapkan runtime Python &amp; Node.js berikut.
          </p>
        </div>
        <div className="spec-grid">
          {systemRequirements.map((req) => {
            const Icon = specIcons[req.icon];
            return (
              <article className="spec-card" key={req.id}>
                <div className="spec-card-head">
                  <span className="spec-icon-badge">
                    <Icon size={18} />
                  </span>
                  <span className="spec-category-pill">{req.category}</span>
                </div>
                <div className="spec-card-body">
                  <strong>{req.headline}</strong>
                  <p>{req.detail}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        id="installation"
        className="site-container content-section installation-new"
      >
        <div className="installation-card-shell">
          <div className="installation-header">
            <div className="installation-header-copy">
              <span className="eyebrow">Panduan Instalasi Lokal</span>
              <h2>Mulai dari sini.</h2>
              <p>
                Ikuti langkah resmi dari repositori VELA untuk menjalankan mode Web lengkap (FastAPI + Vite) atau meluncurkan aplikasi Desktop PySide6 secara lokal.
              </p>
            </div>
            <div className="installation-tab-wrapper">
              <div
                className="segmented-control"
                role="group"
                aria-label="Pilih mode instalasi VELA"
              >
                <button
                  type="button"
                  aria-pressed={guideTab === 'web-stack'}
                  onClick={() => setGuideTab('web-stack')}
                >
                  <Globe size={15} />
                  <span>VELA Web (FastAPI + Vite)</span>
                </button>
                <button
                  type="button"
                  aria-pressed={guideTab === 'desktop'}
                  onClick={() => setGuideTab('desktop')}
                >
                  <Monitor size={15} />
                  <span>Desktop (PySide6)</span>
                </button>
              </div>
            </div>
          </div>

          <ol className="installation-steps-grid">
            {guide.steps.map((step, index) => (
              <li
                key={`${guide.id}-${step.step}`}
                className="installation-step-card"
              >
                <div className="step-card-top">
                  <span className="step-badge">Langkah 0{index + 1}</span>
                  <span className="step-counter">0{index + 1}</span>
                </div>
                <div className="step-card-content">
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                  {step.codeSnippet && (
                    <CopyControl
                      value={step.codeSnippet}
                      label={
                        step.extraSnippet
                          ? 'Terminal 1 — Backend API (FastAPI)'
                          : `Perintah langkah ${index + 1}`
                      }
                    />
                  )}
                  {step.extraSnippet && (
                    <CopyControl
                      value={step.extraSnippet.code}
                      label={step.extraSnippet.label}
                    />
                  )}
                </div>
              </li>
            ))}
          </ol>

          <div className="installation-footer-note">
            <div className="note-icon-wrap">
              <ShieldCheck size={18} />
            </div>
            <div className="note-text-wrap">
              <strong>Catatan Jalankan Pertama:</strong>{' '}
              <span>{guide.firstRunTip}</span>{' '}
              <span>{guide.troubleshootingTip}</span>
            </div>
          </div>
        </div>
      </section>

      <section id="github" className="site-container repository-section">
        <div className="repository-panel">
          <div className="repo-heading">
            <Github size={28} />
            <span>Repositori Resmi VELA · Kode sumber Web, Backend &amp; Desktop</span>
          </div>
          <div className="repo-layout">
            <div>
              <h2>
                Kenali yang bekerja
                <br />
                <span>di balik layar.</span>
              </h2>
              <p>
                Seluruh kode sumber VELA — mulai dari antarmuka React 19, backend FastAPI, mesin analisis Python, pipeline Tanya VELA RAG, hingga aplikasi desktop PySide6 — tersedia terbuka dengan lisensi MIT.
              </p>
              <div className="repo-primary-actions">
                <a
                  className="button primary"
                  href={repositoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Github size={17} />
                  <span>Buka repositori VELA</span>
                  <ArrowUpRight size={17} />
                </a>
                <Link className="button secondary" to="/tim">
                  <span>Profil tim pengembang</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            <div className="repo-links">
              <a
                href={repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  <Code2 size={20} />
                  <span>
                    <strong>Kode sumber terpadu (Monorepo)</strong>
                    <small>
                      Frontend web/, API backend/, mesin Python app/, dan dokumentasi
                    </small>
                  </span>
                </span>
                <ArrowUpRight size={19} />
              </a>
              <a
                href={`${repositoryUrl}/commits/main`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  <Layers size={20} />
                  <span>
                    <strong>Riwayat pembaruan &amp; paritas fitur</strong>
                    <small>
                      Ikuti perkembangan terbaru VELA Web {platformMeta.version} &amp; Desktop
                    </small>
                  </span>
                </span>
                <ArrowUpRight size={19} />
              </a>
              <a
                href={`${repositoryUrl}/issues`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  <GitPullRequest size={20} />
                  <span>
                    <strong>Pelaporan masalah (Issues)</strong>
                    <small>
                      Laporkan bug, kendala instalasi, atau usulan fitur baru VELA
                    </small>
                  </span>
                </span>
                <ArrowUpRight size={19} />
              </a>
              <Link to="/tim">
                <span>
                  <BookOpen size={20} />
                  <span>
                    <strong>Tim pengembang Metriks Studio</strong>
                    <small>
                      Kenali kontributor dan pembagian peran di balik VELA
                    </small>
                  </span>
                </span>
                <ArrowRight size={19} />
              </Link>
            </div>
          </div>

          <div className="repo-distinction-bar">
            <div className="repo-distinction-item">
              <span className="repo-distinction-label">
                Repositori Resmi Platform VELA (Web + Backend + Desktop)
              </span>
              <a
                href={repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{platformMeta.repositorySlug}</span>
                <ArrowUpRight size={14} />
              </a>
              <small>
                {platformMeta.webStack} · {platformMeta.desktopParity} ·{' '}
                {platformMeta.license}
              </small>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="site-container faq-new">
        <div>
          <span className="eyebrow">Hal yang mungkin Anda tanyakan</span>
          <h2>
            Sebelum melangkah
            <br />
            lebih jauh.
          </h2>
          <p>
            Jawaban ringkas mengenai arsitektur Dual-Compass VELA, Tanya VELA AI, privasi lokal IndexedDB, dan cara menjalankan stack lokal.
          </p>
          <a className="inline-link" href="#github">
            <span>Punya pertanyaan lain? Buka bagian Repositori</span>
            <ArrowRight size={16} />
          </a>
        </div>
        <div className="faq-list">
          {faqList.map((faq) => (
            <details key={faq.id}>
              <summary>
                <span>{faq.question}</span>
                <Plus size={18} />
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {feature && (
        <ContentDialog
          title={feature.title}
          onClose={() => setFeature(null)}
        >
          <span className="dialog-scope">{feature.executionScope}</span>
          <p>{feature.description}</p>
          <ul className="dialog-capabilities">
            {feature.capabilities?.map((item) => (
              <li key={item}>
                <Check size={16} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          {feature.routeTo && (
            <div className="dialog-footer-action">
              <Link
                to={`${feature.routeTo}${
                  feature.routeTo.includes('?') ? '&' : '?'
                }preview`}
                className="button primary"
                onClick={() => setFeature(null)}
              >
                <span>Buka Modul di VELA</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </ContentDialog>
      )}

      {imageOpen && (
        <ContentDialog
          title={
            imageTarget === 'hero' ? activeHeroView.title : activePreview.title
          }
          onClose={() => setImageOpen(false)}
          wide
        >
          <Screenshot
            src={
              imageTarget === 'hero'
                ? activeHeroView.src
                : activePreview.imageSrc
            }
            title={
              imageTarget === 'hero'
                ? activeHeroView.title
                : activePreview.title
            }
            eager
          />
        </ContentDialog>
      )}
    </>
  );
}
