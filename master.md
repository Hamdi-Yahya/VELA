# DORA — Master Reference Document

> Dokumen ini berisi seluruh informasi penting project DORA (Data Overview & Research Assistant) untuk keperluan brainstorming redesign UI/UX. **Tidak ada file yang diubah dalam pembuatan dokumen ini.**

---

## 1. IDENTITAS PROJECT

| Field | Value |
|---|---|
| Nama Aplikasi | **DORA** — Data Overview & Research Assistant |
| Repository | `NezzyGremory/Dataset-Research` |
| Lisensi | MIT |
| Versi Web | `7.0.0` (beta) |
| Author | Abdul Muhis |
| Studio | Metriks Studio |
| Tim Design | Lyra Anindita Ferani, Muchammad Soufwan Fauzi |
| Tim Design & Web Dev | Ahmad Turmudi |
| Analysis & Design | Muhammad Zaki Musyaffa |
| Academic Supervisor | Rohmad Abidin, M.Kom. |

---

## 2. ARSITEKTUR TINGKAT TINGGI

DORA punya **dua delivery channel** yang berbagi backend logic yang sama:

```
┌───────────────────────────────────┐     ┌──────────────────────────────────┐
│       DESKTOP APPLICATION         │     │          WEB BETA                │
│  Python + PySide6 (Qt6)           │     │  React + TypeScript + Vite       │
│  run.py → app/main.py             │     │  web/src/App.tsx                 │
│  Full features, offline capable   │     │  Subset features, requires API   │
└──────────┬────────────────────────┘     └────────────┬───────────────────┘
           │ direct import                              │ HTTP API calls
           ▼                                            ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                     SHARED PYTHON BACKEND                                │
│  app/analyzer/   — Data loading, profiling, statistics, quality          │
│  app/ml/         — Task detection, method recommendation, evaluation     │
│  app/research/   — Academic paper search, ranking, trends, gaps          │
│  app/ai/         — LLM manager, RAG, knowledge base, explainers         │
│  app/nlp/        — Domain detection, keywords, similarity                │
│  app/vision/     — Image analysis (desktop only)                         │
│  app/storage/    — SQLite database, project repository, versioning       │
│  app/reports/    — Report generation (HTML template)                     │
│  app/dataset_search/ — Kaggle & HuggingFace search clients               │
└──────────────────────────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  backend/web_api.py  — FastAPI server yang expose shared backend ke web  │
│  Port default: 8000                                                      │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 3. TECH STACK LENGKAP

### Desktop
| Layer | Technology |
|---|---|
| Language | Python |
| GUI Framework | PySide6 (Qt6) |
| Data Processing | pandas, NumPy, SciPy, scikit-learn, PyArrow |
| Charting | Matplotlib (FigureCanvasQTAgg) |
| HTTP Client | httpx |
| Database | SQLite (native) |
| Template | Jinja2 |
| File Formats | CSV, TSV, XLSX/XLS (openpyxl, xlrd), JSON/JSONL, Parquet |
| Vision | OpenCV (headless), Pillow |
| AI/LLM | Ollama (local), Gemini API (optional) |
| Build | PyInstaller, Inno Setup |
| Env | python-dotenv |

### Web Beta
| Layer | Technology |
|---|---|
| Frontend | React 19.1, TypeScript 5.9, Vite 7.1 |
| Fonts | Inter Variable, Plus Jakarta Sans Variable |
| Backend API | FastAPI 0.143, Uvicorn 0.54 |
| Data Processing | pandas 3.0.5, NumPy 2.5.3 |
| HTTP Client | httpx 0.28 |
| Deployment | Render (Blueprint in `render.yaml`), Netlify (alternative) |
| File Format | CSV only (max 10 MB) |

### Dependencies Summary
| File | Purpose |
|---|---|
| `requirements.txt` | Desktop: PySide6, pandas, numpy, python-dotenv, httpx, scikit-learn, scipy, pyarrow, openpyxl, xlrd, jinja2, matplotlib, pytest, Pillow, opencv-python-headless, PyInstaller |
| `requirements-web.txt` | Web API: fastapi, uvicorn, pandas, numpy, httpx (all pinned) |
| `requirements_ai.txt` | AI/LLM dependencies |
| `requirements_training.txt` | Training-related dependencies |
| `requirements_qlora.txt` | QLoRA fine-tuning dependencies |
| `requirements-build.txt` | Windows packaging dependencies |
| `web/package.json` | react, react-dom, @vitejs/plugin-react, typescript, vite |

---

## 4. FOLDER STRUCTURE

```
.
├── app/                          # Shared Python backend & desktop UI
│   ├── main.py                   # App entry: splash screen, MainWindow loader
│   ├── ai/                       # AI/LLM integration (15 files)
│   │   ├── adapter_runtime.py    # PEFT adapter runtime management
│   │   ├── conversation_store.py # Chat history SQLite storage
│   │   ├── evaluation_benchmark.py # TDEB benchmark evaluator
│   │   ├── fine_tuning.py        # SFT + LoRA/QLoRA fine-tuning engine
│   │   ├── gemini_explainer.py   # Google Gemini API explainer
│   │   ├── knowledge_base.py    # Dora Knowledge Base (DKB) with FTS5
│   │   ├── llm_manager.py       # Ollama model inventory & chat
│   │   ├── local_explainer.py   # Rule-based local academic explainer
│   │   ├── model_registry.py    # Model registry & spec management
│   │   ├── model_versioning.py  # Adapter versioning & merge
│   │   ├── rag_pipeline.py      # RAG: retrieval + citation + refusal
│   │   ├── research_gap_explainer.py # Research gap explanation
│   │   ├── tdid_dataset.py      # TDID dataset builder & snapshot
│   │   └── tool_calling.py      # Read-only tools for chat assistant
│   │
│   ├── analyzer/                 # Data analysis engine (14 files)
│   │   ├── loader.py            # DatasetLoader (CSV, TSV, XLSX, JSON, Parquet)
│   │   ├── profiler.py          # DatasetProfiler (shape, types, memory)
│   │   ├── statistics.py        # DatasetStatistics (descriptive stats)
│   │   ├── inferential_statistics.py # Statistical tests
│   │   ├── missing_values.py    # MissingValueAnalyzer + impute/drop helpers
│   │   ├── cleaner.py           # CleanResult, drop_missing, export_cleaned_csv
│   │   ├── duplicates.py        # DuplicateAnalyzer
│   │   ├── outliers.py          # OutlierAnalyzer (IQR-based)
│   │   ├── correlations.py      # CorrelationAnalyzer
│   │   ├── relationships.py     # RelationshipAnalyzer
│   │   ├── fingerprint.py       # DatasetFingerprint (hash + representation)
│   │   ├── data_quality.py      # DataQualityDiagnoser (severity-based)
│   │   └── ml_readiness.py      # ML readiness assessment
│   │
│   ├── core/                     # App configuration (5 files)
│   │   ├── config.py            # get_project_root, get_data_dir, init_environment
│   │   ├── constants.py         # SUPPORTED_DATASET_EXTENSIONS, MAX_DATASET_SIZE_MB=100, PREVIEW_ROWS=10
│   │   ├── exceptions.py        # DatasetLoadError, etc.
│   │   ├── logger.py            # Logging setup
│   │   └── runtime_packages.py  # Runtime package management (frozen builds)
│   │
│   ├── dataset_search/           # Online dataset discovery (3 files)
│   │   ├── huggingface.py       # HuggingFace datasets API client
│   │   ├── kaggle.py            # Kaggle API client
│   │   └── README.md            # Documentation
│   │
│   ├── ml/                       # Machine learning (17 files incl. graph/)
│   │   ├── evaluation.py        # Model evaluation metrics
│   │   ├── intelligence.py      # ML Intelligence engine (orchestrator)
│   │   ├── method_info.py       # Method catalog (get_all_methods)
│   │   ├── method_recommender.py # MethodRecommender (scoring logic)
│   │   ├── neural_estimators.py # Neural network estimators
│   │   ├── registry.py          # ModelRegistry (model specs)
│   │   ├── target_detector.py   # Target column detection
│   │   ├── task_detector.py     # MLTaskDetector (TASK_LABELS)
│   │   └── graph/               # Visual Node Editor pipeline engine
│   │       ├── engine.py        # Graph execution engine
│   │       ├── exporter.py      # Code/notebook export from graph
│   │       ├── node_registry.py # Available node types
│   │       ├── plugins.py       # Graph plugin system
│   │       ├── project.py       # Graph project save/load
│   │       ├── task_detector.py # Task detection within graph
│   │       └── dependencies.py  # Node dependency resolution
│   │
│   ├── nlp/                      # NLP utilities (4 files)
│   │   ├── domain_detector.py   # Domain detection from text
│   │   ├── keyword_extractor.py # Keyword extraction
│   │   ├── similarity.py        # Text similarity computation
│   │   └── embeddings.py        # (empty placeholder)
│   │
│   ├── reports/                  # Report generation (2 files + template)
│   │   ├── generator.py         # ReportGenerator
│   │   └── templates/report.html # Jinja2 HTML template
│   │
│   ├── research/                 # Academic research module (19 files)
│   │   ├── search.py            # AcademicSearchEngine (orchestrator)
│   │   ├── crossref.py          # Crossref API adapter
│   │   ├── europe_pmc.py        # Europe PMC API adapter
│   │   ├── openaire.py          # OpenAIRE API adapter
│   │   ├── openalex.py          # OpenAlex API adapter
│   │   ├── semantic_scholar.py  # Semantic Scholar API adapter
│   │   ├── scopus.py            # Scopus API adapter
│   │   ├── paper.py             # Paper data model
│   │   ├── ranking.py           # PaperRanker
│   │   ├── deduplication.py     # Paper deduplication
│   │   ├── query_builder.py     # Search query builder
│   │   ├── gap_analyzer.py      # ResearchGapAnalyzer
│   │   ├── landscape.py         # ResearchLandscapeAnalyzer
│   │   ├── trend_analyzer.py    # ResearchTrendAnalyzer
│   │   ├── intelligence.py      # Research Intelligence engine
│   │   ├── journal_index_verifier.py # Journal index verification
│   │   ├── accreditation_verifier.py # Accreditation check
│   │   └── sinta_verifier.py    # SINTA directory verification
│   │
│   ├── storage/                  # Persistence layer (5 files)
│   │   ├── database.py          # Database (SQLite wrapper)
│   │   ├── project_repository.py # ProjectRepository
│   │   ├── research_service.py  # ResearchService
│   │   ├── version_manager.py   # DatasetVersionManager
│   │   └── version_models.py    # DatasetVersion, TransformationRecord
│   │
│   ├── ui/                       # Desktop PySide6 UI (25+ files)
│   │   ├── main_window.py       # MainWindow (17,692 lines — the MASSIVE core)
│   │   ├── dashboard.py         # Dashboard view
│   │   ├── upload_page.py       # Upload page
│   │   ├── upload_loaded_page.py # Post-upload view
│   │   ├── overview_page.py     # Overview page
│   │   ├── overview_empty_page.py # Empty state overview
│   │   ├── analysis_page.py     # Analysis page
│   │   ├── dataset_preview_page.py # Dataset preview
│   │   ├── dataset_search_page.py # Dataset search UI
│   │   ├── ml_page.py           # ML Intelligence page
│   │   ├── ml_run_options_dialog.py # ML run options dialog
│   │   ├── research_page.py     # Research page
│   │   ├── tanya_dora_page.py   # Tanya DORA (AI chat) page
│   │   ├── tanya_dora_management_page.py # DORA Studio (6 tabs)
│   │   ├── vision_intelligence_page.py # Vision Intelligence
│   │   ├── about_page.py        # About page
│   │   ├── editor_analysis_page.py # Notebook-style editor
│   │   ├── editor_notebook_kernel.py # Notebook kernel process
│   │   ├── missing_values_dialogs.py # Drop/impute dialogs
│   │   ├── startup_splash.py    # Startup splash screen
│   │   ├── style_utils.py       # apply_card_shadow, render_icon_pixmap
│   │   ├── scale.py             # ScaleManager, ui_px, scale_stylesheet
│   │   ├── gemini_subprocess.py # Gemini API subprocess
│   │   ├── app.qss              # QSS stylesheet (desktop)
│   │   ├── node_editor/         # Visual node editor UI
│   │   ├── styles/              # credits.qss, theme.qss
│   │   ├── views/               # Credits page, overlay
│   │   └── assets/              # Icons (SVG), fonts, images
│   │
│   └── vision/                   # Image/vision analysis (5 files)
│       ├── analyzer.py          # Image analysis engine
│       ├── image_classifier.py  # Image classification
│       ├── readiness.py         # Vision readiness check
│       ├── recommendations.py   # Vision recommendations
│       └── storage.py           # Vision data storage
│
├── backend/                      # FastAPI web API
│   ├── web_api.py               # Main API server (762 lines)
│   └── .env.example             # Env template
│
├── web/                          # React web client
│   ├── src/
│   │   ├── App.tsx              # Root component (router, state, API calls)
│   │   ├── main.tsx             # React entry point
│   │   ├── app.css              # 4,163 lines of CSS (design tokens + all styles)
│   │   ├── env.d.ts             # Vite env types
│   │   ├── components/
│   │   │   ├── Ambient.tsx      # Background ambient animation + DataStack
│   │   │   ├── Icons.tsx        # SVG icon components
│   │   │   ├── MlPanels.tsx     # ML task + recommendation panels
│   │   │   └── PageHeader.tsx   # Reusable page header + EmptyState
│   │   ├── pages/
│   │   │   ├── Overview.tsx     # Upload + overview dashboard
│   │   │   ├── Analysis.tsx     # 8-tab analysis (diagnosis, stats, dist, etc.)
│   │   │   ├── Dataset.tsx      # Data dictionary + preview + cleaning
│   │   │   ├── DatasetSearch.tsx # Multi-source dataset discovery
│   │   │   ├── Ml.tsx           # ML Intelligence page
│   │   │   ├── Research.tsx     # Papers + landscape + gaps (3 tabs)
│   │   │   └── Report.tsx       # Printable research report
│   │   ├── lib/
│   │   │   ├── types.ts         # All TypeScript type definitions (255 lines)
│   │   │   ├── format.ts        # Number/text formatting helpers
│   │   │   └── motion.ts        # Scroll reveal + animation hooks
│   │   └── dev/
│   │       └── preview.ts       # Dev preview data for testing
│   ├── public/
│   │   ├── dora-mark.png        # Brand logo
│   │   ├── _redirects            # Netlify redirects
│   │   └── fonts/               # Inter, Plus Jakarta Sans
│   ├── netlify/functions/
│   │   └── datasets-search.mjs  # Netlify serverless function
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── netlify.toml
│
├── evaluation/                   # Evaluation suite (12 files)
├── tests/                        # 76 test files
├── docs/                         # Documentation (20+ docs under tanya_dora/)
├── installer/                    # Inno Setup definition
├── scripts/                      # Utility scripts
├── tools/                        # Screenshot/documentation tools
└── assets/                       # README illustrations
```

---

## 5. WEB API ENDPOINTS (backend/web_api.py)

Ini adalah **satu-satunya interface** antara web frontend dan backend Python. Semua endpoint ini harus tetap kompatibel saat redesign UI.

| Method | Path | Input | Output | Purpose |
|---|---|---|---|---|
| `GET` | `/api/health` | — | `{"status": "ok"}` | Health check |
| `GET` | `/api/ml/catalog` | — | `{tasks, methods}` | ML method catalog (task labels + all methods) |
| `POST` | `/api/datasets/profile` | File upload (CSV, octet-stream) + `?filename=` | `{filename, profile, column_names, preview, ml_intelligence}` | Quick profile only |
| `POST` | `/api/datasets/analyze` | File upload (CSV, octet-stream) + `?filename=` | Full `DatasetAnalysis` object | Complete analysis |
| `POST` | `/api/datasets/clean` | File upload + `?filename=&strategy=&columns=` | CSV file download + `X-Dora-Report` header (base64 JSON) | Clean dataset |
| `GET` | `/api/datasets/search` | `?q=&sources=&limit=` | `{query, count, results[]}` | Multi-source dataset search |
| `POST` | `/api/research/search` | JSON body: `{query, limit, fingerprint?, ml_result?}` | `{papers, landscape, trend, gaps, ...}` | Academic literature search |

### API Constraints
- Max upload: **10 MB** (web), **100 MB** (desktop)
- Supported format (web): **CSV only**
- Max analysis columns: **120**
- Max correlation columns: **24**
- Max distribution columns: **60**
- Preview rows: **50**
- Rate limits: 10 profile req/min, 6 research req/min (per IP)
- Research cache: 10 min TTL, 32 entries
- Single analysis slot (BoundedSemaphore(1))
- Dataset search sources: `huggingface`, `kaggle`, `zenodo`, `openml`

### API Response Types (TypeScript — web/src/lib/types.ts)

```typescript
// Core types yang dikonsumsi oleh semua halaman web:

