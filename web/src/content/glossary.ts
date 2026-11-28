export type GlossaryEntry = {
  id: string;
  term: string;
  definition: string;
  why: string;
  example?: string;
};

export const GLOSSARY: Record<string, GlossaryEntry> = {
  dataset: {
    id: "dataset",
    term: "Dataset",
    definition: "Kumpulan data berbentuk tabel, mirip seperti satu lembar kerja Excel.",
    why: "Menjadi bahan utama yang diperiksa kualitasnya sebelum dipakai membuat model atau laporan.",
    example: "File data_mahasiswa.csv berisi ribuan baris nilai dan kehadiran mahasiswa.",
  },
  kolom: {
    id: "kolom",
    term: "Kolom (Fitur)",
    definition: "Satu jenis informasi yang dicatat, misalnya umur, jurusan, atau harga.",
    why: "Model belajar dari pola di setiap kolom untuk menebak hasil.",
    example: "Pada data properti: luas_tanah, jumlah_kamar, dan lokasi adalah kolom.",
  },
  baris: {
    id: "baris",
    term: "Baris",
    definition: "Satu catatan data utuh, misalnya satu responden atau satu transaksi.",
    why: "Semakin banyak baris yang bersih dan relevan, semakin andal pola yang ditemukan.",
    example: "Satu baris mewakili data lengkap milik 1 orang mahasiswa.",
  },
  missing: {
    id: "missing",
    term: "Nilai Kosong",
    definition: "Sel di dalam tabel yang tidak memiliki isi atau bernilai kosong.",
    why: "Banyak algoritma gagal atau bias jika terlalu banyak sel kosong tidak ditangani.",
    example: "Kolom kehadiran tidak terisi (NaN/kosong) pada 120 responden survei.",
  },
  duplikat: {
    id: "duplikat",
    term: "Duplikat",
    definition: "Baris yang seluruh nilainya sama persis dengan baris lain.",
    why: "Duplikat membuat pola tertentu terhitung ganda dan bisa menyesatkan evaluasi model.",
    example: "Transaksi #INV-102 tercatat dua kali karena tombol kirim ditekan ganda.",
  },
  outlier: {
    id: "outlier",
    term: "Outlier",
    definition: "Nilai yang jauh menyimpang dibanding kebanyakan nilai lain pada kolomnya.",
    why: "Bisa menandakan kesalahan input atau kasus ekstrem yang memengaruhi rata-rata dan model.",
    example: "Rata-rata umur 21 tahun, tetapi ada satu entri tertulis 210 tahun akibat salah ketik.",
  },
  distribusi: {
    id: "distribusi",
    term: "Distribusi",
    definition: "Gambaran seberapa sering tiap rentang nilai atau kategori muncul.",
    why: "Membantu melihat apakah data menumpuk di satu sisi atau seimbang.",
    example: "Sebagian besar IPK berkumpul di rentang 3,0–3,6 dan sedikit di bawah 2,0.",
  },
  korelasi: {
    id: "korelasi",
    term: "Korelasi",
    definition: "Ukuran seberapa kuat dua kolom angka bergerak searah atau berlawanan (-1 hingga 1).",
    why: "Menunjukkan fitur mana yang paling berkaitan dengan target atau fitur yang saling tumpang tindih.",
    example: "Korelasi +0,75 antara jam belajar dan nilai ujian berarti keduanya naik bersamaan.",
  },
  skewness: {
    id: "skewness",
    term: "Skewness (Kemencengan)",
    definition: "Ukuran seberapa miring sebaran angka ke kiri atau ke kanan dibanding tengahnya.",
    why: "Data yang sangat miring sering perlu transformasi agar model linear bekerja optimal.",
    example: "Data gaji biasanya miring ke kanan karena sedikit orang berpenghasilan sangat tinggi.",
  },
  imputasi: {
    id: "imputasi",
    term: "Imputasi",
    definition: "Mengisi sel kosong secara otomatis memakai perkiraan seperti median atau nilai terbanyak.",
    why: "Menjaga jumlah baris tetap utuh tanpa membuang data lain di baris yang sama.",
    example: "Nilai IPK kosong diisi memakai median IPK seluruh kelas (3,28).",
  },
  target: {
    id: "target",
    term: "Kolom Target",
    definition: "Kolom hasil yang ingin diprediksi atau dijelaskan oleh model machine learning.",
    why: "Penentuan target menentukan apakah masalah termasuk klasifikasi atau regresi.",
    example: "Kolom status ('Lulus' atau 'Aktif') yang ingin ditebak berdasarkan IPK & kehadiran.",
  },
  klasifikasi: {
    id: "klasifikasi",
    term: "Klasifikasi",
    definition: "Tugas menebak kategori atau label diskrit, seperti Lulus vs Aktif.",
    why: "Cocok ketika kolom target berisi kelompok kategori terbatas.",
    example: "Memprediksi email termasuk 'Spam' atau 'Normal'.",
  },
  regresi: {
    id: "regresi",
    term: "Regresi",
    definition: "Tugas menebak nilai angka kontinu, seperti harga rumah atau nilai IPK.",
    why: "Cocok ketika kolom target berupa besaran angka yang diukur.",
    example: "Memperkirakan harga jual rumah (Rp) dari luas bangunan dan jumlah kamar.",
  },
  clustering: {
    id: "clustering",
    term: "Clustering",
    definition: "Mengelompokkan baris data yang mirip secara otomatis tanpa kolom target.",
    why: "Berguna untuk menemukan segmen atau pola tersembunyi di data.",
    example: "Membagi pelanggan menjadi 3 segmen belanja berdasarkan frekuensi transaksi.",
  },
  fingerprint: {
    id: "fingerprint",
    term: "Fingerprint Dataset",
    definition: "Ringkasan ciri khas statistik dan topik dataset dalam bentuk tanda pengenal ringkas.",
    why: "Dipakai DORA untuk mengurutkan paper akademik yang paling relevan dengan dataset kamu.",
    example: "Tanda pengenal unik berupa rasio kolom numerik, kata kunci topik, dan hash SHA-256.",
  },
  "research-gap": {
    id: "research-gap",
    term: "Research Gap",
    definition: "Celah atau topik yang belum banyak diteliti pada kumpulan literatur yang ditemukan.",
    why: "Membantu merumuskan kebaruan dan pertanyaan penelitian yang masih terbuka.",
    example: "Banyak studi pakai Random Forest, tetapi jarang mengevaluasi pada data kecil tidak seimbang.",
  },
  sinta: {
    id: "sinta",
    term: "SINTA",
    definition: "Sistem indeks akreditasi jurnal ilmiah nasional di Indonesia (peringkat S1–S6).",
    why: "Membantu memvalidasi peringkat akreditasi jurnal rujukan secara resmi.",
    example: "Jurnal terindeks SINTA 1 atau SINTA 2 sering menjadi rujukan utama tugas akhir.",
  },
};
