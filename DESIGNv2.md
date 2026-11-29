# DESIGN.md — Panduan Desain Front-End

> **Referensi gaya**
> - Light mode: *AI Content Marketing Dashboard UI* (Dribbble)
> - Dark mode: *AI Content Writing Dashboard Dark UI* (Dribbble)
>
> Isi/konten website berbeda, tapi **tampilan, tema, dan nuansa** mengikuti referensi tersebut:
> dashboard SaaS modern, bersih, kartu membulat besar, aksen ungu, dan sentuhan "AI" yang halus.
>
> **Aturan warna: TANPA GRADASI.** Semua permukaan, tombol, ikon, dan grafik memakai **warna solid (flat)**.

Dokumen ini ditulis agar bisa langsung dipakai developer **atau** AI coding assistant (Claude Code, Cursor, v0, dll.) sebagai acuan tunggal. Semua nilai ada di bagian **Design Tokens** — ubah di sana, bukan di komponen.

---

## 1. Prinsip Desain

1. **Clean & airy** — banyak ruang kosong, konten tersusun di dalam kartu.
2. **Card-based (bento grid)** — semua informasi dikelompokkan dalam kartu dengan radius besar.
3. **Flat, tanpa gradasi** — tidak ada `linear-gradient` / `radial-gradient` di mana pun (termasuk tombol, kartu, grafik, ikon, dan ilustrasi). Kedalaman dibuat lewat **perbedaan warna permukaan, border, dan shadow tipis**.
4. **Satu warna aksen utama** — ungu/violet solid. Warna lain hanya untuk status & seri grafik.
5. **AI terasa istimewa lewat warna solid** — kartu AI memakai latar ungu solid atau ungu sangat gelap/muda, ikon sparkle ✦ satu warna.
6. **Dua tema setara** — light dan dark mode sama-sama "kelas satu", bukan sekadar dibalik warnanya.
7. **Hierarki jelas** — angka besar & tebal, label kecil & redup.
8. **Konsisten** — spacing kelipatan 4px, radius dan shadow hanya dari token.

---

## 2. Design Tokens — Warna

Semua komponen hanya boleh memakai **token semantik** di bawah ini. Nilai hex berbeda per tema; nama token sama.

### 2.1 Tabel Token (Light vs Dark)

| Token | Light | Dark | Penggunaan |
|---|---|---|---|
| `--bg-app` | `#F4F5FA` | `#0B0B10` | Latar seluruh halaman |
| `--bg-surface` | `#FFFFFF` | `#14141B` | Kartu, sidebar, topbar |
| `--bg-elevated` | `#FFFFFF` | `#1B1B24` | Dropdown, modal, tooltip, kartu di atas kartu |
| `--bg-subtle` | `#F8F8FC` | `#1A1A22` | Input, area di dalam kartu, header tabel |
| `--bg-hover` | `#F1F1F7` | `#20202A` | Hover item menu / baris tabel |
| `--border` | `#ECECF3` | `#24242F` | Garis kartu, divider |
| `--border-strong` | `#DCDCE8` | `#30303D` | Border input normal |
| `--text-primary` | `#16161D` | `#F3F3F7` | Judul, angka utama |
| `--text-secondary` | `#6B6B80` | `#A1A1B3` | Label, deskripsi |
| `--text-muted` | `#A3A3B5` | `#6C6C80` | Placeholder, keterangan kecil |
| `--text-on-primary` | `#FFFFFF` | `#FFFFFF` | Teks di atas warna primary |
| `--primary` | `#6D4AFF` | `#7C5CFF` | Aksen utama: tombol, menu aktif, link, garis grafik utama |
| `--primary-hover` | `#5A35F0` | `#8F74FF` | Hover tombol primary |
| `--primary-soft` | `#EFEBFF` | `#211B3D` | Latar menu aktif, badge, chip, kartu AI |
| `--primary-softer` | `#F7F5FF` | `#18152B` | Latar highlight sangat lembut |
| `--primary-border` | `#DDD4FF` | `#3A2F70` | Border kartu AI / item terpilih |
| `--chart-1` | `#6D4AFF` | `#7C5CFF` | Seri grafik 1 (ungu) |
| `--chart-2` | `#3B82F6` | `#4C8DFF` | Seri grafik 2 (biru) |
| `--chart-3` | `#EC4899` | `#F062A8` | Seri grafik 3 (pink) |
| `--chart-4` | `#14B8A6` | `#2DD4BF` | Seri grafik 4 (teal) |
| `--chart-5` | `#F59E0B` | `#FBBF24` | Seri grafik 5 (kuning) |
| `--chart-grid` | `#EEEEF4` | `#22222C` | Garis grid grafik |
| `--success` | `#16A34A` | `#22C55E` | Naik, sukses, published |
| `--success-soft` | `#E8F8EE` | `#0F2A1B` | Latar badge sukses |
| `--warning` | `#D97706` | `#FBBF24` | Draft, menunggu |
| `--warning-soft` | `#FEF5E4` | `#2E2310` | Latar badge warning |
| `--danger` | `#EF4444` | `#F87171` | Turun, error, gagal |
| `--danger-soft` | `#FDECEC` | `#2E1416` | Latar badge danger |
| `--info` | `#3B82F6` | `#60A5FA` | Info, scheduled |
| `--info-soft` | `#EAF2FF` | `#13213A` | Latar badge info |
| `--focus-ring` | `#6D4AFF40` | `#7C5CFF59` | Ring fokus (ungu transparan, solid — bukan gradasi) |
| `--overlay` | `rgba(22,22,29,.40)` | `rgba(0,0,0,.60)` | Latar belakang modal |