DatasetProfile {
  filename, profile: {rows, columns, memory_usage, duplicate_rows,
    missing_values, numeric_columns, categorical_columns, datetime_columns},
  column_names[], preview[], ml_intelligence
}

DatasetAnalysis extends DatasetProfile {
  statistics: ColumnStat[],
  missing_values: MissingStat[],
  outliers: OutlierStat[],
  duplicates: {duplicate_count, duplicate_percentage},
  duplicates_detail: {count, rows[]},
  distributions: ColumnDistribution[],
  correlations: {columns[], values[][]},
  fingerprint: DatasetFingerprint,
  quality: QualityItem[],
  limits: {columns_total, columns_analyzed, rows_total, truncated}
}

MlInsights {
  status, task_detection: {primary_task?, tasks[], message?},
  recommendation: {recommendations[], recommendation_count, message},
  evaluation_status
}

ResearchResult {
  status, query, papers: ResearchPaper[],
  result_count, candidate_count, sources[], provider_status,
  message, ranked, landscape, trend, gaps, cached
}

CleanReport {
  strategy, rows_before, rows_after, rows_dropped, percent_dropped,
  columns_after, missing_before, missing_after,
  imputed_columns[], cells_imputed, dropped_empty_columns[], warnings[]
}
```

---

## 6. WEB FRONTEND — NAVIGASI & HALAMAN

### Navigation Structure (App.tsx)

```
SIDEBAR
├── RUANG KERJA
│   ├── Dataset Search      (page: "datasetsearch")  — always enabled
│   ├── Dataset             (page: "dataset")         — requires dataset
│   ├── Analysis            (page: "analysis")        — requires dataset
│   ├── ML Intelligence     (page: "ml")              — requires dataset
│   └── Overview            (page: "overview")        — always enabled (default)
├── RISET & PUBLIKASI
│   ├── Academic Research   (page: "research")        — always enabled
│   ├── Research Gap        (page: "gap")             — always enabled
│   └── Research Report     (page: "report")          — requires dataset
└── ALAT TAMBAHAN
    ├── Editor Analysis     [desktop only tag: APP]
    └── Node Editor         [desktop only tag: APP]
