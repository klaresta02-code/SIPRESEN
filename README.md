# SIPRESEN — Sistem Presensi & Keterlambatan Siswa (Multi-Sekolah, GitHub Pages + Supabase)

Versi **website statis (PWA)** dari SIPRESEN. Seluruh kode tampilan (HTML/CSS/JavaScript) di-hosting
gratis di **GitHub Pages**, sedangkan data (siswa, presensi, keterlambatan, akun) disimpan di
**Supabase** (database PostgreSQL). Tidak perlu PHP, MySQL, XAMPP, atau server sendiri — cukup
upload ke GitHub dan bagikan linknya; bisa dibuka dari HP, tablet, maupun laptop.

**Multi-sekolah:** satu link dan satu database untuk banyak sekolah. Setiap sekolah punya **Kode
Sekolah** sendiri dan datanya terpisah total — data sekolah A tidak pernah terlihat oleh sekolah B.
Halaman login punya isian **Kode Sekolah** di samping username & password.

**PWA:** website ini bisa di-*install* menjadi ikon aplikasi di HP/laptop (Add to Home Screen /
Install app), tampil layar penuh seperti aplikasi biasa.

Alamat website nantinya berbentuk:

```
https://USERNAME.github.io/NAMA-REPO/
```

---

## Isi Folder

```
sipresen-pages/
├── index.html               # Halaman utama (memuat Bootstrap, Supabase, app.js)
├── manifest.webmanifest     # Identitas aplikasi PWA (nama, ikon, warna)
├── sw.js                    # Service worker PWA (cache tampilan agar cepat & tahan sinyal lemah)
├── assets/
│   ├── style.css            # Tema tampilan
│   ├── config.js            # >>> URL & publishable/anon key Supabase Anda diisi di sini <<<
│   ├── app.js               # Seluruh logika aplikasi (SPA)
│   └── icons/
│       ├── icon-192.png             # Ikon aplikasi 192x192
│       ├── icon-512.png             # Ikon aplikasi 512x512
│       ├── icon-maskable-512.png    # Ikon maskable (Android adaptif)
│       └── apple-touch-icon.png     # Ikon untuk iPhone/iPad (180x180)
├── database/
│   └── supabase.sql         # Struktur tabel multi-sekolah + fungsi api() + data contoh (sekali jalan)
├── .nojekyll                # Agar GitHub Pages menyajikan file apa adanya
└── README.md
```

---

## Fitur

| Peran | Akses |
|-------|-------|
| **Admin** | Semua fitur: dashboard, input presensi, laporan, data keterlambatan, kartu barcode, data master (siswa, kelas, guru, mapel, jadwal, pengguna) |
| **Guru** | Dashboard jadwal hari ini, input presensi, laporan kehadiran |
| **Guru Piket** | Dashboard + daftar terlambat hari ini, catat keterlambatan (scan barcode lewat kamera / scanner USB / manual), kelola catatan keterlambatannya sendiri, input presensi, laporan |
| **Guru BK** | Dashboard pembinaan (siswa terlambat ≥ 3 kali beserta nomor HP orang tua), pantau data keterlambatan, laporan |

Fitur utama:

- **Multi-sekolah dalam 1 database** — login memakai **Kode Sekolah** + username + password; semua
  data (siswa, presensi, keterlambatan, akun, jadwal, dll.) dikelompokkan per sekolah dan tidak bisa
  diakses lintas sekolah.
- **PWA bisa di-install** — buka di HP lalu "Install app / Tambahkan ke layar utama"; ikon SIPRESEN
  muncul seperti aplikasi. Tampilan dasar tetap bisa dibuka walau sinyal lemah (data tetap butuh internet).
- Login multi-peran; sesi tersimpan di browser dan token disimpan di database.
- Dashboard adaptif sesuai peran.
- Input presensi per jadwal (Hadir / Izin / Sakit / Alpa), tombol "Tandai Semua Hadir", tanggal masa depan ditolak.
- Laporan kehadiran dengan filter kelas & rentang tanggal, daftar siswa Alpa ≥ 2, daftar siswa tidak hadir, tombol cetak.
- Catat keterlambatan via scan barcode kartu siswa (format `NISN|Nama`) dengan kamera atau scanner USB, input manual, pencegahan catatan ganda di hari yang sama.
- Kartu barcode siswa siap cetak.
- Data master dengan pencarian, filter, dan konfirmasi hapus.

