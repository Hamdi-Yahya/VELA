# DORA Web — Design Document (Frontend React)

> Dokumen acuan untuk redesign frontend web DORA (Data Overview & Research Assistant).
> Basis: folder `web/` yang sudah ada (React + TypeScript + Vite). Logika Python di `app/` **tidak diubah**.
> Versi dokumen: 1.0 · 27 November 2026

---

## 0. Keputusan yang Sudah Disepakati

| Topik | Keputusan |
|---|---|
| Basis kode | Redesign `web/` yang ada. `lib/types.ts` dan cara memanggil 7 endpoint lama tetap sama. |
| Backend | `app/` tidak disentuh. 7 endpoint lama di `backend/web_api.py` tidak diubah. Fitur desktop dibuka lewat **endpoint pembungkus baru** yang hanya memanggil class yang sudah ada. |
| Cakupan | Semua fitur desktop masuk web, **kecuali Tanya DORA dan DORA Studio** (ditunda). |
| Editor Analysis & Node Editor | Tanpa login. Workspace disimpan **di browser pengguna** (IndexedDB). Kode Python dijalankan **di perangkat pengguna** (Pyodide/WebAssembly), bukan di cloud. |
| Warna | Hitam dan putih. Abu-abu hanya berupa opasitas dari hitam/putih. Warna status (merah/kuning/hijau) **tipis**, hanya untuk badge status. Tanpa gradasi. |
| Styling | Tailwind CSS v4. |
| Dark mode | Default mengikuti sistem, ada tombol manual (Sistem / Terang / Gelap), pilihan disimpan. |
| Halaman awal | `/` langsung **Overview**. Tidak ada halaman dashboard terpisah. |
| Bahasa UI | Bahasa Indonesia. |
| Prioritas | UX yang bisa dipahami orang awam. |

---

## 1. Prinsip Desain

### 1.1 Lima prinsip utama

1. **Satu layar, satu pertanyaan.** Setiap halaman menjawab satu pertanyaan pengguna. Contoh: "Apakah data saya bersih?" atau "Metode apa yang cocok?". Judul halaman ditulis sebagai jawaban atas pertanyaan itu.
2. **Jelaskan dulu, angka kemudian.** Setiap hasil teknis punya kalimat biasa di atasnya. Contoh: "3 kolom punya data kosong lebih dari 20%." Detail angka bisa dibuka setelahnya (progressive disclosure).
3. **Selalu ada langkah berikutnya.** Tidak ada halaman buntu. Empty state, error, dan hasil selalu ditutup dengan tombol aksi yang jelas.
4. **Istilah teknis tidak dibiarkan sendirian.** Istilah seperti outlier, korelasi, imputasi, atau skewness diberi garis bawah putus-putus. Saat di-hover atau di-tap, muncul penjelasan satu kalimat (komponen `<Term>`).
5. **Tenang dan jujur.** Tidak ada animasi dekoratif. Status loading menampilkan langkah yang sebenarnya sedang berjalan. Batasan ditulis terus terang, misalnya "Hanya 120 kolom pertama yang dianalisis."

### 1.2 Aturan anti "AI slop"

Yang **dilarang**:
- Gradasi dalam bentuk apa pun, baik background, teks, maupun border.
- Glassmorphism, blur latar, glow, dan mesh/ambient animation. `Ambient.tsx` dihapus.
- Ikon "sparkle/✨" untuk menandai fitur pintar. Emoji di UI.
- Hero besar dengan slogan kosong seperti "Unlock the power of your data".
- Kartu berwarna-warni dengan ikon di kotak bulat yang tidak memberi informasi.
- Shadow tebal. Kedalaman cukup dari **border 1px**.
- Angka count-up dan ring sweep animasi (`useCountUp`, `useRingSweep` dihapus).
- Copy generik seperti "Insight powerful", "AI-driven", atau "Seamless".

Yang **dipakai**:
- Tipografi sebagai elemen visual utama, dengan hierarki dari ukuran dan ketebalan.
- Grid rapi, garis 1px, banyak ruang kosong.
- Tabel dan daftar yang padat informasi tapi mudah dipindai.
- Copy yang spesifik dan memakai angka nyata dari data pengguna.

---

## 2. Cakupan Fitur & Sumber Data

| # | Halaman | Route | Sumber data | Status endpoint |
|---|---|---|---|---|
| 1 | Overview (halaman awal) | `/` | `POST /api/datasets/analyze`, `GET /api/ml/catalog` | Lama |
| 2 | Cari Dataset | `/cari-dataset` | `GET /api/datasets/search` | Lama |
| 3 | Dataset | `/dataset` | state analysis, `POST /api/datasets/clean` | Lama |
| 4 | Analisis | `/analisis/:tab?` | state analysis | Lama |
| 5 | ML Intelligence | `/ml` | state analysis + catalog, evaluasi model | Lama + **Baru** |
| 6 | Pustaka Akademik | `/riset` | `POST /api/research/search` | Lama |
| 7 | Research Gap | `/riset/gap` | hasil riset | Lama |
| 8 | Verifikasi Jurnal (SINTA/indeks) | panel di `/riset` | verifikasi jurnal | **Baru** |
| 9 | Laporan | `/laporan` | state analysis + riset | Lama |
| 10 | Vision Intelligence | `/vision` | analisis gambar | **Baru** |
| 11 | Editor Analisis | `/editor` | lokal (Pyodide + IndexedDB) | Tidak butuh server |
| 12 | Node Editor | `/node-editor` | registry node, ekspor graph | **Baru** (tanpa data pengguna) |
| 13 | Riwayat Versi Dataset | panel di `/dataset` | lokal (IndexedDB) | Tidak butuh server |
| 14 | Tentang & Kredit | `/tentang` | statis | — |

**Ditunda (tidak muncul di navigasi):** Tanya DORA, DORA Studio.
**Tidak dibawa ke web:** scale preset 70–150% (diganti zoom browser), instalasi paket runtime, credits sinematik (diganti halaman kredit sederhana).

---

## 3. Tech Stack Frontend

| Kebutuhan | Pilihan | Alasan |
|---|---|---|
| Framework | React 19 + TypeScript 5.9 + Vite 7 | Sudah dipakai di `web/` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | Sesuai keputusan; token lewat `@theme` |
| Routing | React Router v7 | URL per halaman dan tab, sehingga tombol back dan link bisa dibagikan |
| Server state | TanStack Query v5 | Cache, retry, status loading/error yang konsisten |
| Client state | Zustand | Pengganti state di root `App.tsx`, alur data tetap sama |
| Penyimpanan lokal | Dexie (IndexedDB) | Workspace editor, node graph, riwayat versi dataset |
| Python di browser | Pyodide (di Web Worker) | Editor Analysis & Node Editor dijalankan di perangkat pengguna |
| Editor kode | CodeMirror 6 (`@uiw/react-codemirror`, mode Python) | Ringan, mendukung tema terang/gelap |
| Node editor | React Flow (`@xyflow/react`) | Standar untuk graph editor di React |
| Grafik | Recharts | Bisa diatur monokrom sepenuhnya |
| Tabel besar | TanStack Table + TanStack Virtual | Preview dan statistik per kolom |
| Ikon | lucide-react (stroke 1.5) | Garis tipis, konsisten, monokrom |
| Komponen dasar aksesibel | Radix UI primitives (Dialog, Popover, Tabs, Tooltip, DropdownMenu) | Keyboard & screen reader sudah ditangani |
| Font | Inter (UI) + Plus Jakarta Sans (judul), self-hosted di `/fonts/` | Tetap seperti sekarang |