```

### State Management (App.tsx)
Semua state ada di root `App()` component:

| State | Type | Purpose |
|---|---|---|
| `page` | `PageKey` | Current active page |
| `analysis` | `DatasetAnalysis \| null` | Loaded dataset analysis result |
| `sourceFile` | `File \| null` | Original uploaded file (for re-send to clean) |
| `catalog` | `MlCatalog \| null` | ML method catalog from API |
| `busy` | `boolean` | Upload/analysis loading state |
| `cleaning` | `boolean` | Clean operation loading state |
| `error` | `string` | Global error message |
| `cleanReport` | `CleanReport \| null` | Last clean operation report |
| `research` | `ResearchResult \| null` | Academic search result |
| `researchBusy` | `boolean` | Research loading state |
| `researchError` | `string` | Research error message |

### Halaman Web & Konten

| Page | Component | File | Tab/Section | Data Required |
|---|---|---|---|---|
| **Overview** | `Overview` | `Overview.tsx` (446 lines) | HeroBand, UploadPanel/ResultPanel, MlPanel, CatalogPanel | profile, catalog |
| **Dataset Search** | `DatasetSearchPage` | `DatasetSearch.tsx` (553 lines) | Search form, source filters, result cards | — |
| **Dataset** | `DatasetPage` | `Dataset.tsx` (322 lines) | Column dictionary, row preview, cleaning actions | analysis |
| **Analysis** | `AnalysisPage` | `Analysis.tsx` (719 lines) | 8 tabs: Diagnosis, Statistik, Distribusi, Nilai kosong, Outlier, Duplikat, Korelasi, Fingerprint | analysis |
| **ML Intelligence** | `MlPage` | `Ml.tsx` (73 lines) | Task detection panel, method ranking list, catalog reference | analysis, catalog |
| **Research** | `ResearchPage` | `Research.tsx` (467 lines) | 3 tabs: Pustaka, Lanskap & tren, Research gap | analysis (optional), research result |
| **Report** | `ReportPage` | `Report.tsx` (377 lines) | Printable report (print/PDF + HTML download) | analysis |

### Shared Components

| Component | File | Purpose |
|---|---|---|
| `Ambient` | `Ambient.tsx` | Background mesh gradient animation + DataStack visual |
| `Icon` | `Icons.tsx` | SVG icon system (iconNames: search, dataset, analysis, ml, overview, research, gap, report, upload, alert, shield, table, file, node, spark, download, print, editor, check, arrow) |
| `MlPanels` | `MlPanels.tsx` | `MlPanel` (task detection display) + `CatalogPanel` (catalog reference) |
| `PageHeader` | `PageHeader.tsx` | Reusable header (overline, title, lead, meta, actions) + `EmptyState` |

---

## 7. DESKTOP UI — HALAMAN & SIGNAL FLOW

### MainWindow (app/ui/main_window.py — 17,692 lines)

Ini file terbesar dan paling kritikal. Berisi:

1. **Worker Classes** (background threads via QThread):
   - `GeminiExplainWorker` — Gemini API explanation
   - `DatasetAnalysisWorker` — Full dataset analysis (profiling, statistics, quality, ML readiness)
   - `DropMissingPreviewWorker` — Drop/impute preview calculation
   - `CreateCleanedDatasetWorker` — Clean + persist dataset version
   - `ExportCleanedDatasetWorker` — Export cleaned CSV
   - `MLTrainingWorker` — Full ML evaluation with optional dependency install
   - `AcademicResearchWorker` — Literature retrieval + synthesis
   - `AcademicResearchInsightsWorker` — Landscape/trend/gap from cached results
   - `SintaLookupWorker` — SINTA journal verification (single)
   - `SintaBatchLookupWorker` — SINTA batch verification
   - `JournalIndexBatchLookupWorker` — Non-SINTA journal index check

2. **Qt Signals** emitted by workers:
   - `finished(object)` / `finished(int, str, str, str)` — success results
   - `failed(str)` — error messages
   - `progress(int, int, int, str, object)` — batch progress
   - `phase(str)` — ML training phase updates

3. **MainWindow class** itself manages:
   - Sidebar navigation (stacked widget)
   - Dataset loading and analysis orchestration
   - Page lazy-loading
   - Scale management (via `ScaleManager`)
   - Project persistence (via `Database`, `ProjectRepository`, `DatasetVersionManager`)
   - Gemini API key management

### Desktop Pages

| Page | File | Purpose |
|---|---|---|
| Upload | `upload_page.py` | File selection (drag & drop) |
| Upload Loaded | `upload_loaded_page.py` | Post-upload dataset info |
| Overview | `overview_page.py` | Dashboard overview |
| Overview Empty | `overview_empty_page.py` | Empty state |
| Analysis | `analysis_page.py` | Statistical analysis view |
| Dataset Preview | `dataset_preview_page.py` | Tabular data preview |
| Dataset Search | `dataset_search_page.py` | Kaggle + HuggingFace search |
| ML Intelligence | `ml_page.py` | ML task detection + recommendations |
| ML Run Options | `ml_run_options_dialog.py` | Training configuration dialog |
| Research | `research_page.py` | Academic literature interface |
| Tanya DORA | `tanya_dora_page.py` | AI chat with RAG |
| DORA Management | `tanya_dora_management_page.py` | 6-tab DORA Studio |
| Vision Intelligence | `vision_intelligence_page.py` | Image analysis |
| About | `about_page.py` | Credits and info |
| Editor Analysis | `editor_analysis_page.py` | Notebook-style code editor |
| Node Editor | `node_editor/page.py` | Visual workflow builder |
| Credits | `views/credits_page.py` | Cinematic credits scroll |

### Desktop-Exclusive Features (tidak ada di web)
- Node Editor (visual workflow builder)
- Editor Analysis (notebook-style Python cells)
- Tanya DORA (AI chat with RAG pipeline)
- DORA Studio (DKB management, TDID, fine-tuning, model management, training history, TDEB)
- Vision Intelligence
- Project version history
- Dataset version management (cleaned versions saved locally)
- Local runtime package installation
- Scale presets (70%–150%)
- Cinematic credits page

---

## 8. UI STYLING SYSTEM

### Desktop (QSS)
- Main stylesheet: `app/ui/app.qss`
- Theme: `app/ui/styles/theme.qss`
- Credits: `app/ui/styles/credits.qss`
- Scale system: `app/ui/scale.py` — `ScaleManager` with `@px()` token resolution
- Scale presets: Auto, 70%, 80%, 90%, 100%, 110%, 125%, 150%
- Helpers: `apply_card_shadow()`, `render_icon_pixmap()` with HiDPI support

### Web (CSS)
- Single CSS file: `web/src/app.css` (4,163 lines)
- Design tokens (CSS custom properties):

```css
--paper: #f5f9ff          /* Background utama */
--paper-2: #eaf2ff        /* Background secondary */
--paper-3: #dceaff        /* Background tertiary */
--surface: #ffffff        /* Card/panel surface */
--surface-soft: #fbfdff   /* Soft surface */
--line: #dce8f7           /* Border/divider */
--line-soft: #eaf1fb      /* Soft divider */
--blue: #4f8cff           /* Primary accent */
--blue-600: #3267f6       /* Primary dark */
--blue-700: #2154d8       /* Primary darker */
--blue-ink: #172541       /* Dark text on blue bg */
--ink: #172033            /* Primary text */
--ink-2: #42546b          /* Secondary text */
--muted: #64748b          /* Muted text */
--muted-2: #8ea1ba        /* More muted text */
--good: #1f9d6b           /* Success/positive */
--good-bg: #eaf7f0        /* Success background */
--warn: #b9770f           /* Warning */
--warn-bg: #fdf3e2        /* Warning background */
--danger: #cf4a3e         /* Error/critical */
--danger-bg: #fdeceb      /* Error background */
--radius-lg: 22px
--radius-md: 16px
--radius-sm: 11px
--font-display: "Plus Jakarta Sans", Inter, "Segoe UI", sans-serif
--font-ui: Inter, "Segoe UI", sans-serif
```

- Shadow tokens: `--shadow-1`, `--shadow-2`, `--shadow-blue`
- Animations: `useScrollReveal`, `useCountUp`, `useRingSweep` (via `lib/motion.ts`)
- Color scheme: **Light only** (no dark mode)
- Language: **Bahasa Indonesia** throughout UI text

---

## 9. DATA FLOW — CRITICAL PATHS

### Path A: Dataset Upload & Analysis (Web)
```
User uploads CSV
  → App.analyzeDataset(file)
    → POST /api/datasets/analyze?filename=...
      → web_api._receive_upload() — stream to temp file
      → web_api._build_analysis() — calls:
          DatasetLoader().load(path)
          DatasetProfiler().profile(df)
          DatasetStatistics().analyze(df)
          MissingValueAnalyzer().analyze(df)
          OutlierAnalyzer().analyze(df)
          DuplicateAnalyzer().analyze(df)
          CorrelationAnalyzer().analyze(df)
          DatasetFingerprint().generate(df)
          DataQualityDiagnoser().diagnose(...)
          MLTaskDetector().detect({}, dataframe=df)
          MethodRecommender().recommend(task_detection)
      → Returns DatasetAnalysis JSON
    → setAnalysis(body) — stored in React state
    → All pages now have data to render
