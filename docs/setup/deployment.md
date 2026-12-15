# Deployment

## Pipeline

Setiap aplikasi memiliki workflow GitHub Actions sendiri, dipicu saat push ke `main` ketika file di bawah folder aplikasi tersebut berubah:

- [`.github/workflows/deploy-backend.yml`](../../.github/workflows/deploy-backend.yml): dipicu pada `backend/**`
- [`.github/workflows/deploy-frontend.yml`](../../.github/workflows/deploy-frontend.yml): dipicu pada `frontend/**`

```mermaid
flowchart LR
    Push["git push to main"] --> Build["docker build (backend/ or frontend/ context)"]
    Build --> Push2["Push image to GHCR\nghcr.io/capstone2026-e04/subur-in-{backend,frontend}:latest"]
    Push2 --> SSH["SSH into VPS (appleboy/ssh-action)"]
    SSH --> Pull["git pull + docker compose pull <service>"]
    Pull --> Up["docker compose up -d <service>"]
    Up --> Migrate["backend only: docker compose exec backend npx prisma db push"]
```

Kedua workflow:
1. Membangun image Docker dari `Dockerfile` masing-masing aplikasi.
2. Mendorong image tersebut ke GitHub Container Registry (GHCR) sebagai `:latest`.
3. SSH ke VPS, `git pull` repo (untuk mendapatkan `docker-compose.yml` terbaru), pull image baru, dan `docker compose up -d` untuk service tersebut.

Kedua workflow berbagi concurrency group `deploy-suburin-vps` dengan `cancel-in-progress: false`, sehingga deploy backend dan frontend yang dipicu berdekatan waktu akan mengantre dan berjalan satu per satu terhadap VPS yang dibagikan, alih-alih saling bertabrakan. Skrip deploy juga berjalan di bawah `set -euo pipefail`, sehingga langkah mana pun yang gagal (login gagal, `git pull` gagal, `prisma db push` gagal) akan menggagalkan seluruh job alih-alih diam-diam melanjutkan.

Workflow backend juga menjalankan `prisma db push --skip-generate` terhadap database produksi setelah redeploy, sehingga perubahan schema di `prisma/schema.prisma` diterapkan secara otomatis pada setiap deploy backend.

Build frontend meneruskan `NEXT_PUBLIC_API_URL_PROD` sebagai Docker build arg (dari Actions variable repo `vars.NEXT_PUBLIC_API_URL_PROD`), karena Next.js menyisipkan (inline) nilai `NEXT_PUBLIC_*` pada saat build.

## Topologi Runtime

[`docker-compose.yml`](../../docker-compose.yml) berjalan di VPS dan mengharapkan `backend/.env` dan `frontend/.env.local` sudah ada di sana (tidak dikirim oleh CI, dikelola secara manual di server):

| Service | Image | Port Host | Port Container |
|---|---|---|---|
| `backend` | `ghcr.io/capstone2026-e04/subur-in-backend:latest` | `127.0.0.1:3000` | `3000` |
| `frontend` | `ghcr.io/capstone2026-e04/subur-in-frontend:latest` | `127.0.0.1:3001` | `3000` |

Keduanya terikat hanya ke `127.0.0.1`; reverse proxy (bukan bagian dari repo ini) diharapkan untuk melakukan terminasi TLS dan merutekan traffic publik ke port-port ini. Lihat [Reverse proxy](#reverse-proxy-nginx-dan-http2) di bawah untuk syarat HTTP/2.

## Reverse proxy (nginx dan HTTP/2)

Produksi memakai nginx di VPS (`/etc/nginx/sites-available/capstone-e04`, tidak ada di repo) untuk terminasi TLS. **HTTP/2 wajib diaktifkan di port 443**:

```nginx
listen 443 ssl http2;   # nginx < 1.25.1; pada 1.25.1+ pakai `listen 443 ssl;` plus `http2 on;`
```

Alasannya: dashboard membuka satu stream SSE (`/api/sensors/:id/stream`) per tab. Di HTTP/1.1 browser hanya membuka 6 koneksi per origin, dan stream SSE menahan koneksinya selamanya. Beberapa tab dashboard yang terbuka bisa menghabiskan keenam koneksi itu, sehingga semua request lain (`/history`, `/latest`, bahkan navigasi halaman) antre dan terlihat "memuat..." terus walau backend sehat. HTTP/2 memultipleks semua stream dalam satu koneksi sehingga batas itu tidak berlaku. Koneksi dari nginx ke kontainer (`127.0.0.1:3000/3001`) tetap HTTP/1.1 dan tidak perlu diubah.

Terapkan dan periksa:

```bash
sudo nginx -t && sudo systemctl reload nginx
curl -sI --http2 https://<domain>/api/health | head -1   # harus "HTTP/2 200"
```

Pastikan `proxy_buffering` untuk lokasi `/api/` tidak menahan SSE (backend sudah mengirim `X-Accel-Buffering: no`).

## Secret/Variable GitHub yang Diperlukan

| Nama | Digunakan oleh |
|---|---|
| `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` | SSH ke target deploy |
| `VPS_DEPLOY_PATH` | Direktori di VPS yang berisi `docker-compose.yml` |
| `GHCR_USERNAME`, `GHCR_PAT` | Login Docker di VPS untuk menarik image GHCR privat |
| `vars.NEXT_PUBLIC_API_URL_PROD` | Ditanamkan ke dalam build frontend |

`GITHUB_TOKEN` (disediakan otomatis) digunakan untuk mendorong image dari runner Actions itu sendiri.

## Deploy Manual / Rollback

Kegagalan sementara (misalnya `docker pull` dari GHCR timeout) cukup diatasi dengan **Re-run failed jobs** di tab Actions; langkah deploy aman diulang.

Untuk melakukan redeploy tanpa perubahan kode (misalnya setelah memperbaiki secret), jalankan ulang workflow terkait dari tab Actions, atau SSH ke VPS dan jalankan perintah `docker compose pull && docker compose up -d <service>` yang sama secara manual. Tidak ada rollback otomatis: pin/re-tag image sebelumnya di GHCR dan jalankan ulang `docker compose up -d` dengan tag tersebut jika perlu melakukan revert.

## Catatan `prisma db push` di produksi

Deploy backend menjalankan `prisma db push --skip-generate` tanpa `--accept-data-loss`. Bila schema `public` berisi tabel yang tidak ada di `schema.prisma` **dan tidak kosong** (misalnya `raw_sensor_logs_backup_<tanggal>` yang dibuat manual sebelum mengubah data), Prisma menolak melanjutkan dan deploy gagal dengan "You are about to drop the ... table, which is not empty". Jangan menambahkan `--accept-data-loss` ke workflow karena akan menghapus tabel itu. Simpan cadangan manual di schema lain (`CREATE SCHEMA IF NOT EXISTS backup; ALTER TABLE public.<tabel> SET SCHEMA backup;`) atau hapus setelah tidak diperlukan, lalu jalankan ulang job yang gagal.