Yang dihapus: `Ambient.tsx`, `lib/motion.ts` (count-up, ring sweep, scroll reveal), dan `app.css` (4.163 baris, diganti Tailwind).

---

## 4. Design Tokens

### 4.1 Warna

Hanya dua warna dasar: **hitam `#0A0A0A`** dan **putih `#FFFFFF`**. Semua abu-abu adalah campuran keduanya, dinyatakan sebagai token agar kontras terjaga.

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--bg` | `#FFFFFF` | `#0A0A0A` | Latar halaman |
| `--surface` | `#FFFFFF` | `#111111` | Kartu, panel |
| `--subtle` | `#F5F5F5` | `#1A1A1A` | Hover baris, latar kode, header tabel |
| `--line` | `#E5E5E5` | `#262626` | Border 1px, pemisah |
| `--line-strong` | `#0A0A0A` | `#FFFFFF` | Border elemen aktif/fokus |
| `--fg` | `#0A0A0A` | `#FAFAFA` | Teks utama |
| `--fg-2` | `#404040` | `#C7C7C7` | Teks sekunder |
| `--muted` | `#737373` | `#8A8A8A` | Keterangan, label kecil |
| `--inverse-bg` | `#0A0A0A` | `#FAFAFA` | Tombol primer |
| `--inverse-fg` | `#FFFFFF` | `#0A0A0A` | Teks tombol primer |

**Warna status — hanya untuk badge, ikon status, dan garis kiri kartu masalah:**

| Token | Terang (teks / latar) | Gelap (teks / latar) | Arti |
|---|---|---|---|
| `--critical` / `--critical-bg` | `#B42318` / `#FEF3F2` | `#F97066` / `#2A1211` | Kritis — harus diperbaiki |
| `--warning` / `--warning-bg` | `#93600A` / `#FFFAEB` | `#FDB022` / `#2A1F0A` | Peringatan — sebaiknya dicek |
| `--good` / `--good-bg` | `#067647` / `#ECFDF3` | `#47CD89` / `#0C2318` | Baik — tidak ada masalah |
| `info` | pakai `--fg-2` / `--subtle` | sama | Info — netral, tanpa warna |

Aturan:
- Warna status **tidak pernah** dipakai sebagai satu-satunya penanda. Selalu ada ikon dan label teks: `● Kritis`, `▲ Peringatan`, `✓ Baik`.
- Warna status **tidak pernah** dipakai untuk tombol, link, heading, atau grafik umum.
- Grafik memakai hitam/abu saja (lihat §10).

### 4.2 Tipografi

| Token | Ukuran / line-height | Berat | Font | Dipakai untuk |
|---|---|---|---|---|
| `display` | 32 / 40 | 600 | Plus Jakarta Sans | Judul halaman |
| `title` | 20 / 28 | 600 | Plus Jakarta Sans | Judul seksi |
| `heading` | 16 / 24 | 600 | Inter | Judul kartu |
| `body` | 15 / 24 | 400 | Inter | Teks utama |
| `small` | 13 / 20 | 400 | Inter | Keterangan, sel tabel |
| `label` | 12 / 16 | 500, uppercase, tracking 0.04em | Inter | Overline, label grup navigasi |
| `metric` | 28 / 32 | 600, `tabular-nums` | Inter | Angka ringkasan |
| `mono` | 13 / 20 | 400 | JetBrains Mono / ui-monospace | Kode, nama kolom |

Angka selalu memakai `tabular-nums` dan `Intl.NumberFormat("id-ID")`.

### 4.3 Spasi, radius, garis

- Skala spasi: kelipatan 4px (Tailwind default).
- Padding kartu 20px (desktop), 16px (mobile). Jarak antar seksi 40px.
- Radius: `--radius-sm 6px` (badge, input), `--radius-md 10px` (kartu, tombol), `--radius-lg 14px` (dialog).
- Shadow: **tidak ada**, kecuali dialog/popover, yang memakai `0 8px 24px rgb(0 0 0 / 0.08)` (terang) dan border di mode gelap.
- Fokus: outline 2px `--line-strong` dengan offset 2px, selalu terlihat saat navigasi keyboard.

### 4.4 Gerak

- Durasi 120ms (hover), 180ms (buka panel/dialog). Easing `ease-out`.
- Hanya opacity dan transform kecil (≤4px). Tidak ada bounce atau animasi dekoratif.
- `prefers-reduced-motion: reduce` mematikan semua transisi.

### 4.5 Implementasi Tailwind v4

`src/styles/index.css`:

```css
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

:root {
  --bg: #ffffff; --surface: #ffffff; --subtle: #f5f5f5;
  --line: #e5e5e5; --line-strong: #0a0a0a;
  --fg: #0a0a0a; --fg-2: #404040; --muted: #737373;
  --inverse-bg: #0a0a0a; --inverse-fg: #ffffff;
  --critical: #b42318; --critical-bg: #fef3f2;
  --warning: #93600a;  --warning-bg: #fffaeb;
  --good: #067647;     --good-bg: #ecfdf3;
}
.dark {
  --bg: #0a0a0a; --surface: #111111; --subtle: #1a1a1a;
  --line: #262626; --line-strong: #ffffff;
  --fg: #fafafa; --fg-2: #c7c7c7; --muted: #8a8a8a;
  --inverse-bg: #fafafa; --inverse-fg: #0a0a0a;
  --critical: #f97066; --critical-bg: #2a1211;
  --warning: #fdb022;  --warning-bg: #2a1f0a;
  --good: #47cd89;     --good-bg: #0c2318;
}

@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-subtle: var(--subtle);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);
  --color-fg: var(--fg);
  --color-fg-2: var(--fg-2);
  --color-muted: var(--muted);
  --color-inverse: var(--inverse-bg);
  --color-on-inverse: var(--inverse-fg);
  --color-critical: var(--critical);
  --color-critical-bg: var(--critical-bg);
  --color-warning: var(--warning);
  --color-warning-bg: var(--warning-bg);
  --color-good: var(--good);
  --color-good-bg: var(--good-bg);
  --font-display: "Plus Jakarta Sans", Inter, system-ui, sans-serif;
  --font-sans: Inter, system-ui, sans-serif;
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 14px;
}

body { @apply bg-bg text-fg font-sans antialiased; }
```

Pemakaian: `bg-surface border border-line text-fg-2`, `bg-inverse text-on-inverse`, `bg-critical-bg text-critical`. **Jangan** memakai warna Tailwind bawaan (`blue-500`, `slate-*`, dll.). Aturan ini bisa dipaksakan lewat ESLint (`eslint-plugin-tailwindcss` dengan whitelist).

