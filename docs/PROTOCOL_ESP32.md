# Protokol Komunikasi Closed-Loop Website ↔ ESP32

Komunikasi antara aplikasi web **ChiGrow** dan mikrokontroler **ESP32** menggunakan format payload JSON melalui HTTP POST (`/api/scan` pada ESP32 yang diproksikan oleh `/api/esp32` di Next.js) atau Serial/WebSocket.

## 1. Perintah dari Website ke ESP32 (`TX`)

### `START_SCAN`
Menginisialisasi pemindaian untuk pot tertentu dan mengaktifkan penguncian piringan di sudut awal `0°`.

```json
{
  "cmd": "START_SCAN",
  "pot_id": "P01",
  "steps_per_shot": 133,
  "angle_per_shot": 24,
  "total_shots": 15
}
```

### `NEXT_ANGLE`
Memerintahkan ESP32 memutar motor stepper satu interval sudut, menunggu jeda stabilisasi getaran (`200–300 ms`), lalu mengunci posisi berikutnya.

```json
{
  "cmd": "NEXT_ANGLE",
  "from_angle": 0,
  "target_angle": 24,
  "pulses": 133
}
```

### `ABORT_SCAN`
Menghentikan siklus pemindaian secara aman.

```json
{
  "cmd": "ABORT_SCAN"
}
```

## 2. Respons dari ESP32 ke Website (`RX`)

### `READY_TO_CAPTURE`
Dikirim setelah motor berhenti penuh dan jeda stabilisasi selesai, menandakan kamera eksternal aman mengambil foto tajam tanpa *motion blur*.

```json
{
  "status": "READY_TO_CAPTURE",
  "pin_enable": "LOCKED_LOW",
  "angle": 24,
  "settled_ms": 250,
  "shot": 2
}
```