```

### Path B: Dataset Cleaning (Web)
```
User clicks "Impute" or "Drop Rows"
  → App.cleanDataset(strategy)
    → POST /api/datasets/clean?strategy=impute&filename=...
      → web_api._run_clean()
        → DatasetLoader().load(path)
        → drop_missing(df, strategy=strategy)
      → Returns CSV file + X-Dora-Report header
    → Browser downloads CSV
    → CleanReport shown in Dataset page
```

### Path C: Academic Research (Web)
```
User enters research query
  → App.runResearch(query, limit)
    → POST /api/research/search
      → web_api._run_research()
        → AcademicSearchEngine().search(query, limit)
        → PaperRanker().rank(papers, fingerprint)
        → ResearchLandscapeAnalyzer().analyze(papers)
        → ResearchTrendAnalyzer().analyze(papers)
        → ResearchGapAnalyzer().analyze(papers)
      → Returns ResearchResult JSON
    → setResearch(body)
    → Research page shows papers, landscape, gaps
```

### Path D: Dataset Discovery (Web)
```
User searches in Dataset Search page
  → DatasetSearchPage calls GET /api/datasets/search?q=...&sources=...
    OR: Netlify function /api/datasets-search (serverless proxy)
    → web_api._search_datasets_sync()
      → Parallel fetch from: HuggingFace, Kaggle, Zenodo, OpenML
    → Returns sorted results by download count