---

## 5. Dark Mode

- Tiga pilihan: **Sistem** (default), **Terang**, **Gelap**. Diatur lewat tombol di header (ikon matahari/bulan/monitor) yang membuka menu kecil.
- Pilihan disimpan di `localStorage` dengan key `dora-theme`.
- Agar layar tidak berkedip putih saat halaman dimuat, tambahkan script inline di `index.html` sebelum React dimuat:

```html
<script>
  (function () {
    try {
      var t = localStorage.getItem("dora-theme") || "system";
      var dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
    } catch (e) {}
  })();
</script>
```

- Saat mode "Sistem", dengarkan `matchMedia(...).addEventListener("change")` agar tampilan ikut berubah ketika pengaturan perangkat berubah.
- CodeMirror, React Flow, dan Recharts membaca token yang sama (lewat `getComputedStyle` atau CSS variable langsung).
- Halaman Laporan selalu dicetak dalam mode terang (`@media print` memaksa token terang).

---

## 6. Struktur Layout & Navigasi

### 6.1 App shell (≥1024px)

```
┌──────────────┬─────────────────────────────────────────────────────┐
│ DORA         │  [Dataset aktif: penjualan.csv · 1.240 baris ▾]  ◐ │  ← header 56px
│              ├─────────────────────────────────────────────────────┤
│ MULAI        │                                                     │
│  Overview    │   Overline                                          │
│              │   Judul halaman (display)                           │
│ DATA         │   Satu kalimat penjelasan untuk orang awam.         │
│  Cari Dataset│                                                     │
│  Dataset   ● │   ───────────────────────────────────────────────   │
│  Analisis  ● │                                                     │
│              │   Konten (max-width 1200px)                         │
│ MODEL        │                                                     │
│  ML        ● │                                                     │
│              │                                                     │
│ RISET        │                                                     │
│  Pustaka     │                                                     │
│  Research Gap│                                                     │
│  Laporan   ● │                                                     │
│              │                                                     │
│ ALAT         │                                                     │
│  Editor      │                                                     │
│  Node Editor │                                                     │
│  Vision      │                                                     │
│              │                                                     │
│ Tentang      │                                                     │
└──────────────┴─────────────────────────────────────────────────────┘
   240px
```

- Item bertanda ● membutuhkan dataset. Jika belum ada dataset, item tetap bisa diklik dan halamannya menampilkan empty state yang mengarahkan ke unggah. Item **tidak** dikunci diam-diam. Di sebelah label ada keterangan kecil "butuh dataset".
- Item aktif ditandai dengan latar `--subtle`, teks `--fg` tebal, dan garis kiri 2px `--line-strong`.
- **Dataset switcher** di header: menampilkan nama file aktif. Menu dropdown berisi "Ganti dataset", "Lihat riwayat versi", dan "Tutup dataset".
- Sidebar bisa diciutkan menjadi 64px (hanya ikon + tooltip). Pilihan disimpan di localStorage.

### 6.2 Tablet & mobile

| Lebar | Perilaku |
|---|---|
| ≥1280px | Sidebar penuh, konten 2–3 kolom |
| 1024–1279px | Sidebar penuh, konten 2 kolom |
| 768–1023px | Sidebar menjadi drawer (tombol ☰ di header) |
| <768px | Drawer + konten 1 kolom; tabel lebar bisa di-scroll horizontal di dalam kartu (bukan halaman); tab berubah menjadi select |

Node Editor dan Editor Analisis di bawah 768px menampilkan pesan: "Editor paling nyaman dipakai di layar laptop. Kamu tetap bisa melihat dan menjalankan isi workspace di sini." Mode baca tetap tersedia.

### 6.3 Pola header halaman (`<PageHeader>`)

```
OVERLINE KECIL (label)
Judul halaman
Satu–dua kalimat yang menjelaskan apa yang bisa dilakukan di halaman ini.
[meta: 1.240 baris · 18 kolom]                         [Aksi sekunder] [Aksi primer]
```

---

## 7. Fondasi UX untuk Orang Awam

### 7.1 Alur utama yang selalu terlihat

Di Overview (dan sebagai indikator kecil di header setelah dataset aktif) ditampilkan **4 langkah**:

```
① Unggah data   →   ② Periksa kualitas   →   ③ Pilih metode   →   ④ Cari referensi & buat laporan
   selesai ✓           2 masalah ditemukan       belum dibuka          belum dibuka
```

Setiap langkah adalah link. Statusnya dihitung di frontend dari state yang ada, tanpa logika backend baru.

### 7.2 Komponen `<Term>` (glosarium)

Istilah teknis dibungkus `<Term id="outlier">outlier</Term>`. Teksnya diberi garis bawah putus-putus. Saat di-hover atau di-tap, muncul popover berisi:
- Definisi satu kalimat.
- "Kenapa penting" dalam satu kalimat.
- Link "Baca di glosarium" menuju `/tentang#glosarium`.

Isi glosarium disimpan di `src/content/glossary.ts`. Daftar minimal:

| Istilah | Penjelasan awam |
|---|---|
| Dataset | Kumpulan data berbentuk tabel, seperti satu sheet Excel. |
| Kolom / fitur | Satu jenis informasi, misalnya "umur" atau "kota". |
| Baris | Satu catatan data, misalnya satu pelanggan. |
| Nilai kosong (missing) | Sel yang tidak berisi data. |
| Duplikat | Baris yang isinya sama persis dengan baris lain. |
| Outlier | Nilai yang jauh berbeda dari kebanyakan nilai lain di kolomnya. |
| Distribusi | Gambaran seberapa sering tiap nilai muncul. |
| Korelasi | Seberapa kuat dua kolom naik-turun bersama. Nilainya -1 sampai 1. |
| Skewness | Seberapa miring sebaran data ke satu sisi. |
| Imputasi | Mengisi nilai kosong dengan perkiraan, misalnya rata-rata. |
| Target | Kolom yang ingin ditebak oleh model. |
| Klasifikasi / Regresi / Clustering | Menebak kategori / menebak angka / mengelompokkan tanpa label. |
| Fingerprint | Ringkasan ciri khas dataset untuk mencocokkan dengan riset terkait. |
| Research gap | Topik yang belum banyak diteliti, sehingga berpeluang untuk penelitian baru. |
| SINTA | Indeks jurnal nasional Indonesia (peringkat S1–S6). |

### 7.3 Pola "ringkasan → detail"

Setiap hasil analisis ditampilkan dalam tiga lapis:
1. **Kalimat ringkasan** (body, tebal sebagian). Contoh: "Data kamu cukup bersih. Ada **2 hal** yang sebaiknya dicek."
2. **Kartu temuan**: status, judul, dampak, dan tombol aksi.
3. **Detail teknis** (tabel/grafik) di dalam `<Disclosure>` "Lihat angka lengkap". Untuk pengguna awam bagian ini tertutup secara default. Pilihan buka/tutup terakhir diingat per halaman.

