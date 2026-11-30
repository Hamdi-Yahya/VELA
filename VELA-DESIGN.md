# VELA-DESIGN.md — VELA (Web App)

Produk: **VELA**, workspace riset berbasis data untuk peneliti.
Referensi gaya: dashboard "Overview" dengan **bingkai gelap + rail ikon**, **panel putih membulat besar**, **kartu pastel warna-warni**, tabel dengan **ikon tile gelap**, dan **kartu promo hitam**. Flat: tanpa gradasi.
Logo: `assets/vela-logo.jpg`, selalu di tile navy `#0B0A1E` (sidebar memakai emblem + teks VELA, hero memakai logo penuh). Warna logo (oranye/biru) dipakai kembali sebagai warna data.

## 1. Struktur
- **Bingkai (device)**: bg `--dev` `#161616`, radius 36, padding 14, shadow lembut biru. Di dalamnya: rail 76px + panel.
- **Sidebar (248px, ikon + judul menu)**: brand di atas (emblem logo + "VELA" + "Data & Research Assistant"). Menu dikelompokkan dengan judul grup abu kecil (huruf biasa, bukan kapital):
  - *Ruang Kerja*: Overview, Dataset Search, Dataset, Analysis, ML Intelligence, Vision Intelligence
  - *Riset & Publikasi*: Academic Research, Research Gap, Research Report
  - *Alat Tambahan*: Editor Analysis, Tanya VELA, Node Editor
  - *Bawah*: Bantuan, Pengaturan, Tentang, Credits
  Item: tinggi 42, ikon 20 + label 14/600, abu `#9DA0A9`. Aktif: bg `#262626`, teks putih, garis putih 3px di kiri. Mobile: tab bar bawah, ikon di atas label 11px.
- **Panel**: bg `--pn`, radius 26, padding 28×32. Header: judul "Overview" (30/36, 800), tombol cari, tema, pill user.
- **Tanpa fitur login/autentikasi.** Aplikasi langsung terbuka di Overview. Pill user di header hanya tampilan.
- **Overview (urut dari atas, mengikuti screenshot aplikasi DORA + referensi dashboard)**:
  1. Hero kartu biru muda: badge "Selamat Datang di VELA", judul "Asisten Riset Berbasis Data untuk Peneliti", deskripsi, tombol "Cari Dataset Sekarang" (pill gelap) dan "Upload Dataset Sendiri" (outline); logo penuh di kanan.
  2. "Dataset Anda siap digunakan": nama file, 3 tile pastel (Baris 4.424 lavender, Kolom 37 mint, Nilai kosong 0 krem), strip 37 kolom + legenda, tombol "Buka Dataset" & "Lihat Analisis". Di sampingnya kartu "Langkah berikutnya" (Analisis: Tersedia, ML Intelligence: Belum dijalankan, teks bantuan).
  3. "Mulai dengan 5 Langkah Mudah": 5 kartu pastel (mint, lavender, krem, biru muda, pink) berpanah `›`, tiap kartu: nomor, tile ikon putih, judul, deskripsi (Upload Dataset, Jelajahi & Pahami Data, Analisis Data, ML Intelligence, Hasilkan Insight). Penomoran sah karena memang berurutan.
  4. "Fitur Utama VELA": 4 kartu bergaris (Manajemen Dataset, Analisis Data, ML Intelligence, Dukungan Riset) dengan tile ikon pastel, grid 2×2; di kanan kartu hitam "Tentang VELA" berisi deskripsi, 3 pill pastel (Ramah untuk peneliti, Aman dan privat, Dirancang untuk riset), dan tombol biru muda "Pelajari Lebih Lanjut".
  5. Tabel "Alat riset: 3 dari 4 siap dipakai" (Nama, Kategori, Status, Membutuhkan, Favorit) dengan ikon tile gelap dan bintang favorit.

## 2. Token Warna
| Token | Light | Dark | Dipakai untuk |
|---|---|---|---|
| `--out` | `#E4EEFB` | `#0B1320` | Latar luar |
| `--dev` | `#161616` | `#000000` | Bingkai gelap & rail |
| `--pn` | `#FFFFFF` | `#15161A` | Panel utama |
| `--ink` | `#111114` | `#F3F3F6` | Teks utama |
| `--ink2` / `--mut` | `#6B6F7A` / `#A0A4AE` | `#9EA2AE` / `#6A6E7A` | Teks sekunder / redup |
| `--ln` | `#EEF0F4` | `#24262C` | Garis tabel |
| `--chip` | `#F1F3F8` | `#1F2026` | Tombol bulat, pill user |
| `--sky` | `#DDEBFB` | `#17283F` | Kartu dataset aktif |
| `--lav` | `#E5DDF6` | `#2B2547` | Kartu pastel 1 (ungu muda) |
| `--mint` | `#D7F0DA` | `#1C3326` | Kartu pastel 2 (hijau muda) |
| `--pink` | `#F9DDE6` | `#3B2230` | Kartu pastel 4 (pink, langkah 5) |
| `--cre` | `#F7EFCB` | `#39341C` | Kartu pastel 3 (krem) |
| `--pill` | `#C3E1FF` | `#C3E1FF` | Tombol CTA di kartu gelap |
| `--grn` / `--amb` / `--pur` | `#2E9E5B` / `#A8690F` / `#6B49C8` | `#4ADE80` / `#FBBF24` / `#B9A6FF` | Status Siap / perhatian / ungu |
| `--blue` / `--org` | `#3AA7E8` / `#FF7A45` | `#4CC0FF` / `#FF8A5B` | Data numerik / kategorikal (warna logo) |
| `--promo` | `#1B1B1B` | `#0A0A0A` | Kartu promo |
Pastel hanya untuk latar kartu; teks di atasnya tetap `--ink`. Tanpa gradasi sama sekali.

## 3. Tipografi
Red Hat Display (400–800, fallback `system-ui`). Judul halaman 30/36 weight 800 tracking -0.03em · angka kartu 30/34 weight 800 · judul bagian 17/24 weight 800 · body 14/22 · label tabel 12 weight 600 redup. Angka `tabular-nums`.

## 4. Bentuk
Radius: bingkai 36 · panel 26 · kartu 20–22 · tile ikon 10 · tombol/pill 999. Shadow hanya pada bingkai luar.

## 5. Komponen
Sidebar item + judul grup · Hero · Kartu langkah berpanah · Kartu fitur · Tombol bulat (cari, tema) · Pill user · Kartu dataset + strip 37 kolom (tinggi batang dekoratif, warna per tipe) + tooltip hitam · Kartu pastel (angka, label, tile ikon putih, pill status) · Tabel (ikon tile gelap, nama + keterangan, kategori, status berwarna, "membutuhkan", bintang favorit) · Dropdown pill · Kartu promo hitam (judul dengan pill miring, CTA biru muda, pelat bertumpuk di bawahnya).

## 6. Responsif
≤1000px: semua baris 1 kolom. ≤760px: bingkai hilang (full-bleed), sidebar jadi tab bar berlabel, semua grid 1 kolom, kartu pastel 1 kolom, tabel scroll horizontal.

## 7. Motion & Aksesibilitas
Satu momen: batang strip tumbuh berurutan saat dibuka. Hormati `prefers-reduced-motion`. Fokus terlihat (outline biru), ikon punya `aria-label`, tema disimpan di `vela-theme`.

## 8. Larangan
Gradasi · shadow selain bingkai · ikon sparkle · warna di luar token · mengubah logo.