### 2.2 Karakter Dark Mode

Dark mode mengikuti nuansa referensi *AI Content Writing Dashboard Dark UI*:

- **Latar hampir hitam kebiruan** (`#0B0B10`), bukan abu-abu datar dan bukan hitam pekat `#000`.
- **Tiga lapis permukaan** untuk kedalaman, tanpa gradasi:
  `bg-app #0B0B10` → `bg-surface #14141B` → `bg-elevated #1B1B24`.
  Semakin "tinggi" elemen, semakin terang permukaannya.
- **Border tipis lebih penting dari shadow** — di dark mode, kartu dipisahkan oleh border `#24242F`; shadow nyaris tak terlihat sehingga dibuat sangat halus.
- **Ungu sedikit lebih terang** (`#7C5CFF`) supaya tetap kontras di latar gelap.
- **Teks utama bukan putih murni** (`#F3F3F7`) agar tidak menyilaukan.
- Warna status memakai versi lebih terang + latar soft yang sangat gelap.
- Area editor/penulisan (khas aplikasi AI writing) memakai `--bg-surface` dengan teks `--text-primary` dan baris yang lega (line-height 1.7).

### 2.3 Aturan Larangan Gradasi

- ❌ `linear-gradient`, `radial-gradient`, `conic-gradient` — tidak dipakai.
- ❌ Teks bergradasi (`background-clip: text`).
- ❌ Area fill grafik bergradasi → pakai **warna solid dengan opacity rendah** (mis. `--chart-1` 12%).
- ✅ Kedalaman lewat: perbedaan warna permukaan, border, shadow tipis netral.
- ✅ Penekanan fitur AI lewat: latar `--primary` solid atau `--primary-soft` + border `--primary-border`.

---

## 3. Tipografi

- **Font utama:** `Plus Jakarta Sans` (alternatif: `Inter`, `Manrope`) dari Google Fonts.
- **Angka:** `font-variant-numeric: tabular-nums;` agar angka rata.
- **Dark mode:** gunakan weight sama, tapi hindari weight 300 (terlalu tipis di latar gelap).

| Token | Size / Line height | Weight | Penggunaan |
|---|---|---|---|
| `display` | 32 / 40 | 700 | Angka KPI besar |
| `h1` | 24 / 32 | 700 | Judul halaman ("Good morning, Rina 👋") |
| `h2` | 18 / 26 | 600 | Judul kartu |
| `h3` | 16 / 24 | 600 | Sub-judul |
| `body` | 14 / 22 | 400–500 | Teks umum |
| `editor` | 16 / 28 | 400 | Teks di area editor/konten panjang |
| `small` | 13 / 20 | 500 | Label, isi tabel |
| `caption` | 12 / 16 | 500 | Badge, keterangan, axis grafik |

