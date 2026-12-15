# Components

Semua yang ada di `src/components` menggunakan styling Tailwind, diorganisasikan berdasarkan scope, bukan berdasarkan tier atomic-design, dengan lapisan primitive tipis bergaya shadcn/ui di bawah `components/ui/`.

## `components/ui/`

Primitive lokal bergaya shadcn/ui (bukan diinstal dari registry, dibuat manual dengan `class-variance-authority` untuk variants), digunakan berulang kali di seluruh halaman dashboard:

| Component | Tujuan |
|---|---|
| `card.tsx` | Primitive `Card` / `CardHeader` / `CardContent` / `CardFooter` / `CardTitle` dengan variant `default`/`accent` (sudut `rounded-3xl`, border netral), digunakan sebagai basis untuk hampir semua panel dashboard |
| `sidebar.tsx` | Primitive sidebar desktop yang dapat di-collapse + drawer mobile slide-in (`Sidebar`, `SidebarBody`, `SidebarLink`, `useSidebar`), digunakan oleh `components/dashboard/Sidebar.tsx` |

## `components/common/`

File stub lama (`Header.tsx`, `Sidebar.tsx`, `LoadingSpinner.tsx`) peninggalan sebelum struktur `components/dashboard/` + `components/ui/` diterapkan. Ketiganya saat ini kosong dan tidak di-import di mana pun. Chrome dashboard yang sebenarnya berada di `components/dashboard/Sidebar.tsx` / `Topbar.tsx` di atas `components/ui/sidebar.tsx`. Aman untuk dihapus pada pembersihan berikutnya; tidak dihapus di sini agar dokumentasi ini tetap fokus pada dokumentasi saja.

## `components/dashboard/`

Widget khusus dashboard, sebagian besar digerakkan oleh [`navConfig.ts`](../../frontend/src/components/dashboard/navConfig.ts) atau hook sensor/device:

| Component | Tujuan |
|---|---|
| `Sidebar.tsx` / `MobileNavigation.tsx` / `Topbar.tsx` | Chrome navigasi dashboard. Sidebar (desktop) dan MobileNavigation (drawer `<dialog>`, di bawah `md`) merender `visibleNavItems(role)` dari `navConfig.ts` |
| `RecommendationSummaryCard.tsx` | Kartu "Rekomendasi Hari Ini": judul aksi, teks rekomendasi, dan tile treatment (air, kapur, sulfur) yang hanya muncul bila dosisnya > 0; tile menautkan ke `ApplicationGuide`, dan waktu pembaruan terakhir. Setelah `confirmedAt` terisi (tombol "Tandai sudah dilaksanakan"), judul menjadi "Rekomendasi sudah dilaksanakan", teks aksi dan tile disembunyikan, dan hanya tersisa keterangan waktu pelaksanaan; menangani status memuat dan belum ada data |
| `PhLevelCard.tsx` | Bar gradasi pH dengan skala tampilan 4-10 (tick 4 sampai 10), penanda nilai, dan lencana klasifikasi (`classifyPh`). Tidak menampilkan teks rentang optimal maupun keterangan skala |
| `MoistureLevelCard.tsx` | Gauge setengah lingkaran kelembapan dengan jarum dan lencana klasifikasi (`toVwcDisplay`). Menerima `moistureType`: untuk `legacy_index` hanya menampilkan angkanya apa adanya dengan "%" (titik gauge tetap tampil mengikuti angka itu; tanpa lencana status dan label khusus), karena ambang CC hanya berlaku untuk VWC |
| `SensorTrendCard.tsx` | Grafik area rata-rata (pH atau kelembapan) dengan tombol "Periode" yang membuka `DateRangePicker`. Granularitas (menit, 10 menit, jam, hari) dipilih otomatis dari panjang rentang (maksimal 72 titik; rentang lama berarti lebih kasar), dan rata-rata dihitung di server lewat `bucketSeconds`. Secara bawaan menampilkan 1 jam terakhir dan menyegarkan diri tiap 30 detik; mengubah rentang menghentikan penyegaran, tombol "Terbaru" mengembalikannya. Nilai kelembapan dikonversi ke % kapasitas media hanya untuk `vwc_percent`; `legacy_index` ditampilkan apa adanya. Satuan selalu "%" dan sumbu Y mengikuti nilai terkecil dan terbesar pada rentang yang dipilih |
| `sensorStatus.ts` | `classifyPh`, `toVwcDisplay`, `vwcToCc`, `moistureDisplayValue` (konversi ke CC hanya untuk `vwc_percent`; `legacy_index` ditampilkan apa adanya), `TONES`, `formatTimestamp`, dan rentang pH bawaan; dipakai kartu-kartu di atas |
| `SensorGaugeCard.tsx` | Gauge melingkar untuk satu nilai sensor; saat ini hanya dipakai pratinjau landing page (`HeroPreview`) |
| `DateRangePicker.tsx` | Dialog kalender dua bulan untuk memilih rentang tanggal (klik tanggal awal lalu akhir; rentang disorot, "Hari ini" bertanda, tanggal masa depan dinonaktifkan; satu bulan di layar kecil). Mengembalikan nilai `datetime-local`: awal = 00:00 hari pertama, akhir = 23:59 hari terakhir (dibatasi sampai saat ini). Dipakai `SensorTrendCard` dan `SensorHistoryChart`; `formatRangeLabel` memformat label tombol |
| `SensorHistoryChart.tsx` | Time series berbasis Recharts untuk riwayat sensor (`GET /api/sensors/:id/history`), dengan tombol "Periode" (`DateRangePicker`) dan "Reset". Kelembapan memakai `moistureDisplayValue` per titik. Sumbu Y pH dan kelembapan mengikuti nilai terkecil dan terbesar pada data yang tampil |
| `LiveLocationTracker.tsx` | Indikator status yang diperbarui secara live, digerakkan oleh `useSensorRealtime`/`useDeviceStatus` |
| `EditNameForm.tsx` | Form inline untuk mengedit nama tampilan pengguna (`PATCH /api/users/me`) |
| `CreatePasswordForm.tsx` | Dua input (password baru dan konfirmasi) untuk membuat password pada akun yang belum punya (`POST /api/users/me/password`); hanya dirender di profil bila `hasPassword` false |

