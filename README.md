# VELA

Panduan instalasi hingga menjalankan project **VELA**.

Panduan deploy frontend Vercel dan backend Railway tersedia di [DEPLOYMENT.md](DEPLOYMENT.md).

---

## Prasyarat

Pastikan perangkat sudah terpasang:

- **Python** (disarankan 3.11+)
- **Node.js** & **npm** (disarankan Node.js 20+)
- **Git**

---

## 1. Clone Repositori

```powershell
git clone https://github.com/Hamdi-Yahya/VELA.git
cd VELA
```

---

## 2. Install Dependensi Backend (Python)

Buat virtual environment dan pasang seluruh library backend dari root folder project:

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip install fastapi "uvicorn[standard]"
```

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
pip install fastapi "uvicorn[standard]"
```

---

## 3. Install Dependensi Frontend (Node.js)

Masuk ke folder root project, lalu pasang paket frontend di folder `web/`:

```powershell
npm ci --prefix web
```

*(Jika terjadi konflik lockfile, jalankan `npm install --prefix web`.)*

---

## 4. Menjalankan VELA (Web)

Jalankan **2 terminal terpisah** dari root folder project:

### Terminal 1 — Backend API (FastAPI)

**Windows (PowerShell):**

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.web_api:app --host 127.0.0.1 --port 8000 --reload
```

**macOS / Linux:**

```bash
./.venv/bin/python -m uvicorn backend.web_api:app --host 127.0.0.1 --port 8000 --reload
```

Pastikan backend berjalan di `http://127.0.0.1:8000`.

### Terminal 2 — Frontend (Vite)

```powershell
npm run dev
```

Setelah berjalan, buka alamat lokal yang ditampilkan Vite di browser (umumnya `http://localhost:5173`):

- `/` — **Website Profiling VELA** (ikhtisar fitur Dual-Compass, galeri pratinjau antarmuka, ekosistem, panduan instalasi, dan FAQ)
- `/tim` — **Tim Pengembang VELA** (Metriks Studio)
- `/workspace` — **Ruang Kerja VELA Web** (Overview, Tanya VELA AI, Analisis 4 Pilar, ML Intelligence, Vision, Pustaka & SINTA, Laporan A4, Editor Python Pyodide, dan Node Editor; tambahkan `?preview` untuk mode data contoh instan)

---

## Opsional: Menjalankan Versi Desktop

```powershell
.\.venv\Scripts\python.exe run.py
```