```

---

## 10. TANYA DORA — AI CHAT ARCHITECTURE (Desktop Only)

```
Pertanyaan user
  ├── optional embedding lokal → SQLite FTS5 + cosine hybrid
  └── tanpa embedding → SQLite FTS5 keyword
          ↓
      RAGPipeline
          ↓
  local Ollama /api/chat stream
          ↓
  jawaban + metadata sumber → riwayat SQLite terpisah
```

**Storage locations:**
- DKB: `get_data_dir()/tanya_dora/knowledge/knowledge.db` + `sources/`
- Conversations: `get_data_dir()/tanya_dora/conversations/conversations.db`
- Separated from project SQLite

**DORA Studio tabs:**
1. DKB Management (Knowledge Base)
2. TDID (Training Dataset builder)
3. SFT (Fine-tuning engine)
4. Model/Adapter Management
5. Training History
6. TDEB (Evaluation Benchmark)

---

## 11. ANALYZER ENGINE — FUNCTION SIGNATURES

Ini adalah core logic yang di-share antara desktop dan web. **Jangan ubah.**

### DatasetLoader
```python
class DatasetLoader:
    def load(self, path: str) -> pd.DataFrame
    # Supported: .csv, .tsv, .xlsx, .xls, .json, .jsonl, .parquet