Letter-spacing judul: `-0.01em` sampai `-0.02em`.

---

## 4. Spacing, Radius, Shadow

### 4.1 Spacing (basis 4px)
`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48`

- Padding kartu: **24px** (desktop), **16px** (mobile)
- Gap antar kartu: **20–24px**
- Padding konten halaman: **32px** (desktop), **16px** (mobile)

### 4.2 Radius

| Token | Nilai | Penggunaan |
|---|---|---|
| `--radius-sm` | 8px | Badge, chip, checkbox |
| `--radius-md` | 12px | Input, tombol, item menu |
| `--radius-lg` | 20px | Kartu |
| `--radius-xl` | 28px | Kartu besar / AI assistant |
| `--radius-full` | 999px | Avatar, pill, toggle |

### 4.3 Shadow (netral, tanpa warna)

| Token | Light | Dark |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(22,22,29,.04)` | `0 1px 2px rgba(0,0,0,.40)` |
| `--shadow-md` | `0 4px 16px rgba(22,22,29,.06)` | `0 4px 16px rgba(0,0,0,.45)` |
| `--shadow-lg` | `0 12px 32px rgba(22,22,29,.08)` | `0 12px 32px rgba(0,0,0,.55)` |

Kartu default: `border: 1px solid var(--border)` + `--shadow-sm`. Shadow besar hanya untuk dropdown, modal, tooltip. **Tidak ada shadow berwarna ungu.**

---

## 5. Layout

### 5.1 Struktur Halaman (desktop ≥ 1280px)

```
┌──────────┬──────────────────────────────────────────────────┐
│          │  Topbar: search · tombol Ask AI · tema · notif · avatar │
│ Sidebar  ├──────────────────────────────────────────────────┤
│ 260px    │  Header halaman (salam + filter tanggal + CTA)    │
│ fixed    │                                                   │
│          │  ┌──────┐┌──────┐┌──────┐┌──────┐  ← 4 KPI cards  │
│          │  └──────┘└──────┘└──────┘└──────┘                 │
│          │  ┌───────────────────────┐┌──────────────┐        │
│          │  │ Grafik utama (8 col)  ││ AI Assistant │        │
│          │  │                       ││ (4 col)      │        │
│          │  └───────────────────────┘└──────────────┘        │
│          │  ┌──────────────┐┌─────────────────────────┐      │
│          │  │ Donut/Channel││ Tabel konten terbaru    │      │
│          │  └──────────────┘└─────────────────────────┘      │
└──────────┴──────────────────────────────────────────────────┘
```

- Grid konten: **12 kolom**, gap 24px, max-width konten **1440px**.
- Sidebar: lebar **260px**, bisa di-collapse jadi **80px** (ikon saja).
- Topbar: tinggi **72px**, sticky, latar `--bg-surface` (solid; tidak memakai blur transparan agar tetap flat).

### 5.2 Layout Editor (halaman AI writing)

```
┌──────────┬───────────────────────────────┬──────────────────┐
│ Sidebar  │  Toolbar dokumen              │  Panel AI        │
│          ├───────────────────────────────┤  (360px)         │
│          │                               │  - prompt input  │
│          │  Area editor (max 760px,      │  - tone / length │
│          │  di tengah, font `editor`)    │  - hasil/saran   │
│          │                               │  - riwayat       │
└──────────┴───────────────────────────────┴──────────────────┘
```

### 5.3 Breakpoint

| Nama | Lebar | Perilaku |
|---|---|---|
| `xl` | ≥ 1280px | Layout penuh |
| `lg` | 1024–1279px | Sidebar collapse (80px), panel AI bisa di-toggle |
| `md` | 768–1023px | Sidebar jadi drawer, KPI 2 kolom, panel AI jadi bottom sheet |
| `sm` | < 768px | 1 kolom, padding 16px, tabel jadi list kartu |

---

## 6. Komponen

### 6.1 Sidebar
- Latar `--bg-surface`, border kanan `--border`.
- Atas: **logo** + nama produk (h3, 600).
- Menu dikelompokkan dengan label section (`caption`, uppercase, `--text-muted`, letter-spacing 0.06em), mis. *MAIN*, *AI TOOLS*, *SETTINGS*.
- Item menu: tinggi 44px, padding 12px, radius `--radius-md`, ikon 20px + label.
  - Normal: teks `--text-secondary`.
  - Hover: latar `--bg-hover`.
  - **Aktif:** latar `--primary-soft`, teks & ikon `--primary`, weight 600. (Dark mode: opsional garis indikator 3px `--primary` di sisi kiri.)
- Item fitur AI diberi ikon ✦ warna `--primary` atau badge "AI" (`--primary-soft` + teks `--primary`).
- Bawah: **kartu upgrade/promo** dengan latar `--primary` **solid**, teks putih, tombol putih kecil (teks `--primary`); lalu profil user (avatar 36px + nama + email).

### 6.2 Topbar
- Kiri: search bar lebar ±360px, radius `--radius-md`, latar `--bg-subtle`, border `--border`, ikon search, shortcut `⌘K`.
- Kanan: tombol **"✦ Ask AI"** (primary solid), **toggle tema** (ikon matahari/bulan), ikon notifikasi dengan dot `--danger`, avatar.

### 6.3 Page Header
- Judul h1 + subjudul `--text-secondary`.
- Kanan: date range picker (tombol secondary) + tombol primary ("+ New Content").

### 6.4 Tombol

| Varian | Gaya |
|---|---|
| Primary | bg `--primary`, teks `--text-on-primary`, hover `--primary-hover` |
| AI | sama dengan Primary + ikon ✦ di kiri (tanpa gradasi, tanpa glow) |
| Secondary | bg `--bg-surface`, border `--border-strong`, teks `--text-primary`, hover `--bg-hover` |
| Soft | bg `--primary-soft`, teks `--primary` |
| Ghost | transparan, hover `--bg-hover` |
| Icon | 40×40, radius `--radius-md` |

Tinggi: 40px (default), 32px (small), 48px (large). Padding horizontal 16px, weight 600, radius `--radius-md`.

### 6.5 KPI / Stat Card
```
┌──────────────────────────────┐
│ [ikon dlm kotak]       ···   │
│ Words Generated              │  ← small, --text-secondary
│ 128.4K                       │  ← display, 700
│ ▲ 12.5%  vs last month       │  ← badge success + caption muted
│ ▁▂▃▅▆▇ sparkline             │  ← opsional, garis solid
└──────────────────────────────┘
```
- Ikon 40×40 dalam kotak radius 12 dengan latar soft solid (`--primary-soft`, `--info-soft`, `--success-soft`, `--warning-soft`) dan ikon berwarna padanannya.
- Badge tren: pill kecil, hijau naik / merah turun.

### 6.6 Kartu Grafik
- Header: judul h2 + tab segmented (`Daily · Weekly · Monthly`) di kanan.
- **Line/area chart:** garis `--chart-1` tebal 2.5px; area fill **solid** `--chart-1` dengan opacity 10–15% (bukan gradasi); seri kedua `--chart-2`.
- Grid horizontal tipis `--chart-grid` (dashed), tanpa grid vertikal.
- **Bar chart:** batang radius atas 6px, warna solid. Batang yang di-hover/aktif `--primary`, sisanya `--primary-soft`.
- **Donut:** ketebalan ±18px, segmen warna `--chart-1..5`, jarak antar segmen 2px, angka total di tengah.
- Tooltip: `--bg-elevated`, border `--border`, `--shadow-lg`, radius 12.
- Axis & label: `caption`, `--text-muted`.
- Library saran: **Recharts**, **Chart.js**, atau **ApexCharts** (matikan opsi gradient bawaan).

### 6.7 Kartu AI Assistant (ciri khas)
Dua opsi, pilih satu dan konsisten:

- **Opsi A — Solid kuat:** latar `--primary` solid, teks putih, chip prompt berlatar putih 15% opacity, input putih.
- **Opsi B — Soft (disarankan untuk dark mode):** latar `--primary-soft`, border `--primary-border`, judul `--text-primary`, ikon ✦ `--primary`.

Isi kartu: ikon AI, judul ("AI Writing Assistant"), deskripsi singkat, 3–4 **prompt chip** siap klik (mis. "Write blog intro", "Improve tone", "Summarize"), dan input prompt dengan tombol kirim bulat `--primary`. Radius `--radius-xl`.

### 6.8 Panel AI / Chat
- Pesan user: gelembung `--primary` solid, teks putih, rata kanan.
- Pesan AI: gelembung `--bg-subtle`, border `--border`, rata kiri, avatar ✦ kecil.
- Kontrol: dropdown *Tone*, *Length*, *Language* (input style).
- Loading: tiga titik berdenyut atau skeleton `--bg-hover` (shimmer satu warna, tanpa gradasi — animasikan opacity).
- Aksi hasil: Copy · Insert · Regenerate (tombol ghost kecil).

### 6.9 Kartu Insight / Rekomendasi AI
- List item dengan ikon ✦, judul tebal, deskripsi satu baris, tombol "Apply" (soft).
- Latar `--primary-softer`, border `--primary-border`.

### 6.10 Tabel
- Header: `caption`, `--text-muted`, latar `--bg-subtle`.
- Baris 56–64px, divider `--border`, hover `--bg-hover`.
- Kolom pertama: thumbnail/ikon 40×40 radius 8 + judul + sub-teks.
- Status pakai **badge pill**: Published (success), Draft (warning), Scheduled (info), Failed (danger).
- Kolom aksi: ikon `···`.
- Mobile: tiap baris jadi kartu.

### 6.11 Badge & Chip
- Tinggi 24px, padding 0 10px, radius `--radius-full`, `caption` 600.
- Teks warna status, latar versi `-soft`-nya.

### 6.12 Input & Form
- Tinggi 44px, radius `--radius-md`, border `--border-strong`, latar `--bg-surface` (light) / `--bg-subtle` (dark).
- Focus: border `--primary` + ring `0 0 0 4px var(--focus-ring)`.
- Label `small` 600 di atas, helper text `caption` muted di bawah.

### 6.13 Toggle Tema
- Switch pill 44×24 atau tombol ikon. Simpan pilihan di `localStorage`, default mengikuti `prefers-color-scheme`.
- Transisi warna latar & teks 200ms.

### 6.14 Lainnya
- **Avatar:** bulat 32/36/40px; saat ditumpuk diberi border 2px warna `--bg-surface`.
- **Progress:** track `--bg-subtle`, tinggi 8px, radius penuh, isi `--primary` solid.
- **Modal/Dropdown:** `--bg-elevated`, border `--border`, radius `--radius-lg`, `--shadow-lg`, overlay `--overlay`.
- **Empty state:** ikon besar dalam lingkaran `--primary-soft`, judul h3, deskripsi, tombol primary.

---

## 7. Ikon & Ilustrasi

- Set ikon: **Lucide**, **Phosphor**, atau **Iconsax** (outline, stroke 1.75–2px).
- Ukuran: 16 (inline), 20 (menu & tombol), 24 (header kartu).
- Ikon AI: sparkle ✦ satu warna `--primary`.
- Ilustrasi: flat, maksimal 2–3 warna dari palet token, tanpa gradasi/3D.

---

## 8. Motion & Interaksi

| Elemen | Animasi |
|---|---|
| Hover kartu | `translateY(-2px)` + shadow ke `--shadow-md` (dark: border ke `--border-strong`), 200ms |
| Tombol | warna transisi 150ms `ease-out` |
| Grafik | animasi muncul 600–800ms saat load |
| Angka KPI | count-up 800ms |
| Ganti tema | `background-color`, `color`, `border-color` transisi 200ms |
| Loading AI | titik berdenyut / skeleton opacity 0.5↔1 |
| Teks AI | typing effect |
| Sidebar collapse | lebar transisi 250ms |

Hormati `prefers-reduced-motion`.

---

## 9. Aksesibilitas

- Kontras teks minimal **4.5:1** di **kedua tema** (cek ulang `--text-secondary` dan `--text-muted` di dark mode).
- `--text-muted` hanya untuk teks non-penting.
- Focus ring terlihat di semua elemen interaktif.
- Status tidak hanya dengan warna — sertakan ikon/teks (▲/▼, label badge).
- Target sentuh minimal 40×40px.

---

## 10. Implementasi

### 10.1 CSS Variables (salin ke `globals.css`)

```css
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

