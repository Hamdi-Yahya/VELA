import type { ProductConfig } from '../types/product.types';
import { repositoryUrl, releasesUrl, issuesUrl } from './site.config';

/**
 * PUSAT KONFIGURASI PRODUK VELA (Visual Exploration & Literature Assistant)
 * Repositori Resmi: https://github.com/Hamdi-Yahya/VELA
 * Pengembang: Metriks Studio
 */
export const productConfig: ProductConfig = {
  product: {
    name: 'VELA',
    fullName: 'Visual Exploration & Literature Assistant',
    tagline:
      'Ruang Kerja Riset Dual-Compass: Eksplorasi Data Empiris, Visual ML Node Editor, Asisten AI/RAG, & Navigasi Literatur SINTA/Scopus',
    shortDescription:
      'Platform riset modern oleh Metriks Studio yang menyatukan eksplorasi dataset multi-format, analisis 4 pilar (10 grafik publikasi & 16 uji inferensial), ML Intelligence, Vision & Video Audit, Editor Python WebAssembly (Pyodide), Visual Node Editor 117+ node, Tanya VELA AI/RAG, serta pencarian literatur & verifikasi SINTA/Scopus hingga Laporan A4.',
    fullDescription:
      'VELA (Visual Exploration & Literature Assistant) adalah evolusi terbaru dari ekosistem riset DORA oleh Metriks Studio. Terinspirasi dari rasi bintang Vela sebagai penunjuk navigasi, VELA memadukan dua kompas utama dalam satu platform terpadu: Eksplorasi Empiris (olah data, 4 pilar analisis, ML, Vision, dan Workspace Studio) serta Eksplorasi Literatur (pencarian jurnal lintas 6 indeks, verifikasi akreditasi SINTA 1–6 / DOAJ / Scopus, Research Gap, dan penyusunan Laporan A4).',
    version: 'v7.0',
    developer: {
      name: 'Metriks Studio',
      copyrightYear: 2026,
    },
    license: {
      name: 'MIT License (Gratis & Open Source)',
      isFree: true,
    },
    links: {
      privacyPolicy: '#faq',
      repositoryUrl,
      releasesUrl,
      issuesUrl,
    },
  },

  features: [
    {
      id: 'overview-command-center',
      title: 'Overview & Alur Kerja Riset 6 Tahapan',
      shortSummary:
        'Pusat kendali dataset aktif, blueprint riset 6 tahap, Command Palette Ctrl+K, dan penyimpanan proyek .vela.json.',
      description:
        'Halaman Overview bertindak sebagai observatorium utama yang merangkum kesehatan dataset aktif, 5 metrik kunci (baris, kolom, sel kosong, duplikat, memori), temuan kualitas, rekomendasi ML, dan pintasan Kompas Literatur. Mendukung unggah drag-and-drop CSV/Excel/TSV/JSON, mode pratinjau instan dengan data contoh, Tur Panduan 4 langkah, serta ekspor/impor proyek portabel (.vela.json).',
      benefitBadge: 'Kompas Utama',
      compass: 'utama',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/workspace',
      icon: 'compass',
      capabilities: [
        'Blueprint 6 tahapan riset interaktif yang menghubungkan tahap data, ML, literatur, hingga laporan A4',
        'Unggah drag-and-drop CSV, Excel (.xlsx/.xls), TSV, dan JSON dengan deteksi pemisah otomatis',
        'Data contoh bawaan (student_performance_2026.csv · 18.420 baris) untuk pratinjau instan tanpa backend',
        'Command Palette global (Ctrl+K) untuk navigasi instan, ganti tema, pembersihan cepat, dan kelola proyek (.vela.json)',
      ],
    },
    {
      id: 'tanya-vela-ai',
      title: 'Tanya VELA — Asisten AI Riset & Studio RAG',
      shortSummary:
        'Chat kontekstual dataset/literatur, Copilot Drawer Ctrl+J, Narasi Akademik 6 Paragraf, serta Studio DKB/Ollama/LoRA/TDEB.',
      description:
        'Asisten riset AI yang membaca profil statistik, temuan outlier, korelasi, kandidat ML, dan hasil pencarian literatur aktif secara langsung. Tersedia dalam halaman penuh maupun Copilot Drawer (Ctrl+J) di setiap halaman, dengan pilihan mesin Auto, Akademik Lokal tanpa API key, Backend RAG berbasis Knowledge Base DKB (SQLite FTS5), Ollama lokal, atau Google Gemini.',
      benefitBadge: 'AI, RAG & DKB Studio',
      compass: 'utama',
      executionScope: 'Desktop & Web (Paritas Penuh)',
      routeTo: '/tanya-vela',
      icon: 'sparkles',
      capabilities: [
        'Sintesis Narasi Akademik 6 Paragraf otomatis siap salin ke bab metodologi/analisis tanpa perlu API key',
        'Copilot Drawer cepat (Ctrl+J) yang mengikuti konteks halaman dan dataset yang sedang dibuka',
        'Studio AI DKB: unggah dokumen referensi (.txt/.md/.html/.pdf/.docx), reindex FTS5, dan uji sitasi [S#]',
        'Preflight perangkat keras (CPU/RAM/GPU/VRAM), deteksi model Ollama, validator TDID JSONL, LoRA/QLoRA, & benchmark TDEB',
      ],
    },
    {
      id: 'dataset-search-public',
      title: 'Cari, Unduh & Analisis Dataset Publik (4 Sumber)',
      shortSummary:
        'Telusuri katalog Hugging Face, Kaggle, Zenodo, dan OpenML lalu unduh CSV atau analisis langsung dalam 1 klik.',
      description:
        'Mesin pencarian dataset publik lintas empat repositori ilmiah terbesar: Hugging Face, Kaggle, Zenodo, dan OpenML. Dilengkapi filter penyedia, saran topik cepat, pratinjau metadata, serta tombol aksi satu klik untuk mengunduh ke CSV maupun langsung memuat dan menganalisis dataset tersebut di ruang kerja VELA.',
      benefitBadge: 'HF, Kaggle, Zenodo & OpenML',
      compass: 'empiris',
      executionScope: 'Online (API Publik)',
      routeTo: '/cari-dataset',
      icon: 'search',
      capabilities: [
        'Pencarian paralel lintas Hugging Face, Kaggle, Zenodo, dan OpenML dengan penyaringan penyedia',
        'Tombol Analisis Langsung satu klik yang mengunduh dan memprofilkan dataset publik ke sesi aktif VELA',
        'Ekspor cepat ke berkas CSV untuk arsip atau eksperimen lanjutan di perangkat lokal',
        'Mendukung fungsi proxy serverless Netlify maupun endpoint FastAPI lokal (/api/datasets/search)',
      ],
    },
    {
      id: 'dataset-studio-cleaning',
      title: 'Kamus Data, Spreadsheet & Studio Pembersihan',
      shortSummary:
        'Inspeksi kolom, tabel pratinjau spreadsheet, Studio Pembersihan Lanjutan, dan riwayat versi lokal IndexedDB & server.',
      description:
        'Menyajikan kamus data interaktif (tipe kolom, persentase kosong, jumlah nilai unik, ringkasan kuartil/frekuensi), pratinjau baris bergaya spreadsheet dengan pencarian dan ekspor TSV untuk Excel, serta Studio Pembersihan Lanjutan untuk menangani nilai kosong, nilai 0 mencurigakan, dan duplikat tanpa menimpa file asli.',
      benefitBadge: 'Spreadsheet & Versioning',
      compass: 'empiris',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/dataset',
      icon: 'database',
      capabilities: [
        'Kamus data terstruktur dengan klik baris untuk memeriksa detail kuartil dan frekuensi nilai',
        'Spreadsheet pratinjau cepat dengan filter seluruh sel, pilih kolom, dan tombol Salin TSV untuk Excel',
        'Studio Pembersihan Lanjutan: drop baris/kolom, imputasi median/mean/modus/interpolasi, dan hapus duplikat',
        'Riwayat versi dataset bersih tersimpan di IndexedDB browser sekaligus panel versi server SQLite',
      ],
    },
    {
      id: 'analysis-four-pillars',
      title: 'Analisis 4 Pilar, 10 Grafik Publikasi & 16 Uji Inferensial',
      shortSummary:
        'Audit kesehatan data, statistik deskriptif, 10 jenis grafik ekspor PNG/SVG, korelasi, dan 16 uji hipotesis statistik.',
      description:
        'Modul analisis utama VELA tersusun dalam 4 pilar terpadu: (1) Kesehatan Data (diagnosis severitas, missing values, duplikat, outlier), (2) Profil & Sebaran (statistik deskriptif, distribusi nilai, sidik jari SHA-256), (3) Visualisasi & Relasi (10 tipe grafik interaktif dengan ekspor PNG/SVG standar publikasi dan matriks korelasi), serta (4) Uji Hipotesis (16 metode statistik inferensial lengkap dengan audit asumsi).',
      benefitBadge: '4 Pilar · 10 Grafik · 16 Uji',
      compass: 'empiris',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/analisis/visualisasi',
      icon: 'bar-chart',
      capabilities: [
        'Pilar 1 Kesehatan Data: diagnosis kualitas berbasis severitas, audit nilai kosong, duplikat, dan outlier IQR/Z-Score',
        'Pilar 2 Profil & Sebaran: statistik lengkap (mean, median, std, skewness, Q1/Q3) dan sidik jari dataset SHA-256',
        'Pilar 3 Visualisasi & Relasi: 10 jenis grafik (Histogram, Box Plot, KDE, ECDF, Q-Q Plot, Scatter, Korelasi) siap unduh PNG & SVG',
        'Pilar 4 Uji Hipotesis: 16 uji inferensial parametrik & non-parametrik (Uji-t, ANOVA, Mann-Whitney, Kruskal-Wallis, Chi-Square, Shapiro-Wilk, dll.)',
      ],
    },
    {
      id: 'ml-intelligence',
      title: 'ML Intelligence, Audit Kebocoran & K-Fold CV',
      shortSummary:
        'Deteksi tugas ML otomatis, peringkat algoritma kandidat, audit data leakage, dan pelatihan evaluasi model nyata.',
      description:
        'Menganalisis tipe kolom dan kandidat target untuk memperkirakan tugas machine learning terbaik (Klasifikasi, Regresi, Clustering, Deteksi Anomali, Rangkaian Waktu), menyajikan peringkat metode kandidat beserta matriks kelebihan, memeriksa kesiapan & kebocoran data, serta melatih perbandingan model nyata dengan validasi silang (K-Fold CV).',
      benefitBadge: 'Auto-Task & K-Fold CV',
      compass: 'empiris',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/ml',
      icon: 'cpu',
      capabilities: [
        'Deteksi otomatis tugas ML beserta skor kecocokan dan alasan metodologis dari struktur dataset',
        'Perbandingan metode kandidat (Random Forest, Gradient Boosting, Logistic Regression, SVM, K-Means, dll.) dalam mode Kartu & Matriks',
        'Audit kesiapan ML dan pemeriksaan risiko kebocoran data (data leakage) serta ketidakseimbangan kelas',
        'Pelatihan dan evaluasi model nyata dengan metrik Akurasi, F1-Score, Precision, Recall, ROC AUC, R², MAE, dan RMSE',
      ],
    },
    {
      id: 'vision-intelligence',
      title: 'Vision Intelligence, Klasifikasi Citra & Audit Video Lokal',
      shortSummary:
        'Audit koleksi gambar/ZIP, pelatihan klasifikasi citra (ONNX/ML), serta audit dataset video 100% lokal di browser.',
      description:
        'Ruang kerja Computer Vision yang mendukung tiga alur utama: audit kualitas dataset citra/folder berlabel/arsip ZIP (resolusi, kecerahan, keseimbangan kelas, rekomendasi arsitektur), pelatihan & evaluasi klasifikasi citra, serta Audit Dataset Video yang mengekstrak metadata durasi, rasio aspek, dan keyframe 100% lokal di browser tanpa mengunggah file berat.',
      benefitBadge: 'Citra, ONNX & Video Lokal',
      compass: 'empiris',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/vision',
      icon: 'eye',
      capabilities: [
        'Seret koleksi gambar, folder berlabel per kelas, atau arsip ZIP untuk audit resolusi, kecerahan, dan distribusi kelas',
        'Tab Klasifikasi & Training Gambar untuk melatih dan mengevaluasi model klasifikasi visual berbasis backend',
        'Tab Audit Dataset Video yang berjalan 100% di browser untuk memeriksa durasi, FPS, rasio aspek, dan ekstraksi keyframe',
        'Rekomendasi arsitektur model Computer Vision dan strategi augmentasi sesuai kondisi dataset',
      ],
    },
    {
      id: 'academic-sinta',
      title: 'Pustaka Akademik, Verifikasi SINTA/Scopus & Sitasi',
      shortSummary:
        'Cari paper dari 6 indeks internasional, verifikasi SINTA 1–6 / DOAJ / Scopus, dan kelola keranjang sitasi BibTeX/RIS.',
      description:
        'Menghasilkan saran kueri otomatis dari fingerprint dataset aktif untuk mencari dan memberi peringkat publikasi ilmiah lintas OpenAlex, Crossref, Semantic Scholar, Europe PMC, OpenAIRE, dan Scopus. Menyediakan verifikasi akreditasi nasional SINTA 1–6 yang dipisahkan jelas dari status indeks DOAJ & Scopus, serta keranjang sitasi untuk ekspor BibTeX (.bib), RIS (.ris), dan APA.',
      benefitBadge: '6 Indeks & SINTA 1–6',
      compass: 'literatur',
      executionScope: 'Online (API Publik)',
      routeTo: '/riset',
      icon: 'book-open',
      capabilities: [
        'Saran kueri otomatis berdasarkan nama kolom dan konteks dataset aktif, ditambah penyusun kueri akademik',
        'Pencarian & deduplikasi multi-indeks dari OpenAlex, Crossref, Semantic Scholar, Europe PMC, OpenAIRE, dan Scopus',
        'Verifikasi akreditasi jurnal nasional SINTA (SINTA 1 sampai SINTA 6) terpisah tegas dari indeks DOAJ & Scopus',
        'Keranjang Daftar Pustaka terpadu dengan ekspor format BibTeX (.bib), RIS (.ris), dan format sitasi APA untuk Laporan A4',
      ],
    },
    {
      id: 'research-gap-landscape',
      title: 'Lanskap Riset, Tren Publikasi & Research Gap',
      shortSummary:
        'Petakan tren metode dominan, venue publikasi, dan identifikasi kandidat celah penelitian secara terstruktur.',
      description:
        'Mengolah kumpulan paper hasil penelusuran menjadi peta Research Landscape, grafik tren publikasi tahunan, distribusi algoritma populer, dan daftar kandidat Research Gap lengkap dengan bukti literatur untuk membantu merumuskan kebaruan (novelty) penelitian.',
      benefitBadge: 'Lanskap & Celah Riset',
      compass: 'literatur',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/riset?tab=gap',
      icon: 'layers',
      capabilities: [
        'Pemetaan topik dominan, metode yang sering digunakan, dan venue publikasi utama dari kumpulan literatur',
        'Deteksi kandidat Research Gap lengkap dengan ringkasan bukti dan saran arah eksplorasi baru',
        'Penandaan (simpan) celah riset pilihan untuk langsung dimasukkan ke dalam Laporan Riset A4',
        'Terintegrasi dengan Tanya VELA AI untuk mendiskusikan rumusan masalah dan kebaruan penelitian',
      ],
    },
    {
      id: 'report-a4',
      title: 'Laporan Riset A4 Siap Cetak PDF & Ekspor HTML',
      shortSummary:
        'Susun 7 bagian laporan riset modular (identitas data, narasi 6 paragraf, ML, pustaka APA, gap) siap cetak A4.',
      description:
        'Menyatukan seluruh hasil kerja di Kompas Empiris dan Kompas Literatur menjadi dokumen laporan riset terstruktur dengan 7 bagian yang bisa dipilih (Identitas & Skor Data, Narasi Metodologis 6 Paragraf, Diagnosis Kualitas, Statistik Kolom, Rekomendasi & Uji ML, Daftar Pustaka APA, serta Research Gap), lengkap dengan judul kustom, cetak/simpan PDF A4, unduh HTML, dan generator Laporan Server.',
      benefitBadge: '7 Bagian · PDF A4 & HTML',
      compass: 'literatur',
      executionScope: 'Desktop & Web (Paritas Penuh)',
      routeTo: '/laporan',
      icon: 'file-text',
      capabilities: [
        '7 modul isi laporan yang dapat diaktifkan/dinonaktifkan sesuai kebutuhan (mode Penuh atau Ringkas Eksekutif)',
        'Sinkronisasi otomatis dengan Narasi Akademik 6 Paragraf, evaluasi ML, Keranjang Sitasi APA, dan Research Gap',
        'Tata letak cetak khusus standar A4 dengan konversi warna ramah cetak untuk ekspor PDF langsung dari browser',
        'Mendukung unduh berkas HTML mandiri maupun kompilasi Laporan Server (Desktop Engine)',
      ],
    },
    {
      id: 'editor-pyodide',
      title: 'Editor Analisis — Notebook Python WebAssembly (Pyodide)',
      shortSummary:
        'Jalankan kode Python (pandas, numpy, scikit-learn, matplotlib) langsung di browser dengan Variable Inspector & .ipynb.',
      description:
        'Workspace notebook interaktif di browser bertenaga Python WebAssembly (Pyodide) tanpa perlu instalasi Python di komputer. Mendukung sel kode Python & catatan Markdown, tombol snippet cepat (baca dataset, statistik, bersih df_clean, plot distribusi, korelasi), tampilan Split/Vertikal, Variable Inspector, impor/ekspor .ipynb & .py, serta sinkronisasi DataFrame kembali ke analisis VELA.',
      benefitBadge: 'Python WASM & .ipynb',
      compass: 'empiris',
      executionScope: 'Browser (Lokal)',
      routeTo: '/editor',
      icon: 'code',
      capabilities: [
        'Eksekusi kode Python (pandas, numpy, scikit-learn, matplotlib) 100% lokal di browser melalui WebAssembly Pyodide',
        'Tampilan tata letak Split/Vertikal lengkap dengan Konsol Output dan Inspektor Variabel & Paket secara langsung',
        'Snippet cepat satu klik untuk membaca dataset aktif, statistik ringkas, pembersihan, dan plotting',
        'Impor dan ekspor penuh berkas Jupyter Notebook (.ipynb) maupun skrip Python (.py) tersimpan di IndexedDB',
      ],
    },
    {
      id: 'node-editor-graph',
      title: 'Visual Node Editor — 117+ Node Pipeline ML',
      shortSummary:
        'Rangkai pipeline preprocessing & ML secara visual dengan 117+ node, preset otomatis, multi-pipeline, dan ekspor artefak.',
      description:
        'Kanvas visual interaktif berbasis node untuk merancang, memvalidasi, dan menjalankan alur machine learning tanpa kehilangan kendali teknis. Dilengkapi palet 117+ node (Data, Validasi, Preprocessing, Classification, Regression, Clustering, Model, Evaluasi), preset satu klik, Undo/Redo, multi-pipeline, manajer Plugin ML, ekspor artefak/kode Python, dan tombol Buka di Editor.',
      benefitBadge: '117+ Node & Ekspor Kode',
      compass: 'empiris',
      executionScope: 'Hybrid (Browser + FastAPI)',
      routeTo: '/node-editor',
      icon: 'sliders',
      capabilities: [
        'Palet 117+ node terkelompok (Data, Validasi, Preprocessing, Model, Evaluasi) dengan pencarian cepat',
        'Preset pipeline otomatis satu klik untuk Klasifikasi, Regresi, dan Clustering lengkap dengan minimap',
        'Dukungan Multi-Pipeline, Undo/Redo, validasi koneksi & risiko data leakage, serta manajer Plugin ML eksternal',
        'Ekspor kode Python (.py), notebook (.ipynb), artefak pipeline, serta integrasi langsung ke Editor Analisis',
      ],
    },
  ],

  previews: [
    {
      id: 'preview-overview',
      title: 'Overview · Pusat Kendali Dataset & Riset',
      caption:
        'Halaman Kompas Utama yang menampilkan diagnosis kualitas dataset aktif (student_performance_2026.csv), Peta Navigasi Riset 4 tahap, 5 metrik utama, temuan kualitas, rekomendasi ML Intelligence, dan Kompas Literatur.',
      aspectRatio: '16/10',
      badge: 'Kompas Utama',
      imageSrc: '/screenshots/overview.png',
      tag: 'Overview',
      compass: 'utama',
      routeTo: '/workspace?preview',
      details: [
        'Peta Navigasi Riset 4 Tahap Interaktif',
        '5 Metrik Kunci & Rasio Struktur Kolom',
        'Ringkasan Temuan Kualitas & ML Intelligence',
        'Topik Terdeteksi Otomatis ke Kompas Literatur',
      ],
    },
    {
      id: 'preview-tanya-vela',
      title: 'Tanya VELA · Asisten AI Riset & Studio RAG',
      caption:
        'Asisten AI kontekstual dengan sintesis Narasi Akademik 6 Paragraf otomatis, chat tanpa API key maupun via Ollama/Gemini, riwayat sesi, pintasan Copilot Ctrl+J, dan tab Studio AI (DKB, Model & Benchmark TDEB).',
      aspectRatio: '16/10',
      badge: 'AI & Studio RAG',
      imageSrc: '/screenshots/tanya-vela.png',
      tag: 'Tanya VELA',
      compass: 'utama',
      routeTo: '/tanya-vela?preview',
      details: [
        'Sintesis Narasi Akademik 6 Paragraf Otomatis',
        'Mesin AI Akademik Lokal, RAG DKB, Ollama & Gemini',
        'Tab Studio AI: Knowledge Base, LoRA & TDEB',
        'Akses Cepat Copilot Drawer dari Semua Halaman (Ctrl+J)',
      ],
    },
    {
      id: 'preview-dataset-search',
      title: 'Cari, Unduh & Analisis Dataset Publik',
      caption:
        'Pencarian dataset lintas Hugging Face, Kaggle, Zenodo, dan OpenML dengan saran topik instan serta tombol unduh CSV atau analisis otomatis langsung di VELA dalam satu klik.',
      aspectRatio: '16/10',
      badge: 'Eksplorasi Empiris',
      imageSrc: '/screenshots/dataset-search.png',
      tag: 'Cari Dataset',
      compass: 'empiris',
      routeTo: '/cari-dataset?preview',
      details: [
        '4 Sumber Publik: Hugging Face, Kaggle, Zenodo & OpenML',
        'Filter Penyedia & Contoh Topik Cepat',
        'Unduh CSV atau Analisis Langsung 1 Klik',
        'Terhubung Langsung ke Workspace Overview',
      ],
    },
    {
      id: 'preview-dataset',
      title: 'Kamus Data, Spreadsheet & Pembersihan',
      caption:
        'Tabel kamus data interaktif (tipe kolom, persentase kosong, nilai unik, ringkasan distribusi) disertai spreadsheet pratinjau cepat, salin TSV untuk Excel, Studio Pembersihan Lanjutan, dan riwayat versi.',
      aspectRatio: '16/10',
      badge: 'Dataset & Versioning',
      imageSrc: '/screenshots/dataset.png',
      tag: 'Dataset',
      compass: 'empiris',
      routeTo: '/dataset?preview',
      details: [
        'Kamus Kolom Interaktif & Unduh CSV',
        'Spreadsheet Pratinjau + Salin TSV untuk Excel',
        'Studio Pembersihan Lanjutan Tanpa Timpa Asli',
        'Riwayat Versi Bersih di IndexedDB & Server',
      ],
    },
    {
      id: 'preview-analysis-health',
      title: 'Analisis Pilar 1 · Kesehatan Data & Diagnosis',
      caption:
        'Audit kualitas data menyeluruh yang mengelompokkan temuan berdasarkan tingkat severitas, memisahkan analisis nilai kosong, baris duplikat, dan deteksi outlier.',
      aspectRatio: '16/10',
      badge: 'Pilar 1 · Kesehatan Data',
      imageSrc: '/screenshots/analysis-health.png',
      tag: 'Kesehatan Data',
      compass: 'empiris',
      routeTo: '/analisis/diagnosis?preview',
      details: [
        'Navigasi 4 Pilar Analisis & Sub-Tab Terstruktur',
        'Diagnosis Kualitas Berbasis Severitas',
        'Audit Nilai Kosong, Duplikat & Outlier Terpisah',
        'Saran Perbaikan Terhubung ke Studio Pembersihan',
      ],
    },
    {
      id: 'preview-analysis-profile',
      title: 'Analisis Pilar 2 · Statistik Deskriptif & Fingerprint',
      caption:
        'Statistik deskriptif terperinci per kolom (mean, median, simpangan baku, skewness, kuartil Q1/Q3), sebaran nilai kategorikal, dan sidik jari integritas SHA-256.',
      aspectRatio: '16/10',
      badge: 'Pilar 2 · Profil & Sebaran',
      imageSrc: '/screenshots/analysis-profile.png',
      tag: 'Statistik',
      compass: 'empiris',
      routeTo: '/analisis/statistik?preview',
      details: [
        'Statistik Deskriptif Lengkap Numerik & Kategorikal',
        'Deteksi Kemencengan (Skewness) & Rentang Kuartil',
        'Sidik Jari Dataset (SHA-256 Fingerprint)',
        'Integrasi Konteks ke Pencarian Literatur',
      ],
    },
    {
      id: 'preview-analysis-visual',
      title: 'Analisis Pilar 3 · 10 Jenis Grafik & Ekspor PNG/SVG',
      caption:
        'Eksplorasi visual interaktif hingga 10 jenis grafik (Histogram, Box Plot, KDE, ECDF, Q-Q Plot, Scatter, Korelasi) dilengkapi tombol ekspor langsung PNG dan SVG standar publikasi ilmiah.',
      aspectRatio: '16/10',
      badge: 'Pilar 3 · Visualisasi & Relasi',
      imageSrc: '/screenshots/analysis-visual.png',
      tag: 'Visualisasi',
      compass: 'empiris',
      routeTo: '/analisis/visualisasi?preview',
      details: [
        '10 Jenis Grafik Statistik & Matriks Korelasi',
        'Ekspor Resolusi Publikasi ke PNG & SVG',
        'Toggle Jumlah vs Persentase & Mode Tabel',
        'Visual Kontras Tinggi Ramah Mode Gelap/Terang',
      ],
    },
    {
      id: 'preview-analysis-inferential',
      title: 'Analisis Pilar 4 · 16 Uji Hipotesis Inferensial',
      caption:
        'Pilar statistik inferensial dengan 16 metode pengujian parametrik dan non-parametrik lengkap dengan pemeriksaan asumsi normalitas/homogenitas serta interpretasi p-value.',
      aspectRatio: '16/10',
      badge: 'Pilar 4 · Uji Hipotesis',
      imageSrc: '/screenshots/analysis-inferential.png',
      tag: 'Uji Inferensial',
      compass: 'empiris',
      routeTo: '/analisis/inferensial?preview',
      details: [
        '16 Metode Uji Inferensial Parametrik & Non-Parametrik',
        'Audit Asumsi Statistik Sebelum Pengujian',
        'Interpretasi Nilai p & Ukuran Efek Secara Jelas',
        'Siap Dikutip ke Laporan Metodologi Penelitian',
      ],
    },
    {
      id: 'preview-ml',
      title: 'ML Intelligence · Deteksi Tugas & Evaluasi Model',
      caption:
        'Deteksi otomatis jenis tugas machine learning (Klasifikasi, Regresi, Clustering) lengkap dengan skor kecocokan, perbandingan algoritma dalam mode Kartu maupun Matriks, dan evaluasi model nyata.',
      aspectRatio: '16/10',
      badge: 'Machine Learning',
      imageSrc: '/screenshots/ml-intelligence.png',
      tag: 'ML Intelligence',
      compass: 'empiris',
      routeTo: '/ml?preview',
      details: [
        'Deteksi Otomatis Tugas & Variabel Target',
        'Peringkat Metode Kandidat (Random Forest, GB, SVM, dll.)',
        'Tampilan Kartu & Matriks Perbandingan Akurasi/Kecepatan',
        'Audit Kesiapan ML & Pengujian K-Fold Cross-Validation',
      ],
    },
    {
      id: 'preview-vision',
      title: 'Vision Intelligence · Citra, ONNX/ML & Audit Video',
      caption:
        'Ruang kerja Computer Vision untuk mengaudit koleksi gambar/folder berlabel/arsip ZIP, melatih model klasifikasi gambar, serta mengaudit koleksi klip video 100% lokal di browser.',
      aspectRatio: '16/10',
      badge: 'Computer Vision',
      imageSrc: '/screenshots/vision.png',
      tag: 'Vision',
      compass: 'empiris',
      routeTo: '/vision?preview',
      details: [
        'Audit Kualitas Gambar, Folder Berlabel & Arsip ZIP',
        'Tab Klasifikasi & Training Gambar (ONNX / ML)',
        'Tab Audit Dataset Video 100% Lokal di Browser',
        'Rekomendasi Arsitektur Model Vision Otomatis',
      ],
    },
    {
      id: 'preview-research',
      title: 'Pustaka Akademik, SINTA/Scopus & Daftar Pustaka',
      caption:
        'Penelusuran literatur lintas 6 indeks ilmiah dengan saran kata kunci otomatis dari dataset aktif, verifikasi SINTA 1–6 / DOAJ / Scopus, serta manajemen Daftar Pustaka (.bib/.ris).',
      aspectRatio: '16/10',
      badge: 'Kompas Literatur',
      imageSrc: '/screenshots/research.png',
      tag: 'Pustaka & SINTA',
      compass: 'literatur',
      routeTo: '/riset?preview',
      details: [
        'Saran Kueri Otomatis Berbasis Fingerprint Dataset',
        '6 Indeks: OpenAlex, Crossref, S2, Europe PMC, OpenAIRE, Scopus',
        'Verifikasi Akreditasi SINTA 1–6, DOAJ & Scopus Terpisah',
        'Keranjang Daftar Pustaka Ekspor BibTeX (.bib) & RIS (.ris)',
      ],
    },
    {
      id: 'preview-gap',
      title: 'Research Gap & Pemetaan Celah Penelitian',
      caption:
        'Tab khusus pemetaan celah penelitian dan lanskap tren literatur untuk mengidentifikasi ruang kebaruan riset berbasis bukti artikel yang dianalisis.',
      aspectRatio: '16/10',
      badge: 'Kompas Literatur',
      imageSrc: '/screenshots/research-gap.png',
      tag: 'Research Gap',
      compass: 'literatur',
      routeTo: '/riset?tab=gap&preview',
      details: [
        'Identifikasi Kandidat Research Gap Berbasis Bukti',
        'Pemetaan Tren & Lanskap Publikasi Tahunan',
        'Simpan Celah Terpilih Langsung ke Laporan A4',
        'Terintegrasi dengan Diskusi Tanya VELA AI',
      ],
    },
    {
      id: 'preview-report',
      title: 'Laporan Riset A4 Siap Cetak PDF & Ekspor HTML',
      caption:
        'Penyusun laporan modular dengan 7 bagian yang dapat dikustomisasi (Identitas Data, Narasi 6 Paragraf, Diagnosis, Statistik, ML, Daftar Pustaka APA, Research Gap) siap cetak PDF A4 atau unduh HTML.',
      aspectRatio: '16/10',
      badge: 'Kompas Literatur',
      imageSrc: '/screenshots/report.png',
      tag: 'Laporan A4',
      compass: 'literatur',
      routeTo: '/laporan?preview',
      details: [
        '7 Bagian Modular dengan Preset Penuh & Ringkas Eksekutif',
        'Judul Laporan & Catatan Peneliti Kustom',
        'Cetak / Simpan PDF Standar A4 & Unduh HTML',
        'Dukungan Kompilasi Laporan Server (Desktop Engine)',
      ],
    },
    {
      id: 'preview-editor',
      title: 'Editor Analisis · Notebook Python Pyodide di Browser',
      caption:
        'Notebook Python interaktif berbasis WebAssembly (Pyodide) lengkap dengan snippet cepat, tata letak Split/Vertikal, Konsol Output, Inspektor Variabel & Paket, serta dukungan berkas .ipynb dan .py.',
      aspectRatio: '16/10',
      badge: 'Workspace Studio',
      imageSrc: '/screenshots/editor.png',
      tag: 'Editor Python',
      compass: 'empiris',
      routeTo: '/editor?preview',
      details: [
        'Runtime Python (pandas, numpy, sklearn, matplotlib) di Browser',
        'Sel Kode Python & Catatan Markdown + Snippet Cepat',
        'Konsol Output & Inspektor Variabel secara Langsung',
        'Impor & Ekspor Penuh .ipynb dan .py (IndexedDB Lokal)',
      ],
    },
    {
      id: 'preview-node-editor',
      title: 'Visual Node Editor · 117+ Node Pipeline ML',
      caption:
        'Kanvas visual pipeline machine learning dengan palet 117+ node, preset Klasifikasi/Regresi/Clustering, validasi koneksi, Plugin ML, ekspor artefak & kode Python, serta tombol Buka di Editor.',
      aspectRatio: '16/10',
      badge: 'Workspace Studio',
      imageSrc: '/screenshots/node-editor.png',
      tag: 'Node Editor',
      compass: 'empiris',
      routeTo: '/node-editor?preview',
      details: [
        'Palet 117+ Node (Data, Validasi, Preprocessing, Model, Evaluasi)',
        'Preset Pipeline Otomatis + Minimap & Multi-Pipeline',
        'Validasi Koneksi, Undo/Redo & Manajer Plugin ML',
        'Ekspor Artefak/Kode Python & Buka Langsung di Editor',
      ],
    },
    {
      id: 'preview-about',
      title: 'Tentang VELA · Filosofi Dual-Compass & Glosarium',
      caption:
        'Halaman identitas VELA yang memaparkan filosofi layar rasi bintang Vela, tim pengembang Metriks Studio, Kredit Sinematik, status penyimpanan lokal IndexedDB, serta Glosarium Istilah Riset interaktif.',
      aspectRatio: '16/10',
      badge: 'Identitas & Privasi',
      imageSrc: '/screenshots/about.png',
      tag: 'Tentang VELA',
      compass: 'utama',
      routeTo: '/tentang?preview',
      details: [
        'Filosofi Brand & Logo Layar Dual-Compass VELA',
        'Modal Kredit Sinematik & Ulangi Tur Panduan',
        'Kontrol Transparan Penyimpanan Lokal IndexedDB',
        'Glosarium Interaktif Istilah Statistik, ML & Publikasi',
      ],
    },
  ],

  systemRequirements: [
    {
      id: 'req-browser',
      category: 'Akses Web Browser',
      headline: 'Chrome, Edge, Firefox, Safari',
      detail:
        'Browser modern dengan dukungan IndexedDB & WebAssembly untuk Editor Python Pyodide, Audit Video lokal, dan mode pratinjau instan.',
      icon: 'globe',
    },
    {
      id: 'req-runtime',
      category: 'Backend & Desktop Lokal',
      headline: 'Python 3.11+ & Node.js 20+',
      detail:
        'Dibutuhkan saat menjalankan Backend API FastAPI (:8000), Vite frontend, atau versi Desktop PySide6 (run.py) dari source code.',
      icon: 'cpu',
    },
    {
      id: 'req-ram',
      category: 'Memori (RAM)',
      headline: 'Minimum 4 GB · Disarankan 8 GB+',
      detail:
        'RAM 8 GB atau lebih disarankan untuk dataset besar, pelatihan model K-Fold CV, Node Editor, dan menjalankan LLM Ollama lokal.',
      icon: 'layers',
    },
    {
      id: 'req-storage',
      category: 'Penyimpanan & Jaringan',
      headline: 'IndexedDB Lokal / SQLite',
      detail:
        'Workspace web disimpan lokal di IndexedDB tanpa login. Koneksi internet hanya diperlukan untuk pencarian dataset publik, paper SINTA/Scopus, atau Gemini API.',
      icon: 'hard-drive',
    },
  ],

  installationGuides: [
    {
      id: 'web-stack',
      label: 'VELA Web (FastAPI + Vite)',
      steps: [
        {
          step: 1,
          title: 'Clone Repositori Resmi VELA',
          description:
            'Unduh kode sumber terbaru VELA dari GitHub lalu masuk ke direktori proyek utama.',
          codeSnippet: 'git clone https://github.com/Hamdi-Yahya/VELA.git && cd VELA',
        },
        {
          step: 2,
          title: 'Pasang Dependensi Backend (Python)',
          description:
            'Buat virtual environment (.venv) di root proyek lalu pasang paket backend dan server FastAPI/Uvicorn.',
          codeSnippet:
            'python -m venv .venv && .\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt fastapi "uvicorn[standard]"',
        },
        {
          step: 3,
          title: 'Pasang Dependensi Frontend (Node.js)',
          description:
            'Pasang paket antarmuka React 19, TypeScript, dan Vite yang berada di dalam folder web/.',
          codeSnippet: 'npm ci --prefix web',
        },
        {
          step: 4,
          title: 'Jalankan Backend (:8000) & Web (:5173)',
          description:
            'Jalankan FastAPI di Terminal 1 dan server dev Vite di Terminal 2. Buka http://localhost:5173 untuk Beranda Profil atau /workspace untuk ruang kerja.',
          codeSnippet:
            '.\\.venv\\Scripts\\python.exe -m uvicorn backend.web_api:app --host 127.0.0.1 --port 8000 --reload',
          extraSnippet: {
            label: 'Terminal 2 — Frontend Vite',
            code: 'npm run dev',
          },
        },
      ],
      firstRunTip:
        'Tanpa menjalankan backend sekalipun, Anda tetap bisa langsung membuka /workspace?preview untuk mencoba data contoh, Editor Python Pyodide, dan Audit Video lokal di browser.',
      troubleshootingTip:
        'Salin berkas .env.example menjadi .env bila ingin menambahkan kunci opsional seperti GEMINI_API_KEY, SEMANTIC_SCHOLAR_API_KEY, atau ELSEVIER_API_KEY.',
    },
    {
      id: 'desktop',
      label: 'VELA Desktop (Python & PySide6)',
      steps: [
        {
          step: 1,
          title: 'Clone Repositori Resmi VELA',
          description:
            'Salin repositori VELA yang memuat shared engine analisis sekaligus antarmuka desktop native PySide6.',
          codeSnippet: 'git clone https://github.com/Hamdi-Yahya/VELA.git && cd VELA',
        },
        {
          step: 2,
          title: 'Siapkan Virtual Environment (.venv)',
          description:
            'Isolasi dependensi Python 3.11+ di dalam folder .venv agar lingkungan sistem tetap bersih.',
          codeSnippet: 'python -m venv .venv',
        },
        {
          step: 3,
          title: 'Pasang Paket Desktop & Analisis',
          description:
            'Pasang PySide6, pandas, NumPy, SciPy, scikit-learn, PyArrow, Matplotlib, OpenCV, dan httpx.',
          codeSnippet: '.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt',
        },
        {
          step: 4,
          title: 'Luncurkan Aplikasi Desktop',
          description:
            'Jalankan entry point run.py untuk membuka antarmuka desktop offline lengkap dengan SQLite lokal dan Studio AI.',
          codeSnippet: '.\\.venv\\Scripts\\python.exe run.py',
        },
      ],
      firstRunTip:
        'Versi Desktop berbagi engine analisis, ML Graph, Vision, RAG/DKB, dan riset literatur yang sama persis dengan backend VELA Web.',
      troubleshootingTip:
        'Pada macOS/Linux, gunakan ./.venv/bin/python untuk perintah pip install dan menjalankan run.py.',
    },
  ],

  faqList: [
    {
      id: 'faq-what-is-vela',
      category: 'general',
      question: 'Apa itu VELA dan bagaimana hubungannya dengan DORA?',
      answer:
        'VELA (Visual Exploration & Literature Assistant) adalah evolusi generasi terbaru dari ekosistem DORA oleh Metriks Studio. VELA menyatukan seluruh kekuatan analisis data lokal dan paritas fitur desktop ke dalam arsitektur web Dual-Compass modern (Kompas Empiris & Kompas Literatur) lengkap dengan Analisis 4 Pilar, Visual Node Editor 117+ node, Editor Python WebAssembly (Pyodide), Vision & Video Audit, serta Tanya VELA AI/RAG.',
    },
    {
      id: 'faq-dual-compass',
      category: 'general',
      question: 'Apa makna filosofi Dual-Compass pada VELA?',
      answer:
        'Terinspirasi dari rasi bintang Vela (layar kapal penunjuk navigasi), VELA membagi ruang kerja menjadi dua kompas yang saling terhubung: Kompas Empiris (beraksen biru Cerulean) untuk pengolahan dataset, audit 4 pilar, 10 grafik publikasi, 16 uji inferensial, ML, Vision, dan Workspace Studio; serta Kompas Literatur (beraksen jingga Terracotta) untuk penelusuran paper lintas 6 indeks, verifikasi SINTA/DOAJ/Scopus, Research Gap, dan Laporan A4.',
    },
    {
      id: 'faq-no-backend',
      category: 'general',
      question: 'Apakah VELA Web bisa dicoba langsung tanpa menjalankan server backend?',
      answer:
        'Bisa. Klik tombol "Coba Mode Pratinjau" (/workspace?preview) untuk langsung menjelajahi seluruh modul dengan dataset contoh student_performance_2026.csv (18.420 baris). Selain itu, Editor Analisis Python (Pyodide WebAssembly), Audit Dataset Video lokal, manajemen proyek (.vela.json), Tanya VELA mode Akademik Lokal, serta Glosarium tetap berjalan langsung di browser. Backend FastAPI di port 8000 diperlukan untuk analisis file penuh, pelatihan K-Fold CV, Node Editor server, Vision training, dan pencarian literatur/DKB.',
    },
    {
      id: 'faq-analysis-4-pillars',
      category: 'general',
      question: 'Apa saja yang tersedia di Analisis 4 Pilar VELA?',
      answer:
        'Halaman Analisis VELA terstruktur menjadi empat pilar utama: (1) Kesehatan Data — diagnosis severitas, nilai kosong, duplikat, dan outlier; (2) Profil & Sebaran — statistik deskriptif, sebaran nilai, dan sidik jari SHA-256; (3) Visualisasi & Relasi — 10 jenis grafik statistik dengan ekspor PNG & SVG standar publikasi serta matriks korelasi; dan (4) Uji Hipotesis — 16 metode uji inferensial parametrik maupun non-parametrik beserta audit asumsinya.',
    },
    {
      id: 'faq-tanya-vela',
      category: 'general',
      question: 'Apakah Tanya VELA wajib menggunakan API key berbayar?',
      answer:
        'Tidak wajib. Tanya VELA mendukung mode Akademik Lokal dan generator Narasi Akademik 6 Paragraf yang berjalan langsung tanpa API key apa pun. Jika diinginkan, Anda dapat menghubungkannya ke Backend RAG berbasis Knowledge Base DKB (SQLite FTS5), model LLM lokal via Ollama (beserta adapter LoRA/QLoRA), atau Google Gemini API secara opsional.',
    },
    {
      id: 'faq-privacy-indexeddb',
      category: 'support',
      question: 'Bagaimana privasi data dan penyimpanan ruang kerja di VELA Web?',
      answer:
        'VELA Web bekerja tanpa memerlukan akun atau login. Workspace Editor Analisis, pipeline Node Editor, proyek riset (.vela.json), dan riwayat versi dataset bersih disimpan secara lokal di IndexedDB browser perangkat Anda (dapat dihapus kapan saja melalui halaman Tentang VELA). Audit Dataset Video dan kode Python Pyodide juga berjalan 100% di sisi browser tanpa mengirim file ke cloud.',
    },
    {
      id: 'faq-sinta-scopus',
      category: 'support',
      question: 'Bagaimana VELA memverifikasi jurnal SINTA, DOAJ, dan Scopus?',
      answer:
        'Modul Pustaka & SINTA menelusuri artikel melalui OpenAlex, Crossref, Semantic Scholar, Europe PMC, OpenAIRE, dan Scopus (opsional dengan ELSEVIER_API_KEY). Status akreditasi jurnal nasional SINTA (SINTA 1 sampai SINTA 6) diverifikasi dan ditampilkan secara terpisah dari status keterindeksan internasional DOAJ maupun Scopus agar akurat secara metodologis. Referensi pilihan dapat langsung diekspor ke BibTeX (.bib), RIS (.ris), dan daftar pustaka APA.',
    },
    {
      id: 'faq-editor-vs-node',
      category: 'general',
      question: 'Apa perbedaan Editor Analisis dan Visual Node Editor di Workspace Studio?',
      answer:
        'Editor Analisis adalah notebook Python interaktif di browser (Pyodide WebAssembly) untuk menulis sel kode pandas/numpy/scikit-learn/matplotlib dan catatan Markdown lengkap dengan Variable Inspector serta impor/ekspor .ipynb. Sementara Visual Node Editor menyediakan kanvas drag-and-drop berisi 117+ node (dengan preset Klasifikasi, Regresi, Clustering) untuk merangkai pipeline ML secara visual, memvalidasi koneksi, dan mengekspornya ke skrip Python atau langsung membukanya di Editor Analisis.',
    },
    {
      id: 'faq-accessibility',
      category: 'support',
      question: 'Fitur aksesibilitas apa saja yang tersedia di VELA?',
      answer:
        'Di halaman Pengaturan (/pengaturan), VELA menyediakan fitur Hover Text-to-Speech (TTS) yang membacakan tombol, judul, atau sel tabel saat pointer diarahkan selama 0,7 detik lengkap dengan pilihan suara dan kecepatan baca, pengaturan Skala Tampilan UI (Auto atau 70% hingga 150%), dukungan navigasi keyboard penuh (termasuk Ctrl+K dan Ctrl+J), serta tema Terang, Gelap, dan Ikuti Sistem.',
    },
    {
      id: 'faq-local-run',
      category: 'installation',
      question: 'Bagaimana cara menjalankan VELA penuh di komputer sendiri?',
      answer:
        'Clone repositori https://github.com/Hamdi-Yahya/VELA, pasang dependensi Python di virtual environment (.venv) dan dependensi Node.js via npm ci --prefix web. Selanjutnya jalankan FastAPI (uvicorn backend.web_api:app --port 8000) di terminal pertama dan npm run dev di terminal kedua — atau jalankan versi Desktop PySide6 secara langsung melalui perintah python run.py.',
    },
  ],
};