```

### DatasetProfiler
```python
class DatasetProfiler:
    def profile(self, df: pd.DataFrame) -> dict
    # Returns: {rows, columns, memory_usage, duplicate_rows,
    #           missing_values, numeric_columns, categorical_columns,
    #           datetime_columns}
```

### DatasetStatistics
```python
class DatasetStatistics:
    def analyze(self, df: pd.DataFrame) -> list[dict]
    # Returns per-column: {column, dtype, missing_count, missing_percentage,
    #   unique_count, unique_percentage, mean, median, std, min, max,
    #   q1, q3, skewness, category_count, top_values}
```

### MissingValueAnalyzer
```python
class MissingValueAnalyzer:
    def analyze(self, df: pd.DataFrame) -> list[dict]
    # Returns per-column: {column, missing_count, missing_percentage,
    #   zero_count, zero_percentage}

def impute_missing_values(df, columns=None) -> pd.DataFrame
def normalize_missing_values(df) -> pd.DataFrame
```

### Cleaner
```python
class CleanResult:
    cleaned_df: pd.DataFrame
    dropped_df: pd.DataFrame
    rows_before: int
    rows_after: int
    rows_dropped: int
    percent_dropped: float
    dropped_per_column: dict
    zero_columns_used: list
    warnings: list
    formatted_report: str
    report: dict

