# ChiGrow — IoT Hydroponic Chili Monitoring & 360° 3DGS Phenotyping

Sistem monitoring dan kontrol tanaman cabai hidroponik berbasis **Internet of Things (ESP32 Closed-Loop Stepper)**, **3D Gaussian Splatting (3DGS)**, dan **Computer Vision (Segmentasi Ruang Warna HSV/RGB)**.

## Fokus Fitur Utama (Target Tahap 1: Sistem Scanning 360°)

Satu tanaman cabai pada pot hidroponik (`P01`–`P10`) dipindai **360° sebanyak 15 sudut gambar** (interval `24°` per jepretan) menggunakan mekanisme **Closed-Loop Step-and-Shoot (Berhenti – Potret – Putar)** agar citra tajam tanpa *motion blur*:

1. **Inisialisasi (`START_SCAN`)**: Dashboard mengaktifkan stream kamera eksternal dan mengirim payload JSON ke ESP32 (`{"cmd": "START_SCAN", "pot_id": "P01", "steps_per_shot": 133, "angle_per_shot": 24, "total_shots": 15}`).
2. **Kunci Sudut Awal (`0°`)**: ESP32 mengaktifkan pin `ENABLE` (`LOW`) pada driver stepper untuk mengunci piringan pot secara stabil di `0°`, lalu mengirim sinyal `READY_TO_CAPTURE` ke web untuk menangkap Frame ke-1.
3. **Siklus Putar – Berhenti – Jepret**: Setelah tiap frame tersimpan, web mengirim `NEXT_ANGLE` → ESP32 memutar motor stepper satu interval sudut → menunggu **jeda stabilisasi getaran (`200–300 ms`)** agar daun/ranting berhenti bergoyang → mengirim `READY_TO_CAPTURE` → jepret frame berikutnya hingga kembali ke `360°`.
4. **Pipeline AI, 3DGS & Segmentasi Warna HSV/RGB**:
   - **De-duplikasi Multi-Sudut 3DGS**: Mengatasi oklusi buah yang tertutup daun dari satu sisi tanpa menghitung buah yang sama dua kali.
   - **Klasifikasi Buah Cabai (3 Kelas)**: `Hijau` (mentah), `Hijau Kemerahan` (transisi), `Merah` (matang penuh / siap panen).
   - **Klasifikasi Kondisi Daun Cabai (4 Kelas)**: `Hijau` (sehat), `Hijau Kekuningan` (indikasi awal kekurangan hara / fluktuasi EC-pH), `Kuning` (klorosis sedang), `Coklat` (nekrosis / kering).
5. **Pembaruan Real-Time Dashboard**: Menampilkan hasil perhitungan per pot beserta notifikasi selesai pindai.

---

## Struktur Repositori

```text
chigrow-iot/
├── .github/workflows/ci.yml      # GitHub Actions CI (Web Build + Python ML Tests + Firmware Check)
├── docs/                         # Dokumentasi arsitektur & protokol komunikasi JSON ESP32
├── firmware/esp32-scanner/       # Sketch ESP32 Stepper Closed-Loop (START_SCAN / NEXT_ANGLE)
├── ml-pipeline/                  # Modul Python segmentasi HSV/RGB & de-duplikasi 3DGS + Unit Tests
└── web/                          # Aplikasi Web Dashboard Next.js (TypeScript + Tailwind CSS)
```

---

## Cara Menjalankan Web Dashboard di Lokal

### Prasyarat
- **Node.js** `>= 20.x` dan `npm`
- *(Opsional)* **Python** `>= 3.10` untuk menjalankan unit test pipeline Computer Vision

### 1. Jalankan Dashboard Web (`localhost:3000`)

```bash
cd web
npm install
npm run dev
```

Buka di browser: **http://localhost:3000**

### 2. Jalankan Pengecekan Kualitas Kode & Unit Test ML

```bash
# Typecheck & build produksi web
cd web
npm run typecheck
npm run build

# Unit test pipeline HSV & 3DGS Python
cd ../ml-pipeline
python -m unittest discover -s tests -v
```

---

## Navigasi Dashboard Web

1. **Dashboard Pindai**: Menggabungkan kontrol stasiun pindai 360° (Simulasi 3DGS/RGB maupun **Kamera Eksternal USB/Webcam**), indikator progres 5 tahap Closed-Loop, monitor paket JSON ESP32, serta **Daftar Pot (`P01`–`P10`)** dalam mode Tabel maupun Kartu Grid.
2. **Hasil Machine Learning**: Menampilkan perbandingan deteksi kasar 2D vs objek unik 3DGS, rincian 3 kelas buah & 4 kelas daun (lengkap dengan rentang HSV/RGB & rekomendasi hara), matriks inspeksi 15 sudut (`0°`–`336°`), dan grafik komparasi seluruh pot.
3. **Pengaturan Sistem**: Mengatur preset jumlah gambar (`15` @ `24°`, `12` @ `30°`, `36` @ `10°`), jeda stabilisasi getaran (`200–350 ms`), mode koneksi ESP32 (Simulasi Handshake vs HTTP Endpoint ESP32), dan ambang batas segmentasi ML.