---

## Akun Demo (dari data contoh di `database/supabase.sql`)

Data contoh milik satu sekolah demo: **Kode Sekolah `DEMO`** — nama sekolah *SMA Negeri 1 Contoh*.

| Kode Sekolah | Username | Password | Peran |
|--------------|----------|----------|-------|
| `DEMO` | `admin` | `admin123` | Admin |
| `DEMO` | `guru` | `guru123` | Guru |
| `DEMO` | `piket` | `piket123` | Guru Piket |
| `DEMO` | `bk` | `bk123` | Guru BK |

> **Penting:** ganti semua password demo melalui menu **Pengguna** (atau hapus akun demo lalu buat
> akun baru) sebelum website dipakai sungguhan. Kotak akun demo di halaman login hanya tampil
> saat `APP_ENV` di `assets/config.js` bernilai `'local'`; biarkan `'production'` saat online.

---

## Langkah 1 — Siapkan Database di Supabase

Cukup sekali, ±5 menit.

1. Buka <https://supabase.com> lalu daftar/masuk (bisa dengan akun GitHub). Pilih paket **Free**.
2. Klik **New project**:
   - **Project name**: misalnya `sipresen`
   - **Database Password**: buat password kuat (hanya untuk admin database, bukan untuk login aplikasi)
   - **Region**: pilih yang terdekat, misalnya `Southeast Asia (Singapore)`
   - Klik **Create new project**, lalu tunggu ±2 menit sampai project siap.
3. Di menu kiri, buka **SQL Editor** → klik **New query**.
4. Buka file `database/supabase.sql` dengan Notepad/editor teks, salin **seluruh isinya**, tempel ke
   query tersebut, lalu klik **Run** (atau `Ctrl+Enter`). Pastikan muncul pesan *Success*.
   Ini membuat semua tabel versi multi-sekolah, fungsi `api()`, sekolah demo `DEMO`, dan data
   contoh (siswa, kelas, guru, jadwal, akun demo).

   > ⚠ **PERHATIAN:** menjalankan `database/supabase.sql` **MENGHAPUS semua tabel & data lama** lalu
   > membuat ulang dari nol. Jika website Anda sudah berisi data sungguhan, **jangan** jalankan ulang
   > file ini — hubungi pengembang untuk migrasi. Aman dijalankan bila isinya masih data demo.

5. Buka **Project Settings** (ikon gerigi di kiri bawah) → **API** / **API Keys**. Salin dua nilai:
   - **Project URL** → contoh `https://abcdefghijklm.supabase.co` (tulis tanpa `/rest/v1/`)
   - **anon public** key (di bagian *Project API keys*). Di Supabase versi baru, nilainya ada di
     menu **API Keys** dengan nama **Publishable key** (diawali `sb_publishable_...`) — itulah
     pengganti anon key dan aman dipakai di browser.

> Jangan pernah memakai/menaruh **service_role** key / **Secret keys** (`sb_secret_...`) di file
> mana pun yang diupload ke GitHub.

---

## Langkah 2 — Isi `assets/config.js`

Buka `assets/config.js` lalu ganti dua nilai berikut dengan milik project Supabase Anda:

```js
window.SIPRESEN_CONFIG = {
  SUPABASE_URL: 'https://abcdefghijklm.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',   // anon public / publishable key
  APP_ENV: 'production'                  // 'local' hanya saat uji coba
};
```

Simpan file. Anon key memang aman tampil di kode publik: keamanan data dijaga oleh Row Level
Security + fungsi `api()` di database (semua akses lewat pemeriksaan token, peran, dan sekolah).

---

## Langkah 3 — Upload ke GitHub

1. Buka <https://github.com> → tombol **+** (kanan atas) → **New repository**.
2. Isi **Repository name**, misalnya `sipresen`. Pilih **Public** (GitHub Pages gratis untuk repo
   publik), lalu klik **Create repository**.