def drop_missing(df, columns=None, strategy='drop_rows', **opts) -> CleanResult
def preview_drop(df, **opts) -> dict
def export_cleaned_csv(df, path, original_path=None, dropped_rows=None) -> Path
```

### MLTaskDetector
```python
class MLTaskDetector:
    TASK_LABELS: dict  # {task_id: human_label}
    def detect(self, fingerprint: dict, dataframe=None) -> dict
    # Returns: {status, primary_task: {task, label, score, target, reasons},
    #           tasks[], task_count, message}
```

### MethodRecommender
```python
class MethodRecommender:
    def recommend(self, context: dict) -> dict
    # Input context: {primary_task, dataset: {rows, columns, numeric_features}}
    # Returns: {recommendations: [{method_id, method, category, score, description}],
    #           recommendation_count, message}
```

### DataQualityDiagnoser
```python
class DataQualityDiagnoser:
    def diagnose(self, dataframe, profile=None, missing_values=None,
                 duplicates=None, outliers=None, fingerprint=None) -> list[QualityDiagnosisItem]

class QualityDiagnosisItem:
    category: str       # e.g., "missing_data", "outliers"
    title: str
    severity: str       # "critical" | "warning" | "info"
    problem: str
    magnitude: str
    impact: str
    options: list[str]
    affected_columns: list[str]
    metrics: dict
```

### Research Engine
```python
class AcademicSearchEngine:
    def search(self, query: str, limit=20) -> dict
    # Returns: {status, papers[], candidate_count, sources[], provider_status, message}

class PaperRanker:
    def rank(self, papers: list, fingerprint: dict, ml_result=None) -> list

class ResearchLandscapeAnalyzer:
    def analyze(self, papers: list, ml_result=None) -> dict

class ResearchTrendAnalyzer:
    def analyze(self, papers: list, landscape=None) -> dict

class ResearchGapAnalyzer:
    def analyze(self, papers: list, ml_result=None, landscape=None) -> dict
```

---

## 12. DEPLOYMENT CONFIGURATION

### Render (render.yaml)
```yaml
services:
  - type: web / python
    name: dora-analysis-api
    plan: free
    build: pip install -r requirements-web.txt
    start: uvicorn backend.web_api:app --host 0.0.0.0 --port $PORT
    health: /api/health
    env: PYTHON_VERSION=3.13.12

  - type: web / static
    name: dora-public-web
    build: cd web && npm ci && npm run build
    publish: web/dist
    env: VITE_API_URL → from dora-analysis-api
    rewrite: /workspace → /index.html
    headers: X-Content-Type-Options, Referrer-Policy, X-Frame-Options
```

### Netlify (web/netlify.toml)
- Serverless function: `web/netlify/functions/datasets-search.mjs`
- Redirects: `web/public/_redirects`

### Environment Variables
```
# Desktop (.env.example)
GEMINI_API_KEY=

