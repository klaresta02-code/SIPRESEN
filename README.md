# SIPRESEN — Sistem Presensi & Keterlambatan Siswa (GitHub Pages + Supabase)

Versi **website statis** dari SIPRESEN. Seluruh kode tampilan (HTML/CSS/JavaScript) di-hosting
gratis di **GitHub Pages**, sedangkan data (siswa, presensi, keterlambatan, akun) disimpan di
**Supabase** (database PostgreSQL). Tidak perlu PHP, MySQL, XAMPP, atau server sendiri — cukup
upload ke GitHub dan bagikan linknya; bisa dibuka dari HP, tablet, maupun laptop.

Alamat website nantinya berbentuk:

```
https://USERNAME.github.io/NAMA-REPO/
```

---

## Isi Folder

```
sipresen-pages/
├── index.html               # Halaman utama (memuat Bootstrap, Supabase, app.js)
├── assets/
│   ├── style.css            # Tema tampilan
│   ├── config.js            # >>> URL & anon key Supabase Anda diisi di sini <<<
│   └── app.js               # Seluruh logika aplikasi (SPA)
├── database/
│   └── supabase.sql         # Struktur tabel + fungsi api() + data contoh (sekali jalan)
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

- Login multi-peran; sesi tersimpan di browser dan token disimpan di database.
- Dashboard adaptif sesuai peran.
- Input presensi per jadwal (Hadir / Izin / Sakit / Alpa), tombol "Tandai Semua Hadir", tanggal masa depan ditolak.
- Laporan kehadiran dengan filter kelas & rentang tanggal, daftar siswa Alpa ≥ 2, daftar siswa tidak hadir, tombol cetak.
- Catat keterlambatan via scan barcode kartu siswa (format `NISN|Nama`) dengan kamera atau scanner USB, input manual, pencegahan catatan ganda di hari yang sama.
- Kartu barcode siswa siap cetak.
- Data master dengan pencarian, filter, dan konfirmasi hapus.

---

## Akun Demo (dari data contoh di `database/supabase.sql`)

| Username | Password | Peran |
|----------|----------|-------|
| `admin` | `admin123` | Admin |
| `guru` | `guru123` | Guru |
| `piket` | `piket123` | Guru Piket |
| `bk` | `bk123` | Guru BK |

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
   Ini membuat semua tabel, fungsi `api()`, dan data contoh (siswa, kelas, guru, jadwal, akun demo).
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
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',   // anon public key
  APP_ENV: 'production'                  // 'local' hanya saat uji coba
};
```

Simpan file. Anon key memang aman tampil di kode publik: keamanan data dijaga oleh Row Level
Security + fungsi `api()` di database (semua akses lewat pemeriksaan token & peran).

---

## Langkah 3 — Upload ke GitHub

1. Buka <https://github.com> → tombol **+** (kanan atas) → **New repository**.
2. Isi **Repository name**, misalnya `sipresen`. Pilih **Public** (GitHub Pages gratis untuk repo
   publik), lalu klik **Create repository**.
3. Pada halaman repository baru, klik link **uploading an existing file**.
4. Ekstrak file zip `sipresen-github-pages-....zip`. Lalu tarik (drag & drop) **isi folder
   `sipresen-pages`** ke halaman upload — yaitu:
   - `index.html`
   - folder `assets` (berisi `app.js`, `config.js`, `style.css`)
   - folder `database` (berisi `supabase.sql`)
   - `README.md`

   **Penting:** `index.html` harus berada di root repository (bukan di dalam subfolder).
5. Pastikan file `.nojekyll` ikut terunggah. Jika tidak terlihat (file tersembunyi), buat lewat
   tombol **Add file → Create new file**, isi nama file `.nojekyll` (kosongkan isinya), lalu
   **Commit changes**.
6. Klik tombol hijau **Commit changes**.

---

## Langkah 4 — Aktifkan GitHub Pages

1. Di halaman repository, buka **Settings** → menu **Pages**.
2. Pada **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main`, folder `/ (root)` → klik **Save**
3. Tunggu 1–3 menit lalu muat ulang halaman tersebut sampai muncul tulisan
   *"Your site is live at https://USERNAME.github.io/sipresen/"*.
4. Buka link tersebut dan login dengan akun demo (misalnya `admin` / `admin123`).

Setiap kali Anda mengubah file di GitHub (misalnya mengganti `assets/config.js`), commit
perubahannya lalu tunggu 1–2 menit agar website terbarui.

---

## Catatan Keamanan

- Selalu set `APP_ENV: 'production'` di `assets/config.js` saat website online.
- Ganti password akun demo atau buat akun baru dengan password kuat lewat menu **Pengguna**.
- Hanya **anon public** key yang boleh ada di `assets/config.js`. Jangan pernah menaruh key lain.
- **Menjalankan ulang `database/supabase.sql` akan MENGHAPUS semua tabel dan data** lalu mengisi
  ulang dengan data contoh. Jangan jalankan ulang setelah dipakai sungguhan.
- Backup database secara berkala melalui dashboard Supabase (menu **Database** → **Backups**).

---

## Pemecahan Masalah

| Gejala | Penyebab & solusi |
|--------|-------------------|
| Muncul pesan "Aplikasi belum terhubung ke database Supabase..." | `assets/config.js` belum diisi (masih `GANTI_DENGAN_...`). Isi URL & anon key lalu commit/push ulang. |
| Muncul pesan "Fungsi api() belum ada di database..." | File `database/supabase.sql` belum dijalankan di SQL Editor Supabase. |
| Halaman 404 di github.io | Pastikan `index.html` ada di root repo, **Settings → Pages** sudah diset `main` / `/ (root)`, dan tunggu beberapa menit. |
| Halaman putih / tampilan polos | Periksa koneksi internet (Bootstrap & ikon dimuat dari CDN), lalu muat ulang (Ctrl+F5). |
| "Sesi berakhir. Silakan login kembali." | Token sesi kedaluwarsa atau database di-reset. Cukup login lagi. |
| Kamera tidak bisa dibuka saat scan | Izinkan akses kamera di browser. Website GitHub Pages sudah HTTPS sehingga kamera bisa dipakai; sebagai alternatif gunakan scanner USB atau input manual. |
| Scan kartu tidak terbaca | Pastikan kartu dicetak dari menu **Kartu Barcode** (isi QR `NISN|Nama`). Scanner USB harus mengirim Enter di akhir. |

---

## Uji Coba di Komputer Sendiri (opsional)

Karena berupa file statis, Anda bisa mengujinya tanpa GitHub: buka folder `sipresen-pages`
dengan web server sederhana (misalnya `python -m http.server 8000`), lalu buka
`http://localhost:8000`. Set `APP_ENV: 'local'` sementara bila ingin melihat kotak akun demo di
halaman login.