### 7.4 Aturan microcopy

| Hindari | Gunakan |
|---|---|
| "Error 413" | "File terlalu besar. Batasnya 10 MB. Coba simpan sebagian baris saja, lalu unggah lagi." |
| "Processing…" | "Membaca file… → Menghitung statistik… → Memeriksa kualitas…" |
| "No data" | "Belum ada dataset. Unggah file CSV untuk mulai." + tombol |
| "Impute" | "Isi nilai kosong otomatis" + `<Term>` imputasi |
| "Drop rows" | "Hapus baris yang ada nilai kosongnya" |
| "Score 0.87" | "Sangat cocok (87/100)" |
| "Rate limit exceeded" | "Terlalu banyak permintaan dalam 1 menit. Tunggu sebentar, lalu coba lagi." + hitung mundur |

- Sapaan: "kamu" (santai, konsisten). Kalimat aktif, maksimal ±20 kata.
- Pesan dari backend (sudah Bahasa Indonesia) ditampilkan apa adanya. Jika ada, ditambahkan saran tindakan dari frontend berdasarkan status HTTP.

### 7.5 Pola state wajib untuk setiap halaman/kartu

| State | Tampilan |
|---|---|
| Kosong | Ilustrasi garis sederhana (opsional, monokrom) + 1 kalimat + tombol aksi utama |
| Memuat | Skeleton sesuai bentuk konten. Proses >2 detik menampilkan daftar langkah. Proses >10 detik menampilkan "Ini bisa memakan waktu hingga ±1 menit untuk file besar." |
| Error | Kartu dengan garis kiri merah, judul masalah, penyebab yang mungkin, dan tombol "Coba lagi" serta aksi alternatif |
| Sebagian | Misalnya data dipotong ke 120 kolom: banner netral yang menjelaskan batas |
| Berhasil | Konten + toast singkat (3 detik) jika ada aksi yang selesai |

### 7.6 Aksi berisiko

- Membersihkan data (hapus baris) didahului **dialog pratinjau**: "Akan menghapus 84 baris (6,8%). Data asli kamu tidak berubah. Hasilnya diunduh sebagai file baru."
- Menghapus workspace atau versi lokal memakai dialog konfirmasi dengan nama item yang jelas, ditambah toast "Dihapus · Batalkan" selama 6 detik.

### 7.7 Tur singkat (pertama kali)

Saat kunjungan pertama, muncul kartu kecil di Overview berisi "Baru di DORA? Lihat cara kerjanya dalam 4 langkah" dengan tombol **Mulai tur** dan **Lewati**. Tur ditampilkan sebagai 4 popover yang menyorot elemen nyata. Status "sudah dilihat" disimpan di localStorage. Tur bisa dibuka lagi dari Tentang.

Tersedia juga **contoh dataset** ("Coba dengan data contoh"). File CSV kecil di `public/samples/` diunggah ke endpoint yang sama, sehingga pengguna bisa mencoba tanpa punya data.

---

## 8. Spesifikasi Halaman

### 8.1 Overview — `/` (halaman awal)

**Pertanyaan yang dijawab:** "Bagaimana kondisi data saya, dan apa yang harus saya lakukan selanjutnya?"

**A. Belum ada dataset**

```
MULAI
Kenali data kamu dalam beberapa menit
DORA memeriksa kualitas data, menyarankan metode machine learning,
dan mencarikan penelitian terkait. Semua dalam Bahasa Indonesia.

┌──────────────────────────────────────────────┐  ┌──────────────────────────┐
│                                              │  │ Cara kerja               │
│        Seret file CSV ke sini                │  │ ① Unggah data            │
│        atau  [ Pilih file ]                  │  │ ② Periksa kualitas       │
│                                              │  │ ③ Pilih metode           │
│   CSV · maksimal 10 MB · 120 kolom pertama   │  │ ④ Cari referensi         │
│                                              │  │                          │
│   Belum punya data? [Coba data contoh]       │  │ Data kamu tidak disimpan │
│                     [Cari dataset publik →]  │  │ di server setelah        │
└──────────────────────────────────────────────┘  │ analisis selesai.*       │
                                                  └──────────────────────────┘
```

\* Kalimat privasi harus dikonfirmasi ke perilaku `_receive_upload` (temp file). Jika tidak dihapus, kalimat ini diganti.

- Validasi di frontend **sebelum** upload: ekstensi `.csv` dan ukuran ≤10 MB. Jika gagal, pesan langsung tampil tanpa request.
- Selama upload: progress bar (XHR `upload.onprogress`), lalu daftar langkah analisis.

**B. Dataset aktif**

```
DATASET AKTIF
penjualan_2025.csv
Diperiksa 27 Nov 2026, 23:10                     [Ganti dataset] [Buat laporan]

┌ Ringkasan ─────────────────────────────────────────────────────────────────┐
│ Data kamu cukup baik. Ada 1 masalah kritis dan 2 hal yang sebaiknya dicek. │
└────────────────────────────────────────────────────────────────────────────┘

 1.240        18          3,2%           12            0,4 MB
 baris        kolom       sel kosong     duplikat      ukuran

① Unggah ✓  →  ② Kualitas (3 temuan)  →  ③ Metode  →  ④ Referensi

┌ Yang perlu diperhatikan ─────────────┐ ┌ Kemungkinan tugas ML ───────────────┐
│ ● Kritis  Kolom "harga" 34% kosong   │ │ Klasifikasi · target "status"       │
│   [Perbaiki di Dataset →]            │ │ Alasan: kolom target punya 3 nilai  │
│ ▲ Cek     12 baris duplikat          │ │ unik …                              │
│ ▲ Cek     Outlier di "jumlah"        │ │ Metode teratas: Random Forest       │
│ [Lihat semua di Analisis →]          │ │ [Lihat semua rekomendasi →]         │
└──────────────────────────────────────┘ └─────────────────────────────────────┘

┌ Jenis kolom ──────────────────────────────────────────────────────────────┐
│ ████████████ 10 angka   ██████ 6 kategori   ██ 2 tanggal                  │  (bar monokrom bertingkat)
└───────────────────────────────────────────────────────────────────────────┘
```

- Kalimat ringkasan disusun di frontend dari `quality[]` (jumlah per `severity`). Aturannya: 0 critical & 0 warning → "Data kamu bersih"; 0 critical → "cukup baik"; selain itu menyebut jumlahnya.
- Katalog ML (`CatalogPanel`) dipindah ke halaman ML. Overview hanya menampilkan yang penting.

### 8.2 Cari Dataset — `/cari-dataset`

**Pertanyaan:** "Di mana saya bisa mendapatkan data untuk topik saya?"