:root {
  color-scheme: light;
  --bg-app:#F4F5FA; --bg-surface:#FFFFFF; --bg-elevated:#FFFFFF;
  --bg-subtle:#F8F8FC; --bg-hover:#F1F1F7;
  --border:#ECECF3; --border-strong:#DCDCE8;
  --text-primary:#16161D; --text-secondary:#6B6B80; --text-muted:#A3A3B5; --text-on-primary:#FFFFFF;
  --primary:#6D4AFF; --primary-hover:#5A35F0;
  --primary-soft:#EFEBFF; --primary-softer:#F7F5FF; --primary-border:#DDD4FF;
  --chart-1:#6D4AFF; --chart-2:#3B82F6; --chart-3:#EC4899; --chart-4:#14B8A6; --chart-5:#F59E0B;
  --chart-grid:#EEEEF4;
  --success:#16A34A; --success-soft:#E8F8EE;
  --warning:#D97706; --warning-soft:#FEF5E4;
  --danger:#EF4444;  --danger-soft:#FDECEC;
  --info:#3B82F6;    --info-soft:#EAF2FF;
  --focus-ring:#6D4AFF40;
  --overlay:rgba(22,22,29,.40);
  --shadow-sm:0 1px 2px rgba(22,22,29,.04);
  --shadow-md:0 4px 16px rgba(22,22,29,.06);
  --shadow-lg:0 12px 32px rgba(22,22,29,.08);
  --radius-sm:8px; --radius-md:12px; --radius-lg:20px; --radius-xl:28px; --radius-full:999px;
  --font-sans:'Plus Jakarta Sans', Inter, system-ui, sans-serif;
}

