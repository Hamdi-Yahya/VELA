# Panduan Deploy VELA untuk Pemula

Panduan ini memandu dari akun GitHub sampai VELA bisa dibuka melalui internet. Kita memakai **Vercel untuk website** dan **Railway untuk server/API**. Nama layanan backend-nya **Railway** (bukan Runway). Aplikasi desktop Windows tidak ikut ter-deploy melalui dua layanan ini.

## Gambaran singkat

| Bagian | Layanan | Tugas |
| --- | --- | --- |
| Kode proyek | GitHub | Menyimpan kode yang akan diambil layanan hosting. |
| Website VELA | Vercel | Menayangkan antarmuka web dari folder `web`. |
| Backend/API VELA | Railway | Menjalankan Python/FastAPI dari `Dockerfile` di folder utama. |

Urutannya: **kirim kode ke GitHub -> deploy backend ke Railway -> deploy website ke Vercel -> hubungkan keduanya**. Tidak perlu membeli domain untuk mulai; Railway dan Vercel memberi alamat sementara.

## 1. Siapkan akun dan kode

### Buat atau cek akun GitHub

1. Buka [github.com/signup](https://github.com/signup), buat akun dengan email yang bisa dibuka, lalu selesaikan verifikasi email. Kalau sudah punya akun, cukup masuk.
2. Folder VELA ini sudah terhubung ke repositori [`Hamdi-Yahya/VELA`](https://github.com/Hamdi-Yahya/VELA) pada branch `main`. Masuklah dengan akun yang punya akses ke repositori tersebut. Repositori boleh tetap privat; jangan membuatnya publik hanya supaya bisa di-deploy.
3. Buka halaman repositori itu dan pastikan kodenya terlihat. Jika GitHub mengatakan tidak punya akses, masuk dengan akun yang benar atau minta pemilik repositori memberi akses.

### Kirim perubahan terbaru ke GitHub

Hosting mengambil kode dari GitHub, bukan langsung dari folder di komputer. Jadi perubahan lokal harus dikirim dahulu.

Cara yang lebih mudah dengan aplikasi:

1. Unduh dan pasang [GitHub Desktop](https://desktop.github.com/), lalu pilih **Sign in to GitHub.com**.
2. Pilih **File > Add Local Repository...**, lalu pilih folder `C:\Users\Lenovo\Documents\VELA`.
3. Pada tab **Changes**, lihat daftar perubahan. Jangan ikut mengirim file rahasia seperti `.env`, kunci API, password, atau dataset pribadi. File `.env` sudah dikecualikan oleh `.gitignore` proyek; jangan menghapus aturan tersebut.
4. Tulis ringkasan commit, misalnya `Siapkan VELA untuk deploy`, lalu pilih **Commit to main**.
5. Klik **Push origin** di bagian atas. Tunggu sampai selesai.
6. Buka ulang halaman GitHub repositori dan pastikan commit terbaru terlihat.

Commit menyimpan snapshot perubahan; **Push** mengirim snapshot itu ke GitHub. Setiap kali nanti mengubah kode, ulangi commit dan push agar Vercel/Railway menerima versi terbaru.

> Kalau GitHub Desktop mengatakan folder sudah ditambahkan, pilih repositori VELA dari daftar di kiri. Jangan pilih **Create a New Repository** untuk folder ini.

### Buat akun Vercel dan Railway

1. Daftar/masuk ke [Vercel](https://vercel.com/signup) dengan tombol **Continue with GitHub**. Izinkan Vercel melihat repositori VELA.
2. Daftar/masuk ke [Railway](https://railway.com/) dengan GitHub juga. Izinkan Railway melihat repositori VELA.
3. Jika repositori tidak muncul, pilih opsi untuk mengatur akses GitHub App lalu beri akses ke `Hamdi-Yahya/VELA`. Tidak perlu mengirim password GitHub kepada siapa pun.

### Pahami biaya sebelum mengunggah data besar

- Paket **Vercel Hobby** gratis untuk penggunaan pribadi/non-komersial. Jika VELA dipakai untuk bisnis atau layanan komersial, periksa paket dan ketentuan Vercel terlebih dahulu.
- Paket gratis **Railway** saat ini mencakup kredit pemakaian $1 per bulan, layanan dapat tidur setelah tidak aktif, RAM 0,5 GB, penyimpanan sementara 1 GB, dan volume persisten 0,5 GB. Paket **Hobby** saat ini $5 per bulan termasuk kredit pemakaian $5; pemakaian di atas kredit dapat menambah tagihan.
- Harga dan ketentuan bisa berubah. Periksa [paket Vercel](https://vercel.com/docs/plans/hobby) dan [paket Railway](https://docs.railway.com/pricing/plans) sebelum mengaktifkan layanan berbayar. Railway dapat meminta kartu untuk paket berlangganan.
- Batas yang ditampilkan VELA adalah **300 MB untuk dataset biasa** dan **500 MB untuk Vision Intelligence**. Itu batas aplikasi; memori, penyimpanan sementara, dan batas layanan hosting tetap berlaku. Paket gratis Railway mungkin tidak kuat atau cukup ruang untuk pemrosesan file 500 MB. Mulailah dengan file kecil. Untuk file besar, pilih sumber daya Railway yang cukup dan lihat log jika proses gagal.

## 2. Deploy backend ke Railway

1. Masuk ke Railway, buka dashboard, lalu pilih **New Project > Deploy from GitHub repo**.
2. Pilih repositori `Hamdi-Yahya/VELA`. Jika diminta memilih branch, gunakan `main`.
3. Railway akan menemukan `Dockerfile` di folder utama repositori. Biarkan **Root Directory** kosong atau `/` supaya Railway memakai folder utama. Jangan arahkan ke `web`.
4. Setelah service dibuat, buka bagian **Variables** dan tambahkan:

   | Nama | Nilai |
   | --- | --- |
   | `VELA_DATA_DIR` | `/data` |
   | `WEB_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` |

   `WEB_ORIGINS` sementara berisi alamat lokal. Nanti kita ganti dengan alamat Vercel. Jangan membuat variabel `PORT`; Railway mengaturnya otomatis.

5. Tambahkan penyimpanan permanen: buka **Volumes**, pilih **Add Volume**, hubungkan ke service backend VELA, lalu set **Mount Path** menjadi `/data`. Ini menjaga data server yang disimpan di `/data` tetap ada setelah service dibuat ulang. Volume Free/Trial terbatas dan penyimpanan Trial punya aturan retensi; jangan simpan data penting sebelum memeriksa paket dan cadangannya.
6. Pada pengaturan service, isi **Healthcheck Path** dengan `/api/health` jika kolom itu tersedia.
7. Tunggu deploy selesai. Buka **Settings → Networking → Public Networking → Generate Domain** untuk membuat alamat publik backend, misalnya `https://vela-api.up.railway.app`. Catat alamatnya tanpa `/api/health`.
8. Coba buka alamat healthcheck di browser: `https://ALAMAT-RAILWAY/api/health`. Ganti bagian `ALAMAT-RAILWAY` dengan domain yang dibuat Railway. Hasil yang diharapkan adalah teks JSON seperti `{"status":"ok"}`.

Kunci API backend tidak wajib untuk menyalakan API dasar. Jika nanti menggunakan fitur yang memerlukannya, tambahkan kunci sebagai **Variables di Railway**, misalnya `GEMINI_API_KEY`, `SEMANTIC_SCHOLAR_API_KEY`, atau `ELSEVIER_API_KEY`. Jangan menaruh kunci rahasia di Vercel dengan awalan `VITE_`; variabel `VITE_` dapat dibaca browser.

## 3. Deploy website ke Vercel

1. Masuk ke Vercel, pilih **Add New... > Project**, lalu **Import** repositori `Hamdi-Yahya/VELA`.
2. Pada pengaturan proyek, ubah **Root Directory** menjadi `web`.
3. Pastikan pengaturannya seperti ini:

   | Pengaturan | Nilai |
   | --- | --- |
   | Framework Preset | Vite |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |

   Jika Vercel sudah mengisi nilai tersebut otomatis, biarkan saja.

4. Sebelum deploy, buka **Environment Variables** dan tambahkan:

   | Nama | Nilai |
   | --- | --- |
   | `VITE_API_URL` | `https://ALAMAT-RAILWAY` |

   Ganti `ALAMAT-RAILWAY` dengan domain publik Railway yang dicatat tadi. Jangan tambahkan `/api` atau garis miring `/` di akhir.

5. Klik **Deploy** dan tunggu proses build selesai.
6. Vercel akan memberi alamat website, biasanya berakhiran `.vercel.app`. Buka alamat itu dan catat alamat persisnya, termasuk `https://`.

## 4. Hubungkan website dengan backend

Backend hanya menerima permintaan dari alamat website yang tercantum di `WEB_ORIGINS`. Sekarang ganti nilai sementara tadi:

1. Di Railway, buka service backend VELA → **Variables**.
2. Ubah `WEB_ORIGINS` menjadi alamat website Vercel persis, misalnya `https://vela-kamu.vercel.app`. Isi hanya origin/alamat utama: tanpa `/workspace`, tanpa `/api`, dan tanpa garis miring di akhir.
3. Jika memakai lebih dari satu domain, pisahkan dengan koma, contohnya `https://vela-kamu.vercel.app,https://vela.example.com`.
4. Simpan perubahan lalu pilih **Deploy**/**Redeploy** jika Railway memintanya. Tunggu sampai deploy berhasil.
5. Muat ulang website Vercel. Buka halaman Workspace dan coba fitur dengan dataset kecil.

Setelah ini, setiap commit dan push baru ke branch `main` akan memicu deploy otomatis. Jika alamat domain Vercel berubah, perbarui `WEB_ORIGINS` di Railway. Jika mengubah `VITE_API_URL`, lakukan deploy ulang di Vercel karena nilai itu dipakai saat website dibangun.

## 5. Cek penyimpanan dan batas unggahan

- Dataset biasa diproses oleh backend Railway dengan batas aplikasi 300 MB.
- Gambar untuk Vision Intelligence dikirim ke backend; batas aplikasi totalnya 500 MB per unggahan/kumpulan gambar.
- Video Audit memproses video di browser pengguna dan batas koleksinya 500 MB. File video tidak diunggah ke backend untuk proses audit ini.
- Berkas unggahan sementara dibersihkan setelah permintaan selesai. Untuk data server Tanya VELA/riwayat versi, Railway harus memiliki Volume di `/data` agar data pada direktori tersebut bertahan setelah deploy.
- Data ruang kerja browser disimpan di browser/perangkat itu sendiri (IndexedDB). Data ini tidak otomatis muncul di perangkat atau browser lain.
- Bila file besar gagal, batas aplikasi 500 MB bukan jaminan bahwa paket hosting punya RAM, ruang sementara, atau waktu pemrosesan yang cukup. Periksa status service dan **Deploy Logs** Railway; coba file lebih kecil dahulu.

## 6. Jika ada masalah

| Gejala | Yang perlu dicek |
| --- | --- |
| Repositori tidak terlihat di Vercel/Railway | Pastikan masuk dengan akun GitHub yang punya akses, lalu izinkan GitHub App mengakses repo `Hamdi-Yahya/VELA`. |
| Build Vercel gagal | Buka **Deployments > deployment yang gagal > Build Logs**. Pastikan Root Directory `web`, branch benar, dan commit terbaru sudah di-push. |
| Website terbuka tapi fitur API gagal | Pastikan `VITE_API_URL` berisi domain Railway tanpa `/api` dan tanpa garis miring akhir; deploy ulang Vercel setelah mengubahnya. |
| Pesan CORS atau permintaan diblokir | Pastikan `WEB_ORIGINS` di Railway sama persis dengan alamat utama Vercel, tanpa path atau `/` di akhir, lalu redeploy Railway. |
| `/api/health` tidak terbuka | Pastikan Railway sudah membuat public domain, deploy berhasil, dan URL diakhiri `/api/health`. Lihat **Deploy Logs** Railway. |
| Unggahan besar gagal/berhenti | Periksa batas memori/penyimpanan paket dan Railway **Deploy Logs**. Kurangi ukuran file atau tingkatkan sumber daya; batas aplikasi saja tidak menambah kapasitas hosting. |
| Website lama setelah mengubah kode | Pastikan perubahan sudah di-commit dan di-push ke GitHub branch `main`, lalu lihat status deploy terakhir di Vercel dan Railway. |

Alamat dokumentasi resmi: [menghubungkan Git ke Vercel](https://vercel.com/docs/git), [deploy project dari GitHub ke Railway](https://docs.railway.com/quick-start), [mengatur variabel Railway](https://docs.railway.com/variables), [volume Railway](https://docs.railway.com/volumes), dan [public domain Railway](https://docs.railway.com/networking/public-networking).

## Referensi pengembangan lokal

Untuk menjalankan versi web di komputer sendiri, `WEB_ORIGINS` perlu memuat alamat Vite lokal dan `VITE_API_URL=http://127.0.0.1:8000` dapat ditaruh di `web/.env.local`. Jangan mengunggah file `.env.local` ke GitHub.