- Input pencarian besar di atas dengan contoh query sebagai chip ("harga rumah", "diabetes", "sentimen ulasan").
- Filter sumber berupa checkbox: Hugging Face, Kaggle, Zenodo, OpenML, ditambah keterangan singkat tiap sumber dalam tooltip.
- Hasil berupa **daftar** (bukan grid kartu): nama, sumber (badge netral), jumlah unduhan, lisensi/format jika ada, dan tombol "Buka di sumber ↗".
- Status per sumber jika ada yang gagal: "Kaggle tidak merespons. Hasil dari 3 sumber lain tetap ditampilkan."
- Query dan filter disimpan di URL (`?q=&sources=`).
- Endpoint: `GET /api/datasets/search` (fallback Netlify function tetap didukung).

### 8.3 Dataset — `/dataset`

**Pertanyaan:** "Apa isi data saya, dan bagaimana membersihkannya?"

Tiga seksi:
1. **Kamus data**: tabel per kolom berisi nama, jenis (Angka/Kategori/Tanggal/Teks), % kosong (bar mini + angka), nilai unik, dan contoh nilai. Klik baris membuka panel samping detail kolom (statistik dari `statistics[]`).
2. **Pratinjau**: 50 baris pertama, tabel virtual, header sticky. Sel kosong ditandai teks `—` abu-abu dan latar `--subtle` (tanpa warna).
3. **Bersihkan data**: dua kartu pilihan
   - "Isi nilai kosong otomatis" (`strategy=impute`)
   - "Hapus baris yang ada nilai kosongnya" (`strategy=drop_rows`)
   - Pilihan kolom opsional (`columns=`).
   - Klik → dialog pratinjau → `POST /api/datasets/clean` → CSV terunduh → `X-Dora-Report` di-decode (base64 → JSON) → kartu **Hasil pembersihan**: baris sebelum/sesudah, sel terisi, kolom terbuang, peringatan.
   - Setelah berhasil, muncul tombol **"Analisis ulang dengan data bersih"**. File hasil unduhan dibaca kembali sebagai `File` lalu dikirim ke `/api/datasets/analyze`.

**Riwayat versi (lokal):** setiap pembersihan disimpan di IndexedDB sebagai `DatasetVersion` (nama, strategi, ringkasan `CleanReport`, waktu, dan blob CSV hasil). Panel "Riwayat versi" menampilkan daftar dan memungkinkan memuat ulang versi lama. Keterangan: "Riwayat ini hanya tersimpan di browser ini."

### 8.4 Analisis — `/analisis/:tab`

**Pertanyaan:** "Seberapa sehat data saya, secara rinci?"

Tab dengan nama yang lebih mudah dipahami (key di URL tetap pendek):

| Key | Label tab | Isi |
|---|---|---|
| `diagnosis` | Ringkasan masalah | Kartu `QualityItem`: status, `title`, `problem`, `magnitude`, `impact`, `options` (dalam bentuk "Yang bisa kamu lakukan"), `affected_columns` (chip yang link ke kolom) |
| `statistik` | Statistik | Tabel `ColumnStat`; kolom lanjutan (q1, q3, skewness) disembunyikan di balik "Tampilkan kolom lanjutan" |
| `distribusi` | Sebaran nilai | Pilih kolom → histogram/bar monokrom + kalimat ("Sebagian besar nilai di antara 20–45") |
| `kosong` | Nilai kosong | Bar horizontal per kolom, diurutkan dari terbesar; ambang 5% dan 20% ditandai garis putus |
| `outlier` | Outlier | Tabel per kolom + penjelasan metode IQR dalam satu kalimat |
| `duplikat` | Duplikat | Jumlah, persentase, dan contoh baris (`duplicates_detail.rows`) |
| `korelasi` | Hubungan antar kolom | Heatmap monokrom (lihat §10) + daftar "5 pasangan paling berhubungan" dalam kalimat |
| `fingerprint` | Fingerprint | Ringkasan ciri dataset + penjelasan bahwa ini dipakai untuk mencari riset terkait |

- Banner batas jika `limits.truncated`: "Dataset punya 300 kolom; yang dianalisis 120 kolom pertama. Korelasi memakai 24 kolom angka pertama."
- Di bawah 768px, tab menjadi `<select>`.

### 8.5 ML Intelligence — `/ml`

**Pertanyaan:** "Model machine learning apa yang cocok untuk data saya?"

1. **Tugas yang terdeteksi**: kartu utama berisi `primary_task.label`, target, skor dalam kata ("Sangat yakin / Cukup yakin / Kurang yakin" + angka), dan `reasons` sebagai daftar. Tugas alternatif ditampilkan di bawahnya.
2. **Rekomendasi metode**: daftar berperingkat berisi nomor, nama metode, kategori, bar skor monokrom, dan `description`. Klik item membuka detail metode dari catalog.
3. **Uji model (baru)**: tombol "Uji metode ini pada data saya" membuka dialog opsi (pengganti `ml_run_options_dialog.py`):
   - Pilih target (default dari deteksi), metode (multi-pilih, maksimal 5), porsi data uji (20%).
   - Berjalan sebagai **job** (lihat §11.3). Progres ditampilkan per fase (`phase`) seperti di desktop.
   - Hasil berupa tabel perbandingan metrik dengan penjelasan awam, misalnya "Akurasi 0,91 = benar 91 dari 100 tebakan". Metode terbaik ditandai teks "Terbaik", bukan warna.
   - Instalasi dependensi opsional (fitur desktop) **tidak tersedia** di web. Metode yang butuh paket tambahan ditandai "Hanya di aplikasi desktop".
4. **Katalog metode**: tabel referensi semua metode (`/api/ml/catalog`), bisa difilter per tugas.

### 8.6 Pustaka Akademik — `/riset`

**Pertanyaan:** "Penelitian apa yang sudah ada tentang topik saya?"

- Input query + jumlah hasil (10/20/50). Jika ada dataset aktif, ditampilkan pilihan "Urutkan sesuai kecocokan dengan dataset saya" (mengirim `fingerprint` dan `ml_result`).
- Tab: **Pustaka** · **Lanskap & tren** · **Research gap** (tab ketiga juga bisa diakses langsung lewat `/riset/gap`).
- Daftar paper berisi judul, penulis, tahun, venue, sumber, sitasi, DOI/link, dan badge "Cocok dengan dataset" jika `ranked`.
- **Verifikasi jurnal (baru)**: setiap paper punya tombol "Cek indeks jurnal". Ada juga tombol "Cek semua" (batch, berjalan sebagai job dengan progres "12 dari 20 jurnal"). Hasil berupa badge netral, misalnya "SINTA 2" atau "Terindeks Scopus", atau "Tidak ditemukan".
- `provider_status` ditampilkan sebagai baris kecil: "Sumber: OpenAlex ✓ · Crossref ✓ · Scopus tidak tersedia".
- Hasil `cached`: label kecil "Dari cache (≤10 menit lalu)".
- Rate limit 6/menit: tombol cari dinonaktifkan dengan hitung mundur setelah menerima 429.

### 8.7 Research Gap — `/riset/gap`