/* Dark mode: manual via data-theme, atau otomatis via preferensi sistem */
[data-theme="dark"] {
  color-scheme: dark;
  --bg-app:#0B0B10; --bg-surface:#14141B; --bg-elevated:#1B1B24;
  --bg-subtle:#1A1A22; --bg-hover:#20202A;
  --border:#24242F; --border-strong:#30303D;
  --text-primary:#F3F3F7; --text-secondary:#A1A1B3; --text-muted:#6C6C80; --text-on-primary:#FFFFFF;
  --primary:#7C5CFF; --primary-hover:#8F74FF;
  --primary-soft:#211B3D; --primary-softer:#18152B; --primary-border:#3A2F70;
  --chart-1:#7C5CFF; --chart-2:#4C8DFF; --chart-3:#F062A8; --chart-4:#2DD4BF; --chart-5:#FBBF24;
  --chart-grid:#22222C;
  --success:#22C55E; --success-soft:#0F2A1B;
  --warning:#FBBF24; --warning-soft:#2E2310;
  --danger:#F87171;  --danger-soft:#2E1416;
  --info:#60A5FA;    --info-soft:#13213A;
  --focus-ring:#7C5CFF59;
  --overlay:rgba(0,0,0,.60);
  --shadow-sm:0 1px 2px rgba(0,0,0,.40);
  --shadow-md:0 4px 16px rgba(0,0,0,.45);
  --shadow-lg:0 12px 32px rgba(0,0,0,.55);
}

