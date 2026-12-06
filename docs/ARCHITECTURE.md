# Arsitektur Sistem ChiGrow (IoT + 3DGS + Computer Vision)

```mermaid
flowchart LR
    UI["Web Dashboard (Next.js)"]
    CAM["Kamera Eksternal (USB / Webcam)"]
    API["Next.js Proxy (/api/esp32)"]
    ESP["ESP32 + Driver Stepper GT2"]
    ML["Pipeline 3DGS & Segmentasi HSV/RGB"]

    UI -- "1. START_SCAN / NEXT_ANGLE (JSON)" --> API
    API -- "HTTP / Serial Handshake" --> ESP
    ESP -- "2. Pin ENABLE Lock & Settling 250ms -> READY_TO_CAPTURE" --> API
    API --> UI
    CAM -- "3. Capture 15 Sudut (0°..336°)" --> UI
    UI -- "4. Antrean 15 Frame" --> ML
    ML -- "5. 3 Kelas Buah + 4 Kelas Daun (De-duplikasi 3DGS)" --> UI
```

## Modul Repositori

1. **`web/`**: Antarmuka monitoring dan kontrol pindai 360° berbasis React 19, Next.js App Router, dan Tailwind CSS v4.
2. **`ml-pipeline/`**: Pustaka Python untuk konversi ruang warna RGB → HSV, klasifikasi kematangan buah cabai (3 kelas) dan kondisi kesehatan daun (4 kelas), serta penggabungan spasial multi-sudut 3D Gaussian Splatting agar objek buah yang tertutup daun tidak dihitung ganda.
3. **`firmware/esp32-scanner/`**: Firmware mikrokontroler ESP32 pengendali motor stepper dengan penguncian pin `ENABLE`, pembangkitan pulsa `STEP`, dan jeda stabilisasi getaran tanaman.