- Tampil sebagai halaman sendiri di navigasi (shortcut ke tab gap).
- Setiap gap ditampilkan sebagai kartu: topik, alasan mengapa dianggap gap, jumlah paper terkait, dan saran "Pertanyaan penelitian yang bisa diangkat".
- Tren: grafik garis monokrom jumlah publikasi per tahun + kalimat ringkasan.
- Empty state: "Cari pustaka dulu untuk melihat research gap." + tombol ke `/riset`.

### 8.8 Laporan — `/laporan`

- Pratinjau laporan di layar dengan lebar kertas A4. Tombol: **Cetak / PDF** (`window.print()`) dan **Unduh HTML**.
- Isi: identitas dataset, ringkasan kualitas, statistik utama, rekomendasi ML, hasil uji model (jika ada), dan referensi terpilih (jika ada).
- Pengguna bisa mencentang bagian yang mau dimasukkan.
- `@media print`: sembunyikan shell, paksa token terang, `break-inside: avoid` untuk kartu/tabel, header/footer halaman berisi nama dataset dan nomor halaman.

### 8.9 Vision Intelligence — `/vision` (baru)

**Pertanyaan:** "Apakah kumpulan gambar saya siap dipakai untuk melatih model?"

- Unggah gambar (beberapa file atau satu ZIP) dengan batas yang ditentukan endpoint (usulan: 20 MB total, JPG/PNG).
- Hasil (dari `app/vision/`): jumlah gambar, resolusi (min/median/max), format, kecerahan/blur jika tersedia, kesiapan (`readiness`) dengan status badge, dan rekomendasi (`recommendations`) sebagai daftar langkah.
- Galeri thumbnail dibuat di browser (`URL.createObjectURL`), tidak dikirim balik dari server.

### 8.10 Editor Analisis — `/editor` (lokal)

Lihat §12 untuk arsitektur.

```
┌ Workspace ▾ "Analisis penjualan" ─ Tersimpan di browser ini ─ [Ekspor] [Impor] ┐
├──────────────┬─────────────────────────────────────────────────────────────────┤
│ File         │ [ ▶ Jalankan semua ]  [ + Sel kode ] [ + Sel catatan ]           │
│ data.csv     │ ┌───────────────────────────────────────────────────────────┐   │
│              │ │ [1] import pandas as pd                                   │ ▶ │
│ Variabel     │ │     df = pd.read_csv("data.csv")                          │   │
│ df  1240×18  │ ├───────────────────────────────────────────────────────────┤   │
│              │ │ output / tabel / gambar matplotlib                        │   │
│              │ └───────────────────────────────────────────────────────────┘   │
└──────────────┴─────────────────────────────────────────────────────────────────┘
```

- Sel kode (CodeMirror Python) dan sel catatan (Markdown).
- Shortcut `Shift+Enter` menjalankan sel, `Ctrl/Cmd+S` menyimpan (autosave juga aktif setiap 2 detik).
- Output: teks, `DataFrame` dirender sebagai tabel, dan gambar matplotlib sebagai PNG.
- Saat pertama dibuka: "Menyiapkan Python di browser kamu… (sekali saja, ±30 MB, setelahnya tersimpan)" dengan progress bar.
- Tersedia template sel awal: "Baca dataset aktif", "Statistik ringkas", "Plot distribusi".
- Ekspor ke `.ipynb` dan `.py`. Impor dari `.ipynb`.

### 8.11 Node Editor — `/node-editor` (lokal + registry dari server)

- Palet node di kiri (dari `GET /api/graph/nodes`, dikelompokkan: Data, Pembersihan, Fitur, Model, Evaluasi). Setiap node punya deskripsi awam.
- Kanvas React Flow: grid titik halus, node kotak putih/hitam dengan border 1px, port bulat kecil. Edge berupa garis abu dan menjadi hitam saat dipilih.
- Panel kanan berisi parameter node terpilih (form dari skema registry).
- Validasi koneksi lewat `POST /api/graph/validate`. Error ditampilkan pada node: border merah tipis + pesan.
- **Jalankan**: graph dikirim ke `POST /api/graph/export` → kode Python diterima → dijalankan di Pyodide lokal bersama file data lokal. **Data pengguna tidak dikirim ke server**, hanya struktur graph.
- Hasil per node ditampilkan di panel bawah (tabel/metrik).
- Graph disimpan di IndexedDB. Ekspor/impor `.dora-graph.json`. Tombol "Buka sebagai notebook" mengirim kode hasil ekspor ke Editor Analisis.

### 8.12 Tentang — `/tentang`

Berisi deskripsi DORA, versi, tim (dari master.md), lisensi MIT, glosarium lengkap (`#glosarium`), tombol "Ulangi tur", dan pengaturan (tema, hapus semua data lokal).

---

## 9. Pustaka Komponen

Semua komponen berada di `src/components/ui/`, hanya memakai token di §4.

| Komponen | Varian / catatan |
|---|---|
| `Button` | `primary` (hitam/putih terbalik), `secondary` (border), `ghost`, `danger-outline`; ukuran sm/md; state loading (spinner garis + label tetap) |
| `Input`, `Select`, `Checkbox`, `Radio`, `Switch` | Border 1px, fokus `--line-strong` |
| `Card` | Border 1px, radius md, tanpa shadow; opsional `tone="critical|warning|good"` = garis kiri 3px warna status |
| `StatusBadge` | `critical`, `warning`, `good`, `info`; selalu ikon + teks |
| `Metric` | Angka besar + label + opsional `<Term>` |
| `PageHeader`, `EmptyState`, `ErrorState`, `LoadingSteps`, `Skeleton` | Pola §7.5 |
| `Tabs` | Garis bawah 2px hitam untuk tab aktif; `<select>` di mobile |
| `Disclosure` | "Lihat angka lengkap" |
| `Term` | Popover glosarium |
| `DataTable` | TanStack Table + virtual, sticky header, sort, angka rata kanan |
| `Dialog`, `ConfirmDialog`, `Toast` | Radix |
| `Dropzone` | Drag & drop + klik + validasi |
| `ProgressBar`, `StepIndicator` | Untuk upload, job, dan alur 4 langkah |
| `ThemeToggle` | Sistem/Terang/Gelap |
| `DatasetSwitcher` | Di header |
| `ScoreBar` | Bar horizontal monokrom 0–100 + label kata |

---

## 10. Visualisasi Data (Monokrom)

- Seri tunggal: `--fg`. Seri kedua: `--muted`. Seri ketiga: pola garis putus/arsir. **Tidak ada warna.**
- Grid: `--line`, hanya horizontal. Sumbu tanpa garis tebal.
- Label nilai langsung di grafik jika ≤12 batang, agar pengguna tidak perlu membaca sumbu.
- **Heatmap korelasi:** skala opasitas `--fg` berdasarkan |r|. Tanda negatif ditunjukkan dengan arsir diagonal dan teks nilai di sel. Ada legenda "Lemah ↔ Kuat" dan "+ searah / − berlawanan".
- Setiap grafik punya kalimat ringkasan di atasnya dan tabel alternatif ("Lihat sebagai tabel") untuk aksesibilitas.
- Tooltip berupa kotak `--surface` dengan border dan angka `tabular-nums`.

