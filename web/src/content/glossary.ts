export type GlossaryEntry = {
  id: string;
  term: string;
  definition: string;
  why: string;
};

export const GLOSSARY: Record<string, GlossaryEntry> = {
  dataset: {
    id: "dataset",
    term: "Dataset",
    definition: "Kumpulan data berbentuk tabel, mirip seperti satu lembar kerja Excel.",
    why: "Menjadi bahan utama yang diperiksa kualitasnya sebelum dipakai membuat model atau laporan.",
  },
  kolom: {
    id: "kolom",
    term: "Kolom (Fitur)",
    definition: "Satu jenis informasi yang dicatat, misalnya umur, jurusan, atau harga.",
    why: "Model belajar dari pola di setiap kolom untuk menebak hasil.",
  },
  baris: {
    id: "baris",
    term: "Baris",
    definition: "Satu catatan data utuh, misalnya satu responden atau satu transaksi.",
    why: "Semakin banyak baris yang bersih dan relevan, semakin andal pola yang ditemukan.",
  },
  missing: {
    id: "missing",
    term: "Nilai Kosong",
    definition: "Sel di dalam tabel yang tidak memiliki isi atau bernilai kosong.",
    why: "Banyak algoritma gagal atau bias jika terlalu banyak sel kosong tidak ditangani.",
  },
  duplikat: {
    id: "duplikat",
    term: "Duplikat",
    definition: "Baris yang seluruh nilainya sama persis dengan baris lain.",
    why: "Duplikat membuat pola tertentu terhitung ganda dan bisa menyesatkan evaluasi model.",
  },
  outlier: {
    id: "outlier",
    term: "Outlier",
    definition: "Nilai yang jauh menyimpang dibanding kebanyakan nilai lain pada kolomnya.",
    why: "Bisa menandakan kesalahan input atau kasus ekstrem yang memengaruhi rata-rata dan model.",
  },
  distribusi: {
    id: "distribusi",
    term: "Distribusi",
    definition: "Gambaran seberapa sering tiap rentang nilai atau kategori muncul.",
    why: "Membantu melihat apakah data menumpuk di satu sisi atau seimbang.",
  },
  korelasi: {
    id: "korelasi",
    term: "Korelasi",
    definition: "Ukuran seberapa kuat dua kolom angka bergerak searah atau berlawanan (-1 hingga 1).",
    why: "Menunjukkan fitur mana yang paling berkaitan dengan target atau fitur yang saling tumpang tindih.",
  },
  skewness: {
    id: "skewness",
    term: "Skewness (Kemencengan)",
    definition: "Ukuran seberapa miring sebaran angka ke kiri atau ke kanan dibanding tengahnya.",
    why: "Data yang sangat miring sering perlu transformasi agar model linear bekerja optimal.",
  },
  imputasi: {
    id: "imputasi",
    term: "Imputasi",
    definition: "Mengisi sel kosong secara otomatis memakai perkiraan seperti median atau nilai terbanyak.",
    why: "Menjaga jumlah baris tetap utuh tanpa membuang data lain di baris yang sama.",
  },
  target: {
    id: "target",
    term: "Kolom Target",
    definition: "Kolom hasil yang ingin diprediksi atau dijelaskan oleh model machine learning.",
    why: "Penentuan target menentukan apakah masalah termasuk klasifikasi atau regresi.",
  },
  klasifikasi: {
    id: "klasifikasi",
    term: "Klasifikasi",
    definition: "Tugas menebak kategori atau label diskrit, seperti Lulus vs Aktif.",
    why: "Cocok ketika kolom target berisi kelompok kategori terbatas.",
  },
  regresi: {
    id: "regresi",
    term: "Regresi",
    definition: "Tugas menebak nilai angka kontinu, seperti harga rumah atau nilai IPK.",
    why: "Cocok ketika kolom target berupa besaran angka yang diukur.",
  },
  clustering: {
    id: "clustering",
    term: "Clustering",
    definition: "Mengelompokkan baris data yang mirip secara otomatis tanpa kolom target.",
    why: "Berguna untuk menemukan segmen atau pola tersembunyi di data.",
  },
  fingerprint: {
    id: "fingerprint",
    term: "Fingerprint Dataset",
    definition: "Ringkasan ciri khas statistik dan topik dataset dalam bentuk tanda pengenal ringkas.",
    why: "Dipakai DORA untuk mengurutkan paper akademik yang paling relevan dengan dataset kamu.",
  },
  "research-gap": {
    id: "research-gap",
    term: "Research Gap",
    definition: "Celah atau topik yang belum banyak diteliti pada kumpulan literatur yang ditemukan.",
    why: "Membantu merumuskan kebaruan dan pertanyaan penelitian yang masih terbuka.",
  },
  sinta: {
    id: "sinta",
    term: "SINTA",
    definition: "Sistem indeks akreditasi jurnal ilmiah nasional di Indonesia (peringkat S1–S6).",
    why: "Membantu memvalidasi peringkat akreditasi jurnal rujukan secara resmi.",
  },
};