3. Pada halaman repository baru, klik link **uploading an existing file**.
4. Ekstrak file zip `sipresen-github-pages-....zip`. Lalu tarik (drag & drop) **isi folder
   `sipresen-pages`** ke halaman upload — yaitu:
   - `index.html`
   - `manifest.webmanifest`
   - `sw.js`
   - folder `assets` (berisi `app.js`, `config.js`, `style.css`, dan folder `icons`)
   - folder `database` (berisi `supabase.sql`)
   - `README.md`

   **Penting:** `index.html` harus berada di root repository (bukan di dalam subfolder).
5. Pastikan file `.nojekyll` ikut terunggah. Jika tidak terlihat (file tersembunyi), buat lewat
   tombol **Add file → Create new file**, isi nama file `.nojekyll` (kosongkan isinya), lalu
   **Commit changes**.
6. Klik tombol hijau **Commit changes**.

Jika repository sudah ada dan hanya memperbarui ke versi multi-sekolah/PWA: unggah file yang
berubah (`index.html`, `manifest.webmanifest`, `sw.js`, `assets/app.js`, `assets/icons/*`,
`database/supabase.sql`, `README.md`) dengan **Add file → Upload files**, biarkan
`assets/config.js` apa adanya, lalu **Commit changes**.

---

## Langkah 4 — Aktifkan GitHub Pages

1. Di halaman repository, buka **Settings** → menu **Pages**.
2. Pada **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main`, folder `/ (root)` → klik **Save**
3. Tunggu 1–3 menit lalu muat ulang halaman tersebut sampai muncul tulisan
   *"Your site is live at https://USERNAME.github.io/sipresen/"*.
4. Buka link tersebut dan login dengan Kode Sekolah `DEMO` + akun demo (misalnya `admin` / `admin123`).

Setiap kali Anda mengubah file di GitHub (misalnya mengganti `assets/config.js`), commit
perubahannya lalu tunggu 1–2 menit agar website terbarui. Jika tampilan masih versi lama, tekan
**Ctrl+Shift+R** (hard refresh).

---

## Menambah Sekolah Baru

Sekolah **tidak** mendaftar sendiri dari website (tidak ada pendaftaran publik). Pemilik sistem
menambahkan sekolah baru lewat **Supabase → SQL Editor → New query**, lalu klik **Run**. Ganti
contoh nilai di bawah sesuai sekolah:

```sql
-- 1) Buat sekolah baru (kode sekolah: huruf besar/angka/tanda hubung, 2-20 karakter)
insert into sekolah (kode, nama_sekolah, alamat)
values ('SMAN1BDL', 'SMA Negeri 1 Bandar Lampung', 'Jl. Contoh No. 1, Bandar Lampung');

-- 2) Buat akun admin pertama untuk sekolah itu
insert into pengguna (id_sekolah, username, password_hash, nama, role)
select id_sekolah,
       'admin',
       extensions.crypt('GantiPasswordKuat123', extensions.gen_salt('bf', 10)),
       'Admin SMAN 1 Bandar Lampung',
       'admin'