body {
  background:var(--bg-app); color:var(--text-primary);
  font-family:var(--font-sans); font-size:14px;
  transition:background-color .2s ease, color .2s ease;
}

.card {
  background:var(--bg-surface); border:1px solid var(--border);
  border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); padding:24px;
  transition:transform .2s ease, box-shadow .2s ease, border-color .2s ease;
}
.card:hover { transform:translateY(-2px); box-shadow:var(--shadow-md); border-color:var(--border-strong); }

.btn-primary {
  background:var(--primary); color:var(--text-on-primary); border:0;
  height:40px; padding:0 16px; border-radius:var(--radius-md); font-weight:600;
  transition:background-color .15s ease-out;
}
.btn-primary:hover { background:var(--primary-hover); }

.card-ai {
  background:var(--primary-soft); border:1px solid var(--primary-border);
  border-radius:var(--radius-xl); padding:24px;
}
```

Script kecil untuk toggle tema:

```js
const saved = localStorage.getItem('theme');
const prefersDark = matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = saved ?? (prefersDark ? 'dark' : 'light');

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
}
```

### 10.2 Tailwind (opsional)

Pakai `darkMode: ['selector', '[data-theme="dark"]']` dan petakan warna ke CSS variables, supaya satu class otomatis mengikuti tema:

```js
module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'] },
      colors: {
        app: 'var(--bg-app)', surface: 'var(--bg-surface)', elevated: 'var(--bg-elevated)',
        subtle: 'var(--bg-subtle)', hover: 'var(--bg-hover)',
        line: 'var(--border)', 'line-strong': 'var(--border-strong)',
        ink: { DEFAULT: 'var(--text-primary)', 2: 'var(--text-secondary)', 3: 'var(--text-muted)' },
        primary: {
          DEFAULT: 'var(--primary)', hover: 'var(--primary-hover)',
          soft: 'var(--primary-soft)', softer: 'var(--primary-softer)', border: 'var(--primary-border)',
        },
        success: { DEFAULT: 'var(--success)', soft: 'var(--success-soft)' },
        warning: { DEFAULT: 'var(--warning)', soft: 'var(--warning-soft)' },
        danger:  { DEFAULT: 'var(--danger)',  soft: 'var(--danger-soft)' },
        info:    { DEFAULT: 'var(--info)',    soft: 'var(--info-soft)' },
      },
      borderRadius: { card: '20px', hero: '28px' },
      boxShadow: { card: 'var(--shadow-sm)', lift: 'var(--shadow-md)', pop: 'var(--shadow-lg)' },
    },
  },
};
```

> Jangan tambahkan `backgroundImage` gradient apa pun ke config.

### 10.3 Stack yang cocok
- **Next.js / React + Tailwind CSS**
- Komponen dasar: **shadcn/ui** (sesuaikan ke token di atas)
- Tema: **next-themes** (atribut `data-theme`)
- Grafik: **Recharts**
- Ikon: **lucide-react**
- Animasi: **Framer Motion**

---

## 11. Checklist Sebelum Rilis

- [ ] Tidak ada `gradient` di seluruh CSS/komponen (cari: `gradient`, `bg-gradient`, `background-clip: text`)
- [ ] Semua warna, radius, shadow berasal dari token
- [ ] Setiap halaman dicek di **light dan dark mode**
- [ ] Kontras teks ≥ 4.5:1 di kedua tema
- [ ] Menu sidebar aktif jelas terlihat di kedua tema
- [ ] Area fill grafik memakai warna solid transparan, bukan gradasi
- [ ] Pilihan tema tersimpan dan tidak "berkedip" saat reload
- [ ] Angka KPI memakai `tabular-nums`
- [ ] Layout rapi di 1440px, 1024px, 768px, dan 375px

---

## 12. Cara Pakai dengan AI Coding Assistant

Taruh file ini di root project, lalu beri instruksi seperti:

> "Ikuti DESIGN.md secara ketat. Warna wajib solid, tanpa gradasi. Dukung light dan dark mode lewat atribut `data-theme`. Buat halaman dashboard untuk [nama project saya] dengan sidebar, topbar, 4 KPI card, grafik utama, kartu AI assistant, dan tabel. Ganti konten sesuai project saya: [jelaskan isi website kamu]."
