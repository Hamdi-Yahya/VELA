import { repositoryUrl, issuesUrl } from './site.config';

export type AddonCategoryId = 'plugin' | 'integration' | 'template' | 'companion';

export interface AddonCategory {
  id: AddonCategoryId;
  label: string;
  description: string;
  exampleFormat: string;
}

export interface AddonItem {
  id: string;
  name: string;
  summary: string;
  category: AddonCategoryId;
  velaVersionCompatibility: string;
  usageGuide: string;
  guideUrl?: string;
  repositoryUrl: string;
  downloadUrl?: string;
  verifiedAt: string;
  verificationNotes: string;
}

export const addonCategories: AddonCategory[] = [
  {
    id: 'plugin',
    label: 'Plugin Node ML',
    description:
      'Estimator tambahan dan modul optimasi yang memperluas palet 117+ node di Visual Node Editor VELA.',
    exampleFormat: 'xgboost · lightgbm · optuna · shap',
  },
  {
    id: 'integration',
    label: 'Integrasi AI & RAG',
    description:
      'Penghubung model lokal Ollama, adapter LoRA/QLoRA, Google Gemini, dan Knowledge Base DKB SQLite FTS5.',
    exampleFormat: 'Ollama · Gemini · DKB · TDID/TDEB',
  },
  {
    id: 'template',
    label: 'Template & Preset',
    description:
      'Preset pipeline Klasifikasi/Regresi/Clustering, notebook Python (.ipynb), serta snapshot proyek (.vela.json).',
    exampleFormat: '.vela.json · .ipynb · .py',
  },
  {
    id: 'companion',
    label: 'Konektor Indeks & Data',
    description:
      'Adapter pencarian dataset publik (Hugging Face, Kaggle, Zenodo, OpenML) dan literatur SINTA/DOAJ/Scopus.',
    exampleFormat: 'REST API · BibTeX · RIS',
  },
];

/**
 * Daftar add-on pihak ketiga mandiri yang telah diverifikasi.
 * Kosong karena seluruh konektor utama dan plugin standar sudah terintegrasi
 * langsung di dalam repositori resmi VELA (Hamdi-Yahya/VELA).
 */
export const verifiedAddons: AddonItem[] = [];

export const addonsCatalogMeta = {
  lastChecked: '30 November 2026',
  checkedSources: [repositoryUrl],
  submissionIssuesUrl: issuesUrl,
  mainRepositoryUrl: repositoryUrl,
  verificationCriteria: [
    'Repositori publik tersedia, aktif, dan memiliki lisensi terbuka yang jelas.',
    'Dokumentasi menjelaskan keterkaitan langsung dengan API atau alur kerja VELA.',
    'Tautan panduan instalasi, skema node, atau berkas template dapat diuji valid.',
    'Rentang kompatibilitas versi VELA (mis. VELA Web v7.0 / FastAPI Engine) tercantum jelas.',
  ],
};