---

## 11. Lapisan API

### 11.1 Endpoint lama — tidak berubah

| Method | Path | Catatan frontend |
|---|---|---|
| GET | `/api/health` | Dicek saat aplikasi dimuat. Jika gagal, banner: "Server sedang bangun (paket gratis Render bisa butuh ±30 detik)…" + retry otomatis |
| GET | `/api/ml/catalog` | Di-cache TanStack Query (`staleTime: Infinity`) |
| POST | `/api/datasets/profile?filename=` | Body **raw bytes**, `Content-Type: application/octet-stream` |
| POST | `/api/datasets/analyze?filename=` | Sama; pakai XHR agar progress upload terlihat |
| POST | `/api/datasets/clean?filename=&strategy=&columns=` | Response CSV (blob) + header `X-Dora-Report` (base64 JSON → `CleanReport`). Pastikan backend sudah mengekspos header via CORS `expose_headers` (cek tanpa mengubah logika) |
| GET | `/api/datasets/search?q=&sources=&limit=` | — |
| POST | `/api/research/search` | JSON `{query, limit, fingerprint?, ml_result?}` |

Semua tipe tetap dari `src/lib/types.ts` tanpa mengganti nama field. Tipe baru ditambahkan di `src/lib/types.extra.ts`.

### 11.2 Endpoint baru — pembungkus saja

Lokasi: `backend/routers/*.py`, didaftarkan ke `app` di `web_api.py` lewat `app.include_router(...)`. Ini satu-satunya baris yang ditambahkan di file tersebut. Aturan:
- Hanya **import dan memanggil** class/fungsi yang sudah ada di `app/` dengan cara yang sama seperti worker di `main_window.py`.
- Tidak boleh import PySide6. Jika sebuah worker mencampur logika dan Qt, panggil fungsi logika di bawahnya, bukan worker-nya.
- Memakai pola rate limit, batas ukuran, dan semaphore yang sama dengan endpoint lama.

| Method | Path | Memanggil (setara worker desktop) | Input → Output |
|---|---|---|---|
| POST | `/api/ml/evaluate` | logika `MLTrainingWorker` (`app/ml/intelligence.py`, `evaluation.py`) | raw CSV + `?filename=&target=&task=&methods=&test_size=` → `{job_id}` |
| POST | `/api/research/insights` | logika `AcademicResearchInsightsWorker` (landscape/trend/gap dari paper yang dikirim) | JSON `{papers, ml_result?}` → `{landscape, trend, gaps}` |
| POST | `/api/research/journals/sinta` | `sinta_verifier` (`SintaLookupWorker` / `SintaBatchLookupWorker`) | JSON `{journals: [{name, issn?}]}` → 1 item: hasil langsung; >1: `{job_id}` |
| POST | `/api/research/journals/index` | `journal_index_verifier`, `accreditation_verifier` | sama → `{job_id}` |
| POST | `/api/vision/analyze` | `app/vision/analyzer.py`, `readiness.py`, `recommendations.py` | raw ZIP/gambar + `?filename=` → hasil analisis |
| GET | `/api/graph/nodes` | `app/ml/graph/node_registry.py` | → daftar node + skema parameter |
| POST | `/api/graph/validate` | `app/ml/graph/dependencies.py` | graph JSON → `{valid, errors[]}` |
| POST | `/api/graph/export` | `app/ml/graph/exporter.py` | graph JSON + `?format=py|ipynb` → kode |
| GET | `/api/jobs/{job_id}` | — (penampung status job) | → `{status, phase, progress: {done, total, message}, result?, error?}` |
| DELETE | `/api/jobs/{job_id}` | — | membatalkan job |

Catatan dependensi: Vision butuh `opencv-python-headless` dan `Pillow`, sedangkan evaluasi ML butuh `scikit-learn` dan `scipy` di `requirements-web.txt`. Ini adalah **penambahan dependensi**, bukan perubahan logika. Perlu dicek apakah masih muat di paket gratis Render (RAM 512 MB).

### 11.3 Pola job (pengganti Qt Signals)

Signal desktop dipetakan ke field status job:

| Qt Signal | Field job |
|---|---|
| `phase(str)` | `phase` |
| `progress(int, int, int, str, object)` | `progress: {done, total, message}` |
| `finished(object)` | `status: "done"`, `result` |
| `failed(str)` | `status: "failed"`, `error` |

Frontend: `useJob(jobId)` dengan TanStack Query, polling setiap 1 detik (berhenti saat `done`/`failed`). Komponen `<JobProgress>` menampilkan fase, bar, pesan, dan tombol **Batalkan**. Penyimpanan job di backend: dictionary in-memory + TTL 15 menit. Ini cukup untuk satu instance.

### 11.4 Klien API

`src/lib/api/` berisi:
- `client.ts`: `apiFetch` dengan base URL `VITE_API_URL`, timeout, pemetaan status HTTP → pesan + saran (§7.4), dan pembacaan header `Retry-After` untuk hitung mundur.
- `upload.ts`: XHR untuk upload raw bytes dengan progress.
- Satu file per domain: `datasets.ts`, `ml.ts`, `research.ts`, `vision.ts`, `graph.ts`, `jobs.ts`.

---

## 12. Workspace Lokal (Editor Analisis & Node Editor)

### 12.1 Prinsip

- **Tanpa login, tanpa cloud.** Semua workspace, file data, dan hasil disimpan di IndexedDB browser pengguna.
- **Eksekusi di perangkat pengguna** dengan Pyodide di Web Worker, sehingga UI tidak membeku dan server tidak menjalankan kode pengguna.
- Server hanya dipakai untuk hal yang tidak menyentuh data, yaitu registry node dan ekspor graph → kode.
- Ditampilkan jelas di UI: "Tersimpan di browser ini. Menghapus data browser akan menghapus workspace. Ekspor secara berkala untuk cadangan."

### 12.2 Skema IndexedDB (Dexie, database `dora-local`)

| Store | Field utama |
|---|---|
| `workspaces` | `id, name, kind ("notebook"\|"graph"), createdAt, updatedAt` |
| `cells` | `id, workspaceId, order, type ("code"\|"markdown"), source, outputs[]` |
| `graphs` | `workspaceId, nodes[], edges[], viewport` |
| `files` | `id, workspaceId, name, size, blob` (data CSV pengguna) |
| `datasetVersions` | `id, sourceName, strategy, report (CleanReport), blob, createdAt` |
| `settings` | `key, value` |

Gunakan `navigator.storage.persist()` agar browser tidak menghapus data otomatis. Kuota ditampilkan di Tentang → Pengaturan.

### 12.3 Runtime Pyodide

