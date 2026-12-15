# API Sensors

Akses baca (read) dan ekspor CSV untuk telemetri mentah device. Proses ingest data terjadi secara out-of-band melalui MQTT (lihat [architecture/api-flow.md](../architecture/api-flow.md#device-telemetry-mqtt---dbcache---sse)), bukan melalui endpoint-endpoint ini. Pesan telemetri yang membawa `record_id` berasal dari antrean offline ESP32 dan di-ACK oleh backend (lihat [ADR-011](../decisions/adr-011-offline-queue-ack-and-export-buffer.md)).

**Perlu autentikasi:** Ya, untuk semua endpoint ini. Kirim `Authorization: Bearer <jwt>` (endpoint ekspor CSV juga menerima `EXPORT_API_KEY`, lihat bagiannya). `deviceId` (UUID surrogate key, bukan kode alat) harus milik user pemanggil; jika bukan UUID valid, tidak ditemukan, atau milik user lain, response-nya `404` (`requireOwnedDevice` di [`sensor.controller.js`](../../backend/src/controllers/sensor.controller.js)). Tanpa token atau token tidak valid response-nya `401`.

## `GET /api/sensors/:deviceId/stream`

Stream Server-Sent Events (SSE) berisi pembacaan dan notifikasi live untuk satu device. Digunakan oleh [`useSensorRealtime`](../../frontend/src/hooks/useSensorRealtime.ts) pada dashboard.

`EventSource` tidak dapat mengirim header `Authorization`, jadi khusus endpoint ini JWT juga diterima lewat query `?access_token=<jwt>` (dipakai hanya jika header `Authorization` tidak ada). Hindari mencatat URL lengkap request ini di log/proxy karena token ikut tercatat.

**Response:** `Content-Type: text/event-stream`, satu object JSON per baris `data:`:
```
data: {"connected":true,"deviceId":"3c1b6a52-9d3e-4f0a-8a47-2b5d7e9f1a10"}

data: {"ph":6.1,"moisture":42.3,"timestamp":"2026-09-03T10:05:00.000Z"}

data: {"type":"recommendation","deviceId":"3c1b6a52-9d3e-4f0a-8a47-2b5d7e9f1a10"}

: keepalive
```

Komentar `: keepalive` dikirim setiap 20 detik untuk menjaga koneksi tetap hidup melewati proxy. Broadcast notifikasi datang dalam bentuk `{ "notification": { "title": ..., "message": ... } }`.

Event `{"type":"recommendation"}` dikirim sekali setelah `RecommendationLog` baru tersimpan, yaitu setelah event pembacaan untuk bacaan yang sama (event pembacaan terkirim lebih dulu dan tidak membawa `type`). Dashboard mengambil ulang `GET /api/devices/:id/recommendation` saat event ini tiba, karena endpoint itu membaca log terbaru. Event ini tidak dikirim bila bacaan tidak menghasilkan log (gate belum lolos atau terjadi error). Klien yang tidak mengenal `type` dapat mengabaikannya.

## `GET /api/sensors/:deviceId/latest`

Mengembalikan pembacaan terbaru untuk sebuah device, dari Redis jika tersedia, dengan fallback ke baris `RawSensorLog` terbaru di Postgres.

**Response sukses `200`:**
```json
{
  "success": true,
  "data": {
    "deviceId": "3c1b6a52-9d3e-4f0a-8a47-2b5d7e9f1a10",
    "ph": 6.1,
    "moisture": 42.3,
    "timestamp": "2026-09-03T10:05:00.000Z"
  }
}
```

**Response error:** `404` (belum ada pembacaan), `500`.

## `GET /api/sensors/:deviceId/history`

Mengembalikan pembacaan historis terbaru dari Postgres, paling relevan untuk keperluan charting.

**Query params:**
| Param | Tipe | Default | Deskripsi |
|---|---|---|---|
| `limit` | integer | `30` | Jumlah pembacaan terbaru yang dikembalikan (dibatasi 1-500) |
| `hours` | number | - | Ambil pembacaan dari sekian jam terakhir (maks. 720) |
| `from`, `to` | tanggal ISO | - | Batas rentang (inklusif); tanpa `bucketSeconds` dibatasi 500 data pertama pada rentang itu |
| `bucketSeconds` | integer | - | Agregasi di server: rata-rata `ph` dan `moisture` per bucket sepanjang `bucketSeconds` detik. Wajib bersama `from` dan `to`, minimal `60`, dan rentang tidak boleh menghasilkan lebih dari 1000 bucket (`400` bila dilanggar). Batas bucket harian mengikuti WIB (UTC+7) |

**Response sukses `200`:**
```json
{
  "success": true,
  "data": [
    { "id": 10234, "timestamp": "2026-09-03T10:05:00.000Z", "deviceId": "3c1b6a52-9d3e-4f0a-8a47-2b5d7e9f1a10", "ph": 6.1, "moisture": 42.3 }
  ]
}
```

Dengan `bucketSeconds`, respons berisi bucket yang punya data saja dalam bentuk `{ "timestamp": "<awal bucket, ISO>", "moistureType": "vwc_percent", "ph": 6.1, "moisture": 42.3 }`, urut menaik, tanpa `id` dan `deviceId`; bucket kosong tidak dikembalikan. Rata-rata dihitung per `moisture_type`, jadi satu bucket yang memuat indeks lama dan VWC menghasilkan dua entri dengan `timestamp` sama; skala keduanya berbeda dan tidak boleh dirata-ratakan. Respons tanpa `bucketSeconds` memuat `moistureType` di setiap baris.

Melakukan retry query hingga 3 kali (dengan jeda 250ms) sebelum mengembalikan `500` jika terus gagal.

## `GET /api/sensors/:deviceId/export.csv`

Mengekspor pembacaan sensor (pH dan kelembapan) sebagai CSV, untuk dimuat langsung di Excel. Sumbernya tabel **`raw_sensor_logs` di Postgres**, sama dengan `/history`, sehingga CSV selalu sejalan dengan grafik riwayat dan perubahan data di database (mis. koreksi manual) ikut terbaca. Konsekuensinya, CSV hanya memuat baris yang lolos throttle `SENSOR_THROTTLE_SECONDS` (default 30 detik), bukan setiap pesan MQTT. Baris Dev Mode (`is_dev = true`) tidak diekspor. Tidak ada batas umur 30 hari; yang membatasi hanya `limit`.

**Autentikasi:** salah satu dari (1) `EXPORT_API_KEY` lewat query `?api_key=` atau header `X-API-Key`, berlaku untuk semua perangkat dan tidak kedaluwarsa (nonaktif bila variabel kosong), atau (2) JWT pemilik perangkat lewat `Authorization: Bearer <token>` atau `?access_token=`. Excel `Data > From Web` tidak mengirim header kustom, jadi pakai query. Kunci di URL bisa tercatat di log; jangan dibagikan, dan ganti nilainya bila bocor.

**Query params:**
| Param | Tipe | Default | Deskripsi |
|---|---|---|---|
| `from` | tanggal | - | Batas awal (inklusif), mis. `2026-10-01` atau `2026-10-01T00:00:00Z` |
| `to` | tanggal | - | Batas akhir (inklusif) |
| `limit` | integer | `10000` | Jumlah baris terbaru dalam rentang (dibatasi 1-10000) |

**Response sukses `200`** (`text/csv; charset=utf-8`, urut waktu menaik):
```csv
device_code,timestamp_utc,timestamp_wib,ph,moisture,moisture_type,time_synced
ESP32-A1B2C3,2026-10-17T07:03:22.000Z,2026-10-17 14:03:22,6.4,71.2,legacy_index,true
```

`device_code` adalah kode perangkat. `moisture_type` bernilai `legacy_index` (indeks lama, 0-100) atau `vwc_percent` (VWC dalam persen dari `soil_vwc_pct`); kolom `moisture` berisi nilai mentah dari database dan tidak dikonversi. Endpoint `/latest` dan stream SSE juga membawa `moistureType`. `time_synced=false` berarti jam ESP32 belum sinkron NTP; `timestamp_wib` pada baris itu adalah waktu terima server.

**Response error:** `400` (`from`/`to` bukan tanggal valid), `401`, `404` (device bukan milik user), `500`.

**Excel:** `Data > Get Data > From Web`, tempel `https://<backend-domain>/api/sensors/<deviceId>/export.csv?api_key=<EXPORT_API_KEY>`, lalu `Refresh` untuk memperbarui data.