## `components/devices/`

UI manajemen device, semuanya didukung oleh [`useDevices`](../../frontend/src/hooks/useDevices.ts):

| Component | Tujuan |
|---|---|
| `DeviceCard.tsx` | Satu baris tabel "Daftar Perangkat": nama, status, tanaman, terakhir aktif, tombol Edit dan Hapus |
| `ConnectDeviceModal.tsx` | Alur klaim untuk device yang baru ditemukan (`POST /api/devices`); device hanya dipilih dari daftar terdeteksi, tidak ada input ID manual |
| `EditDeviceModal.tsx` | Edit label/plant/interval (`PATCH /api/devices/:id`); opsi interval sama dengan modal tambah (1 menit-12 jam) |
| `DeleteConfirmDialog.tsx` | Dialog konfirmasi hapus generik, digunakan ulang untuk penghapusan device |

## `components/auth/`

| Component | Tujuan |
|---|---|
| `AuthShell.tsx` | Tata letak dua kolom untuk `/login` dan `/register`: panel merek hijau (pesan utama dan tiga manfaat) di kiri, form di kanan; panel kiri disembunyikan di bawah `lg` dan diganti logo ringkas. Animasi masuk GSAP (`useGSAP` + `matchMedia`, hormat reduced-motion) lewat atribut `data-auth-brand` dan anak langsung `data-auth-form` |
| `AuthInput.tsx` | Input berlabel (label di atas, tinggi minimal 44 px, ring fokus) untuk form autentikasi dan form password |

## `components/superadmin/`

| Component | Tujuan |
|---|---|
| `SuperadminPanel.tsx` | Halaman Superadmin: tab per tabel dengan jumlah baris, pencarian (debounce 400 ms), filter per tab, filter perangkat, rentang tanggal, tombol Reset, header kolom yang dapat diurutkan (naik, turun, bawaan), dan paginasi. Sort, filter, dan pencarian dijalankan di server ([api/superadmin.md](../api/superadmin.md)) |
| `SuperadminSensorCharts.tsx` | Pemilih perangkat (semua user) dan dua grafik pH dan kelembapan dari 100 pembacaan terakhir. Nilai ditampilkan mentah (tanpa konversi CC) |
| `superadminTabs.ts` | Konfigurasi tab: kolom, format sel, kolom yang dapat diurutkan, dan filter per resource |

### `src/components/recommendations/`

| Component | Tujuan |
|---|---|
| `PhCorrectionStatus.tsx` | Banner status safety gate koreksi pH (`READY`, `DEFERRED`) beserta alasannya; tidak dirender bila `NONE` |
| `ApplicationGuide.tsx` | Panduan penerapan air (`#panduan-air`) dan koreksi pH (`#panduan-ph`) berdasarkan rekomendasi aktif; kartu ringkasan di dashboard menautkan ke anchor ini dan halaman men-scroll ke sana |

## Konvensi

- Tambahkan entri navigasi dengan mengedit `navConfig.ts`; Sidebar dan Topbar dirender dari array tersebut secara otomatis tanpa perlu wiring route per-komponen. Set `hidden: true` untuk item yang tidak ditampilkan di nav, dan `superadminOnly: true` untuk item yang hanya boleh muncul bagi `SUPERADMIN` (disaring oleh `visibleNavItems(role)` di `navConfig.ts`, dipakai Sidebar dan MobileNavigation, berdasarkan `role` dari backend; ini hanya kenyamanan UI, penegakan ada di server dan API).
- Komponen yang membutuhkan data backend live melakukan fetch melalui `src/services/*` (wrapper Axios/fetch), bukan pemanggilan `fetch()` inline, lihat [state-management.md](state-management.md).
- Semua komponen dashboard mengasumsikan sesi NextAuth yang sudah terautentikasi; komponen tersebut dirender di bawah layout route group `(dashboard)`, yang merupakan titik penegakan (enforcement) untuk autentikasi (lihat [routing.md](routing.md)).