- `src/workers/python.worker.ts` memuat Pyodide (versi dipin) dan paket `pandas`, `numpy`, `scipy`, `scikit-learn`, `matplotlib` saat pertama kali dibutuhkan. Hasilnya di-cache browser.
- File di `files` di-mount ke filesystem Pyodide (`/workspace/`).
- Protokol pesan: `run {cellId, code}` → `stdout`, `stderr`, `display {mime, data}`, `done`, `error`.
- Matplotlib memakai backend `AGG` dan dikembalikan sebagai PNG base64.
- Tombol **Hentikan** melakukan `worker.terminate()` lalu memuat ulang runtime, dengan keterangan "variabel direset".
- **Batasan jujur di UI:** modul `app/` (DatasetProfiler, dll.) tidak tersedia di Python browser. Fungsi yang setara dari backend diakses lewat tombol "Analisis dengan DORA", yang mengirim file ke endpoint `/api/datasets/analyze` setelah pengguna setuju.

---

## 13. State Management

Mengganti state di root `App.tsx` dengan alur data yang sama:

| State lama (`App.tsx`) | Baru |
|---|---|
| `page` | URL (React Router) |
| `analysis`, `sourceFile` | `useDatasetStore` (Zustand): `analysis`, `sourceFile`, `setDataset`, `clear` |
| `catalog` | `useQuery(["ml-catalog"])` |
| `busy`, `error` | `useMutation` analyze (`isPending`, `error`) |
| `cleaning`, `cleanReport` | `useMutation` clean + `useDatasetStore.cleanReport` |
| `research`, `researchBusy`, `researchError` | `useResearchStore` + `useMutation` research |
| (baru) tema, sidebar, tur | `useUiStore` (persist ke localStorage) |
| (baru) workspace lokal | Dexie + `useLiveQuery` |

Dataset aktif **tidak** dipersist ke localStorage (bisa besar). Saat reload, empty state Overview menawarkan "Muat ulang dari riwayat versi" jika versi lokal tersedia.

**Preview mode (`?preview`)** tetap ada: `src/dev/preview.ts` mengisi store dengan data contoh tanpa memanggil API.

---

## 14. Struktur Folder `web/src`

```
src/
├── main.tsx
├── router.tsx
├── styles/index.css            # Tailwind + token (§4.5) + print
├── app/
│   ├── AppShell.tsx            # sidebar + header + outlet
│   ├── Sidebar.tsx
│   ├── Header.tsx              # DatasetSwitcher, ThemeToggle
│   └── Tour.tsx
├── pages/
│   ├── overview/  dataset-search/  dataset/  analysis/  ml/
│   ├── research/  research-gap/  report/  vision/
│   ├── editor/  node-editor/  about/
├── components/
│   ├── ui/                     # §9
│   ├── charts/                 # Bar, Histogram, Line, Heatmap (monokrom)
│   └── domain/                 # QualityCard, MethodRow, PaperItem, JobProgress, ...
├── content/
│   ├── glossary.ts
│   └── copy.ts                 # pesan error & microcopy terpusat
├── lib/
│   ├── types.ts                # TIDAK DIUBAH
│   ├── types.extra.ts          # tipe endpoint baru
│   ├── format.ts
│   ├── api/                    # §11.4
│   ├── store/                  # zustand stores
│   ├── local/db.ts             # Dexie
│   └── summary.ts              # kalimat ringkasan dari quality[], skor → kata
├── workers/python.worker.ts
└── dev/preview.ts              # TETAP
```

---

## 15. Aksesibilitas

- Kontras minimal WCAG AA (4,5:1 untuk teks). Token §4.1 sudah memenuhi ini; `--muted` hanya untuk teks ≥13px.
- Semua fungsi bisa diakses lewat keyboard, termasuk node editor (Tab ke node, panah untuk menggeser, Enter untuk membuka parameter).
- `aria-live="polite"` untuk progres job dan hasil analisis.
- Status tidak hanya dibedakan lewat warna (ikon + teks).
- Grafik punya tabel alternatif.
- Link "Lewati ke konten".
- `lang="id"` di `<html>`.

---

## 16. Performa

- Code splitting per route. Editor, Node Editor, dan Vision dimuat malas (`React.lazy`), sehingga Pyodide, CodeMirror, dan React Flow tidak membebani Overview.
- Target Overview: JS awal <200 KB gzip, LCP <2,5 detik di 4G.
- Tabel >200 baris memakai virtualisasi.
- Font di-preload (2 file variable font, `font-display: swap`).

---

## 17. Rencana Migrasi

| Fase | Isi | Selesai jika |
|---|---|---|
| 1. Fondasi | Tailwind v4, token, dark mode, AppShell, router, komponen UI §9, klien API | Semua route terbuka dengan empty state; tema berfungsi tanpa kedip |
| 2. Paritas web lama | Overview, Cari Dataset, Dataset (+ clean), Analisis, ML (tanpa evaluasi), Pustaka, Gap, Laporan | Semua fitur web lama berjalan dengan endpoint lama; `?preview` berfungsi; cetak laporan rapi |
| 3. UX awam | Glosarium `<Term>`, ringkasan kalimat, alur 4 langkah, tur, data contoh, microcopy | Uji 3–5 orang awam: bisa unggah → memahami masalah → mengunduh data bersih tanpa bantuan |
| 4. Endpoint baru | Router pembungkus + pola job; evaluasi ML, verifikasi jurnal, insights, Vision | Hasil sama dengan aplikasi desktop untuk dataset uji yang sama |
| 5. Workspace lokal | Dexie, Pyodide worker, Editor Analisis, Node Editor (registry/validate/export), riwayat versi | Bisa bekerja offline setelah runtime termuat; ekspor/impor bolak-balik tanpa kehilangan data |
| 6. Poles | Aksesibilitas, performa, responsif, uji print | Lighthouse a11y ≥95; tidak ada scroll horizontal di 360px |

---

## 18. Checklist Review Desain

- [ ] Tidak ada gradasi, glow, blur, atau shadow tebal di mana pun.
- [ ] Hanya token §4.1 yang dipakai; tidak ada kelas warna bawaan Tailwind.
- [ ] Warna status hanya muncul di badge/ikon/garis kiri kartu, selalu dengan teks.
- [ ] Setiap halaman punya state kosong, memuat, error, dan berhasil.
- [ ] Setiap istilah teknis pertama di halaman dibungkus `<Term>`.
- [ ] Setiap hasil diawali kalimat ringkasan.
- [ ] Setiap halaman berakhir dengan langkah berikutnya.
- [ ] Mode gelap dicek untuk setiap halaman, termasuk grafik, editor kode, dan kanvas node.
- [ ] `types.ts` dan 7 endpoint lama tidak berubah; `app/` tidak disentuh.
- [ ] `?preview` dan `@media print` masih berfungsi.

---

## 19. Di Luar Cakupan (Untuk Nanti)

- **Tanya DORA** (chat AI + RAG) dan **DORA Studio** (DKB, TDID, SFT, model, riwayat training, TDEB). Menunggu keputusan tempat model AI dijalankan (Ollama di server atau Gemini API).
- Sinkronisasi workspace antar perangkat (butuh akun).
- Dukungan format selain CSV di endpoint analisis lama (XLSX/JSON/Parquet). Bisa ditambah lewat endpoint pembungkus baru tanpa mengubah yang lama.
- Kolaborasi multi-pengguna.
