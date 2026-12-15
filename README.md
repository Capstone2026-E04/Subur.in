# Subur.in by Capstone E-04 2026

**Platform monitoring & rekomendasi tanaman pintar berbasis IoT dan Fuzzy Logic.**

Subur.in memantau pH dan kelembapan tanah secara real-time lewat sensor IoT, lalu menghasilkan rekomendasi perawatan (penyiraman, kapur dolomit, sulfur elemental) yang dihitung secara dinamis menggunakan mesin inferensi fuzzy logic Mamdani, disesuaikan dengan jenis tanaman dan ukuran media tanam yang digunakan.

[![License: MIT](https://img.shields.io/badge/license-MIT-306D29.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-0D530E)
![Next.js](https://img.shields.io/badge/Next.js-16-000000)
![Express](https://img.shields.io/badge/Express-4-000000)

---

## Fitur utama

- Monitoring real-time: pH & kelembapan tanah dari perangkat IoT, di-streaming ke dashboard lewat Server-Sent Events.
- Rekomendasi berbasis fuzzy logic: mesin inferensi Mamdani menerjemahkan kondisi tanah menjadi aksi konkret (volume air, dosis kapur, atau dosis sulfur), dipersonalisasi per tanaman pada preset polybag prototipe (30x30 cm, media 2 L). Rekomendasi dicatat paling sering sekali per 4 jam per perangkat (tidak bergantung interval sensor), dan bisa ditandai sudah dilaksanakan dari dashboard.
- Autentikasi ganda: daftar dan masuk dengan email + password, atau dengan Google. Akun email + password yang masuk dengan Google ditautkan ke akun yang sama (avatar diambil dari Google), dan akun Google bisa membuat password dari halaman profil. Sesi disimpan di cookie httpOnly NextAuth (7 hari) dan disinkronkan ke JWT backend.
- Role Superadmin: user dengan role `SUPERADMIN` (diatur hanya lewat Supabase) mendapat menu khusus untuk melihat seluruh data database, lengkap dengan grafik pH dan kelembapan per perangkat serta tabel yang dapat diurutkan dan difilter.
- Riwayat & analitik: riwayat rekomendasi dan grafik tren pH dan kelembapan per perangkat. Periode dipilih lewat kalender rentang tanggal; granularitas (menit, 10 menit, jam, hari) ditentukan otomatis dari panjang rentang, dan sumbu Y mengikuti nilai terkecil dan terbesar pada data yang tampil.
- Notifikasi otomatis: peringatan real-time saat data sensor tidak valid atau perangkat bermasalah, dikirim ke dashboard (SSE) sekaligus Telegram.
- Manajemen perangkat: klaim perangkat baru yang terdeteksi, atur interval pengiriman data (1 menit sampai 12 jam, saat tambah maupun edit perangkat), dan kelola beberapa perangkat sekaligus.
- Antrean offline ESP32: saat WiFi putus, ESP32 menyimpan pembacaan lalu mengirimnya setelah tersambung kembali. Backend menyimpannya idempoten (`record_id` teks, dicatat di `sensor_record_receipts`), memakai waktu pengukuran asli (`measured_at`), dan membalas ACK ke `suburin/devices/<id>/ack` hanya setelah record tersimpan (record tidak valid disimpan dulu ke `rejected_sensor_records`). Payload kelembapan `soil_vwc_pct` (VWC, %) dibedakan dari indeks lama lewat `moisture_type`; rekomendasi hanya dihitung untuk indeks lama.
- Ekspor CSV untuk Excel: `GET /api/sensors/:deviceId/export.csv` (kunci `EXPORT_API_KEY` atau JWT) membaca tabel `raw_sensor_logs` di Postgres (sama dengan grafik riwayat, sehingga perubahan data di database ikut terbaca), dapat dipanggil langsung lewat Excel `Data > From Web`.
- Bot Telegram interaktif: cek status sensor, riwayat, dan rekomendasi, pilih tanaman aktif, serta atur notifikasi langsung dari chat (`/status`, `/riwayat`, `/rekomendasi`, `/tanaman`, `/notifikasi`, dst).

## Tech Stack

| Layer        | Teknologi                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------ |
| Frontend     | Next.js 16 (App Router), TypeScript, Tailwind CSS v4, NextAuth v5, Recharts, GSAP, Zustand |
| Backend      | Node.js, Express.js, Prisma ORM                                                            |
| Database     | PostgreSQL (Supabase)                                                                      |
| Cache        | Redis (self-hosted): pembacaan terbaru, throttling                                         |
| Pesan IoT    | MQTT (EMQX Cloud, TLS)                                                                     |
| Realtime Web | Server-Sent Events (SSE)                                                                   |
| Deployment   | Docker, GitHub Actions, GHCR, VPS (nginx dengan HTTP/2 sebagai reverse proxy)              |

## Arsitektur singkat

```mermaid
flowchart LR
    Device["Perangkat IoT"] -- MQTT --> Broker["EMQX Broker"]
    Broker --> Backend["Express Backend"]
    Backend --> Redis[("Redis")]
    Backend -- ACK --> Broker
    Backend --> Postgres[("PostgreSQL")]
    Backend -- SSE --> Frontend["Next.js Dashboard"]
    Frontend -- REST + JWT --> Backend
    Backend --> Engine["Fuzzy Logic Engine"]
```

Detail lengkap ada di [`docs/architecture/system-design.md`](docs/architecture/system-design.md).

## Struktur proyek

```text
Subur.in/
├── backend/     # API Express + mesin fuzzy logic + integrasi MQTT/Redis
├── frontend/    # Dashboard Next.js
├── firmware/    # Sketch ESP32 per node (node_1, node_2)
├── docs/        # Dokumentasi lengkap (lihat di bawah)
└── docker-compose.yml
```

Rincian folder: [`docs/architecture/folder-structure.md`](docs/architecture/folder-structure.md).

## Mulai cepat

Butuh Node.js 18+, PostgreSQL, Redis, broker MQTT, dan Google OAuth Client ID. Panduan lengkap: [`docs/setup/installation.md`](docs/setup/installation.md).

```bash
git clone https://github.com/Capstone2026-E04/Subur.in.git
cd Subur.in

# Backend
cd backend && npm install
cp .env.example .env   # isi sesuai docs/setup/environment.md
npx prisma generate && npx prisma db push && npm run db:seed
npm run dev             # http://localhost:3000

# Frontend (terminal baru)
cd frontend && npm install
cp .env.example .env.local
npm run dev              # http://localhost:3001
```

Setelah `prisma db push`, jalankan juga SQL di [`backend/prisma/manual/`](backend/prisma/manual) (001 sampai 009) lewat Supabase SQL Editor. Urutan dan catatannya ada di [`docs/database/migration.md`](docs/database/migration.md). Migrasi 007 (role), 008 (password), dan 009 (antrean sensor offline) wajib sebelum backend terbaru dijalankan. Role `SUPERADMIN` diberikan manual dengan `UPDATE public.users SET role = 'SUPERADMIN' WHERE email = '...'`.

## Dokumentasi

Dokumentasi lengkap ada di [`docs/`](docs/), terbagi per topik:

| Topik                                | Deskripsi                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| [`architecture/`](docs/architecture) | Desain sistem, struktur folder, skema database, alur API                                                                      |
| [`api/`](docs/api)                   | Referensi endpoint per resource (auth, users, superadmin, devices, plants, recommendations, sensors, notifications, telegram) |
| [`setup/`](docs/setup)               | Instalasi, environment variable, deployment, troubleshooting                                                                  |
| [`firmware/`](docs/firmware)         | Kontrak MQTT, antrean offline, dan batas firmware ESP32                                                                       |
| [`frontend/`](docs/frontend)         | Design system, komponen, routing, state management                                                                            |
| [`backend/`](docs/backend)           | Coding standards, validasi, autentikasi, logging, testing, uji response time                                                  |
| [`database/`](docs/database)         | Konvensi Prisma, migrasi, seeding                                                                                             |
| [`decisions/`](docs/decisions)       | Catatan keputusan teknis (ADR)                                                                                                |
| [`changelog.md`](docs/changelog.md)  | Riwayat perubahan                                                                                                             |

## Kontribusi

Repo ini dikembangkan oleh tim **Capstone2026-E04**. Ikuti konvensi yang sudah didokumentasikan di [`docs/backend/coding-standards.md`](docs/backend/coding-standards.md) dan [`docs/frontend/components.md`](docs/frontend/components.md) saat menambah kode baru.

## Lisensi

[MIT](LICENSE) © 2026 Subur.in by Capstone E04 2026