# Backend (.env.example)
WEB_ORIGINS=http://localhost:5173
PROFILE_REQUESTS_PER_MINUTE=10
RESEARCH_REQUESTS_PER_MINUTE=6

# Web (.env.example)
VITE_API_URL=http://127.0.0.1:8000
```

---

## 13. ICON SYSTEM

### Desktop
- Location: `app/ui/assets/icons/`
- Format: SVG
- 60+ icon files, prefixed by context (figma-overview-*, figma-search-*, figma-upload-*, overview-*, etc.)
- Helper: `render_icon_pixmap(path, size, dpr, tint)` for HiDPI

### Web
- Location: inline in `web/src/components/Icons.tsx`
- System: `<Icon name={...} size={...} />` component
- Available names: `search`, `dataset`, `analysis`, `ml`, `overview`, `research`, `gap`, `report`, `upload`, `alert`, `shield`, `table`, `file`, `node`, `spark`, `download`, `print`, `editor`, `check`, `arrow`

---

## 14. LOCALIZATION

**Bahasa**: Seluruh UI text menggunakan **Bahasa Indonesia**, termasuk:
- Navigasi: "RUANG KERJA", "RISET & PUBLIKASI", "ALAT TAMBAHAN"
- Status: "Belum ada dataset", "Siap menerima file", "DATASET AKTIF"
- Error messages: "Ukuran dataset terlalu besar", "Batas permintaan sementara tercapai"
- Tab labels: "Diagnosis", "Statistik", "Distribusi", "Nilai kosong", "Outlier", "Duplikat", "Korelasi", "Fingerprint"
- Research: "Pustaka", "Lanskap & tren", "Research gap"
- Report: "Laporan siap cetak", "Cetak / PDF", "Unduh HTML"
- Format: `Intl.NumberFormat("id-ID")` untuk angka

---

## 15. CONSTRAINTS UNTUK REDESIGN UI/UX

> **PENTING**: Berikut batasan yang harus dipatuhi saat redesign agar tidak break backend.

1. **API contract**: Semua endpoint di `web_api.py` harus dipanggil dengan format yang sama. Response shape tidak boleh berubah.

2. **TypeScript types**: Semua tipe di `web/src/lib/types.ts` adalah kontrak antara API dan UI. Jangan ubah field names — hanya cara menampilkannya.

3. **State flow**: `App.tsx` mengelola semua state di root. Halaman menerima data via props. Pattern ini boleh diubah (e.g., context, state management library) tapi flow data harus tetap sama.

4. **File upload**: Upload dilakukan via `POST` dengan `Content-Type: application/octet-stream`, bukan `multipart/form-data`. Body = raw file bytes.

5. **Clean download**: Response cleaning berupa CSV file download, report dikirim via custom header `X-Dora-Report` (base64-encoded JSON).

6. **Preview mode**: Dev preview (`?preview`) loads mock data dari `dev/preview.ts`. Jangan hapus ini.

7. **CSS custom properties**: Token warna/spacing di `:root` digunakan secara konsisten. Rename token = update di seluruh `app.css`.

8. **Responsive**: Web app punya sidebar layout. CSS sudah handle responsive tapi bisa di-improve.

9. **Print styles**: Report page punya `@media print` rules di CSS. Jangan break ini.

10. **Fonts**: Inter (UI) + Plus Jakarta Sans (display/heading). Self-hosted di `/fonts/`.

11. **Backend language**: Semua backend messages dalam Bahasa Indonesia. Frontend juga. Konsisten.

12. **No dark mode**: Saat ini hanya light mode.

---

## 16. KNOWN DESKTOP UI PAGES (Referensi untuk Parity Check)

Halaman desktop yang **sudah ada** tapi **belum ada di web**:

| Desktop Page | Deskripsi | Priority untuk Web |
|---|---|---|
| Tanya DORA | AI chat with RAG | Butuh Ollama / LLM server |
| DORA Studio | 6-tab management | Complex, desktop-specific |
| Vision Intelligence | Image analysis | Butuh opencv/pillow |
| Node Editor | Visual ML workflow builder | Very complex |
| Editor Analysis | Notebook Python cells | Butuh Python kernel |
| Credits | Cinematic credits page | Nice to have |

Halaman desktop yang **sudah ada di web**:

| Feature | Desktop | Web |
|---|---|---|
| Upload | Drag & drop multiple formats | CSV only, 10 MB max |
| Overview | Full dashboard | Simpler version |
| Analysis | Full analysis tabs | 8 tabs (same coverage) |
| Dataset Preview | Table view | Table + data dictionary |
| ML Intelligence | Full eval + training | Estimation only |
| Research | Full with SINTA verify | Search + rank + landscape + gap |
| Report | HTML + PDF generation | Print + HTML download |
| Dataset Search | Kaggle + HuggingFace | 4 sources (HF, Kaggle, Zenodo, OpenML) |

---

*Dokumen ini dibuat pada 23 November 2026 untuk brainstorming redesign UI/UX DORA web beta. Tidak ada file project yang dimodifikasi.*