from sekolah
where kode = 'SMAN1BDL';
```

Setelah itu admin sekolah tersebut login di website dengan:
- **Kode Sekolah**: `SMAN1BDL`
- **Username**: `admin`
- **Password**: `GantiPasswordKuat123` (ganti sesuai contoh di atas)

Admin lalu mengisi sendiri data sekolahnya lewat menu **Data Kelas, Data Guru, Mata Pelajaran,
Data Siswa, Jadwal Pelajaran, dan Pengguna** (membuat akun guru/piket/bk). Data antar
sekolah tidak saling terlihat walaupun nama kelas, NISN, NIP, atau username-nya sama.

Tips: kode sekolah sebaiknya singkat dan mudah diingat (misalnya singkatan nama sekolah + kota).
Kode sekolah selalu otomatis diubah ke huruf besar saat login.

---

## Install sebagai Aplikasi (PWA)

Website harus dibuka **online minimal sekali** agar aplikasi tersimpan di perangkat.

**Android (Chrome):**
1. Buka link SIPRESEN di Chrome.
2. Ketuk menu **⋮** (kanan atas) → **Install app** / **Tambahkan ke layar utama**.
3. Ketuk **Install**; ikon SIPRESEN muncul di layar utama dan bisa dibuka seperti aplikasi biasa.

**iPhone / iPad (Safari):**
1. Buka link SIPRESEN di Safari.
2. Ketuk tombol **Bagikan** (ikon kotak dengan panah ke atas) → **Add to Home Screen** / **Tambah ke Layar Utama**.
3. Ketuk **Add**; ikon SIPRESEN muncul di layar utama.

**Laptop/komputer (Chrome/Edge):** klik ikon *install* di ujung kanan address bar, atau menu **⋮**
→ **Install SIPRESEN**.

Catatan: data presensi/keterlambatan tetap diambil dari internet (Supabase); yang di-cache hanya
tampilan aplikasi. Jika ada pembaruan aplikasi, tutup lalu buka lagi aplikasinya (atau refresh)
agar versi terbaru termuat.

---

## Catatan Keamanan

- Selalu set `APP_ENV: 'production'` di `assets/config.js` saat website online.
- Ganti password akun demo atau buat akun baru dengan password kuat lewat menu **Pengguna**.
- Hanya **anon public / publishable** key yang boleh ada di `assets/config.js`. Jangan pernah menaruh key lain.
- **Menjalankan ulang `database/supabase.sql` akan MENGHAPUS semua tabel dan data** (termasuk sekolah
  lain yang sudah ditambahkan) lalu mengisi ulang dengan data contoh. Jangan jalankan ulang setelah
  dipakai sungguhan. Untuk menambah sekolah gunakan cuplikan SQL di atas, bukan menjalankan ulang file.
- Setiap sekolah hanya bisa melihat datanya sendiri; jangan bagikan password admin sekolah ke pihak lain.
- Backup database secara berkala melalui dashboard Supabase (menu **Database** → **Backups**).

---

## Pemecahan Masalah

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Muncul pesan "Aplikasi belum terhubung ke database Supabase..." | `assets/config.js` belum diisi (masih `GANTI_DENGAN_...`). Isi URL & anon key lalu commit/push ulang. |
| Muncul pesan "Fungsi api() belum ada di database..." | File `database/supabase.sql` belum dijalankan di SQL Editor Supabase. |
| Login ditolak: "Kode sekolah tidak ditemukan..." | Periksa Kode Sekolah (contoh data demo: `DEMO`). Pastikan database sudah dijalankan ulang dengan `supabase.sql` versi multi-sekolah. |
| Login ditolak: "Username atau password salah..." | Akun terdaftar di sekolah lain, atau password salah. Username hanya berlaku di sekolahnya masing-masing. |
| Halaman 404 di github.io | Pastikan `index.html` ada di root repo, **Settings → Pages** sudah diset `main` / `/ (root)`, dan tunggu beberapa menit. |
| Halaman putih / tampilan polos | Periksa koneksi internet (Bootstrap & ikon dimuat dari CDN), lalu muat ulang (Ctrl+F5). |
| Tampilan masih versi lama setelah update | Tekan **Ctrl+Shift+R**; jika memakai aplikasi yang di-install, tutup lalu buka lagi. |
| "Sesi berakhir. Silakan login kembali." | Token sesi kedaluwarsa atau database di-reset. Cukup login lagi. |
| Tombol Install app tidak muncul | Pastikan dibuka lewat HTTPS (GitHub Pages sudah HTTPS) di Chrome/Edge Android/desktop, atau gunakan menu browser "Add to Home Screen" / "Tambahkan ke layar utama". |
| Kamera tidak bisa dibuka saat scan | Izinkan akses kamera di browser. Website GitHub Pages sudah HTTPS sehingga kamera bisa dipakai; sebagai alternatif gunakan scanner USB atau input manual. |
| Scan kartu tidak terbaca | Pastikan kartu dicetak dari menu **Kartu Barcode** (isi QR `NISN|Nama`). Scanner USB harus mengirim Enter di akhir. |

---

## Uji Coba di Komputer Sendiri (opsional)

Karena berupa file statis, Anda bisa mengujinya tanpa GitHub: buka folder `sipresen-pages`
dengan web server sederhana (misalnya `python -m http.server 8000`), lalu buka
`http://localhost:8000`. Set `APP_ENV: 'local'` sementara bila ingin melihat kotak akun demo di
halaman login.
