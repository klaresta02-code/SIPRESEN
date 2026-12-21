-- ============================================================
-- SIPRESEN untuk Supabase (PostgreSQL)
-- Sistem Presensi & Keterlambatan Siswa - backend untuk versi GitHub Pages
--
-- Cara pakai (sekali saja):
--   1. Buka project Supabase Anda > SQL Editor > New query.
--   2. Salin SELURUH isi file ini, tempel, lalu klik Run.
--   3. Salin Project URL dan anon public key ke assets/config.js.
--
-- Keamanan:
--   - Semua tabel memakai Row Level Security TANPA policy, sehingga akses
--     langsung dari browser (anon key) tidak bisa membaca/menulis tabel.
--   - Satu-satunya pintu masuk adalah fungsi public.api() (SECURITY DEFINER)
--     yang memeriksa token sesi dan peran pengguna di dalam database.
--   - Password disimpan sebagai hash bcrypt (pgcrypto).
--
-- PERINGATAN: menjalankan ulang file ini akan MENGHAPUS lalu membuat ulang
-- semua tabel dan data contoh.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

drop schema if exists app cascade;
drop function if exists public.api(text, text, jsonb);
drop table if exists sesi, keterlambatan, presensi, jadwal, siswa, pengguna, mata_pelajaran, guru, kelas cascade;

-- ============================================================
-- STRUKTUR TABEL
-- ============================================================
create table kelas (
  id_kelas     int generated always as identity primary key,
  nama_kelas   varchar(20) not null unique,
  tingkat      varchar(3) not null check (tingkat in ('X', 'XI', 'XII')),
  tahun_ajaran varchar(9) not null
);

create table guru (
  id_guru   int generated always as identity primary key,
  nip       varchar(18) not null unique,
  nama_guru varchar(120) not null,
  no_hp     varchar(15)
);

create table mata_pelajaran (
  id_mapel   int generated always as identity primary key,
  nama_mapel varchar(60) not null unique
);

create table siswa (
  id_siswa      int generated always as identity primary key,
  nisn          varchar(10) not null unique,
  nama_siswa    varchar(100) not null,
  jenis_kelamin varchar(1) not null check (jenis_kelamin in ('L', 'P')),
  tanggal_lahir date not null,
  alamat        varchar(150),
  no_hp_ortu    varchar(15),
  id_kelas      int not null references kelas (id_kelas) on update cascade on delete restrict
);
create index idx_siswa_kelas on siswa (id_kelas);

create table jadwal (
  id_jadwal   int generated always as identity primary key,
  id_kelas    int not null references kelas (id_kelas) on update cascade on delete restrict,
  id_mapel    int not null references mata_pelajaran (id_mapel) on update cascade on delete restrict,
  id_guru     int not null references guru (id_guru) on update cascade on delete restrict,
  hari        varchar(6) not null check (hari in ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu')),
  jam_mulai   time not null,
  jam_selesai time not null
);
create index idx_jadwal_kelas on jadwal (id_kelas);
create index idx_jadwal_mapel on jadwal (id_mapel);
create index idx_jadwal_guru on jadwal (id_guru);

create table presensi (
  id_presensi int generated always as identity primary key,
  id_siswa    int not null references siswa (id_siswa) on update cascade on delete cascade,
  id_jadwal   int not null references jadwal (id_jadwal) on update cascade on delete cascade,
  tanggal     date not null,
  status      varchar(6) not null default 'Hadir' check (status in ('Hadir', 'Izin', 'Sakit', 'Alpa')),
  keterangan  varchar(150),
  unique (id_siswa, id_jadwal, tanggal)
);
create index idx_presensi_tanggal on presensi (tanggal);

create table keterlambatan (
  id_terlambat int generated always as identity primary key,
  id_siswa     int not null references siswa (id_siswa) on update cascade on delete restrict,
  id_guru      int not null references guru (id_guru) on update cascade on delete restrict,
  tanggal      date not null,
  jam          time not null,
  alasan       varchar(50)
);
create index idx_terlambat_siswa on keterlambatan (id_siswa);
create index idx_terlambat_guru on keterlambatan (id_guru);
create index idx_terlambat_tanggal on keterlambatan (tanggal);

create table pengguna (
  id_pengguna   int generated always as identity primary key,
  username      varchar(30) not null unique,
  password_hash varchar(255) not null,
  nama          varchar(100) not null,
  role          varchar(12) not null default 'guru' check (role in ('admin', 'guru', 'guru_piket', 'guru_bk')),
  id_guru       int references guru (id_guru) on update cascade on delete set null
);

create table sesi (
  token       varchar(64) primary key,
  id_pengguna int not null references pengguna (id_pengguna) on delete cascade,
  kedaluwarsa timestamptz not null
);

-- ============================================================
-- ROW LEVEL SECURITY: tutup semua akses langsung dari API publik
-- ============================================================
alter table kelas          enable row level security;
alter table guru           enable row level security;
alter table mata_pelajaran enable row level security;
alter table siswa          enable row level security;
alter table jadwal         enable row level security;
alter table presensi       enable row level security;
alter table keterlambatan  enable row level security;
alter table pengguna       enable row level security;
alter table sesi           enable row level security;

-- ============================================================
-- DATA CONTOH
-- ============================================================
insert into kelas (id_kelas, nama_kelas, tingkat, tahun_ajaran) overriding system value values
(1,  'X IPA 1',   'X',   '2026/2027'),
(2,  'X IPA 2',   'X',   '2026/2027'),
(3,  'X IPS 1',   'X',   '2026/2027'),
(4,  'X IPS 2',   'X',   '2026/2027'),
(5,  'XI IPA 1',  'XI',  '2026/2027'),
(6,  'XI IPA 2',  'XI',  '2026/2027'),
(7,  'XI IPS 1',  'XI',  '2026/2027'),
(8,  'XI IPS 2',  'XI',  '2026/2027'),
(9,  'XII IPA 1', 'XII', '2026/2027'),
(10, 'XII IPS 1', 'XII', '2026/2027');

insert into guru (id_guru, nip, nama_guru, no_hp) overriding system value values
(1,  '198503122010011001', 'Budi Santoso, S.Pd.',  '081234500001'),
(2,  '198706152011012002', 'Siti Aminah, S.Pd.',   '081234500002'),
(3,  '197912202005011003', 'Agus Prasetyo, M.Pd.', '081234500003'),
(4,  '199001252015022001', 'Dewi Lestari, S.Si.',  '081234500004'),
(5,  '198208102008011004', 'Rahmat Hidayat, S.Pd.', '081234500005'),
(6,  '198811302012012003', 'Nur Fadilah, S.Pd.',  '081234500006'),
(7,  '198405052009011005', 'Hendra Wijaya, M.Si.', '081234500007'),
(8,  '199203182017022002', 'Putri Maharani, S.Pd.', '081234500008'),
(9,  '198009142006041006', 'Yusuf Ramadhan, S.Kom.', '081234500009'),
(10, '199106222016022003', 'Lina Marlina, S.Pd.',  '081234500010');

insert into mata_pelajaran (id_mapel, nama_mapel) overriding system value values
(1, 'Matematika'), (2, 'Bahasa Indonesia'), (3, 'Bahasa Inggris'), (4, 'Fisika'), (5, 'Kimia'),
(6, 'Biologi'), (7, 'Sejarah'), (8, 'Ekonomi'), (9, 'Informatika'), (10, 'Pendidikan Pancasila');

insert into siswa (id_siswa, nisn, nama_siswa, jenis_kelamin, tanggal_lahir, alamat, no_hp_ortu, id_kelas) overriding system value values
(1,  '20260001', 'Ahmad Fauzi',         'L', '2010-01-01', 'Jl. Contoh No. 1, Bandar Lampung',  '081234567001', 1),
(2,  '20260002', 'Aulia Rahma',         'P', '2010-02-04', 'Jl. Contoh No. 2, Bandar Lampung',  '081234567002', 1),
(3,  '20260003', 'Bagas Pratama',       'L', '2010-03-07', 'Jl. Contoh No. 3, Bandar Lampung',  '081234567003', 1),
(4,  '20260004', 'Cindy Permata',       'P', '2010-04-10', 'Jl. Contoh No. 4, Bandar Lampung',  '081234567004', 2),
(5,  '20260005', 'Dimas Saputra',       'L', '2010-05-13', 'Jl. Contoh No. 5, Bandar Lampung',  '081234567005', 2),
(6,  '20260006', 'Eka Putri',           'P', '2010-06-16', 'Jl. Contoh No. 6, Bandar Lampung',  '081234567006', 2),
(7,  '20260007', 'Fajar Nugroho',       'L', '2010-07-19', 'Jl. Contoh No. 7, Bandar Lampung',  '081234567007', 3),
(8,  '20260008', 'Gita Savitri',        'P', '2010-08-22', 'Jl. Contoh No. 8, Bandar Lampung',  '081234567008', 3),
(9,  '20260009', 'Hafiz Maulana',       'L', '2010-09-25', 'Jl. Contoh No. 9, Bandar Lampung',  '081234567009', 3),
(10, '20260010', 'Intan Sari',          'P', '2010-10-01', 'Jl. Contoh No. 10, Bandar Lampung', '081234567010', 4),
(11, '20260011', 'Joko Susilo',         'L', '2010-11-04', 'Jl. Contoh No. 11, Bandar Lampung', '081234567011', 4),
(12, '20260012', 'Kiki Amalia',         'P', '2010-12-07', 'Jl. Contoh No. 12, Bandar Lampung', '081234567012', 4),
(13, '20260013', 'Lutfi Hakim',         'L', '2009-01-10', 'Jl. Contoh No. 13, Bandar Lampung', '081234567013', 5),
(14, '20260014', 'Maya Anggraini',      'P', '2009-02-13', 'Jl. Contoh No. 14, Bandar Lampung', '081234567014', 5),
(15, '20260015', 'Naufal Rizki',        'L', '2009-03-16', 'Jl. Contoh No. 15, Bandar Lampung', '081234567015', 5),
(16, '20260016', 'Olivia Natasya',      'P', '2009-04-19', 'Jl. Contoh No. 16, Bandar Lampung', '081234567016', 6),
(17, '20260017', 'Putra Wibowo',        'L', '2009-05-22', 'Jl. Contoh No. 17, Bandar Lampung', '081234567017', 6),
(18, '20260018', 'Qonita Azzahra',      'P', '2009-06-25', 'Jl. Contoh No. 18, Bandar Lampung', '081234567018', 6),
(19, '20260019', 'Rizky Ramadhan',      'L', '2009-07-01', 'Jl. Contoh No. 19, Bandar Lampung', '081234567019', 7),
(20, '20260020', 'Salsabila Nur',       'P', '2009-08-04', 'Jl. Contoh No. 20, Bandar Lampung', '081234567020', 7),
(21, '20260021', 'Taufik Hidayat',      'L', '2009-09-07', 'Jl. Contoh No. 21, Bandar Lampung', '081234567021', 7),
(22, '20260022', 'Umi Kalsum',          'P', '2009-10-10', 'Jl. Contoh No. 22, Bandar Lampung', '081234567022', 8),
(23, '20260023', 'Vino Ardiansyah',     'L', '2009-11-13', 'Jl. Contoh No. 23, Bandar Lampung', '081234567023', 8),
(24, '20260024', 'Wulan Dari',          'P', '2009-12-16', 'Jl. Contoh No. 24, Bandar Lampung', '081234567024', 8),
(25, '20260025', 'Xavier Pratama',      'L', '2008-01-19', 'Jl. Contoh No. 25, Bandar Lampung', '081234567025', 9),
(26, '20260026', 'Yuni Astuti',         'P', '2008-02-22', 'Jl. Contoh No. 26, Bandar Lampung', '081234567026', 9),
(27, '20260027', 'Zaki Fadhlurrahman',  'L', '2008-03-25', 'Jl. Contoh No. 27, Bandar Lampung', '081234567027', 9),
(28, '20260028', 'Anisa Fitriani',      'P', '2008-04-01', 'Jl. Contoh No. 28, Bandar Lampung', '081234567028', 10),
(29, '20260029', 'Bayu Setiawan',       'L', '2008-05-04', 'Jl. Contoh No. 29, Bandar Lampung', '081234567029', 10),
(30, '20260030', 'Citra Dewi',          'P', '2008-06-07', 'Jl. Contoh No. 30, Bandar Lampung', '081234567030', 10);

insert into jadwal (id_jadwal, id_kelas, id_mapel, id_guru, hari, jam_mulai, jam_selesai) overriding system value values
(1,  1,  1,  1,  'Senin',  '07:30', '09:00'),
(2,  1,  2,  2,  'Selasa', '07:30', '09:00'),
(3,  2,  3,  3,  'Rabu',   '07:30', '09:00'),
(4,  2,  4,  4,  'Kamis',  '07:30', '09:00'),
(5,  3,  5,  5,  'Jumat',  '07:30', '09:00'),
(6,  3,  6,  6,  'Senin',  '09:15', '10:45'),
(7,  4,  7,  7,  'Selasa', '09:15', '10:45'),
(8,  4,  8,  8,  'Rabu',   '09:15', '10:45'),
(9,  5,  9,  9,  'Kamis',  '09:15', '10:45'),
(10, 5,  10, 10, 'Jumat',  '09:15', '10:45'),
(11, 6,  1,  1,  'Senin',  '11:00', '12:30'),
(12, 6,  2,  2,  'Selasa', '11:00', '12:30'),
(13, 7,  3,  3,  'Rabu',   '11:00', '12:30'),
(14, 7,  4,  4,  'Kamis',  '11:00', '12:30'),
(15, 8,  5,  5,  'Jumat',  '11:00', '12:30'),
(16, 8,  6,  6,  'Senin',  '13:00', '14:30'),
(17, 9,  7,  7,  'Selasa', '13:00', '14:30'),
(18, 9,  8,  8,  'Rabu',   '13:00', '14:30'),
(19, 10, 9,  9,  'Kamis',  '13:00', '14:30'),
(20, 10, 10, 10, 'Jumat',  '13:00', '14:30');

insert into presensi (id_siswa, id_jadwal, tanggal, status, keterangan) values
(1, 1, '2026-11-02', 'Hadir', NULL),
(2, 1, '2026-11-02', 'Hadir', NULL),
(3, 1, '2026-11-02', 'Hadir', NULL),
(1, 1, '2026-11-09', 'Sakit', 'Demam'),
(2, 1, '2026-11-09', 'Sakit', 'Surat dokter'),
(3, 1, '2026-11-09', 'Hadir', NULL),
(1, 2, '2026-11-03', 'Hadir', NULL),
(2, 2, '2026-11-03', 'Hadir', NULL),
(3, 2, '2026-11-03', 'Izin', 'Acara keluarga'),
(1, 2, '2026-11-10', 'Hadir', NULL),
(2, 2, '2026-11-10', 'Hadir', NULL),
(3, 2, '2026-11-10', 'Hadir', NULL),
(4, 3, '2026-11-04', 'Hadir', NULL),
(5, 3, '2026-11-04', 'Hadir', NULL),
(6, 3, '2026-11-04', 'Izin', 'Acara keluarga'),
(4, 3, '2026-11-11', 'Hadir', NULL),
(5, 3, '2026-11-11', 'Sakit', 'Flu dan batuk'),
(6, 3, '2026-11-11', 'Hadir', NULL),
(4, 4, '2026-11-05', 'Hadir', NULL),
(5, 4, '2026-11-05', 'Hadir', NULL),
(6, 4, '2026-11-05', 'Alpa', 'Tanpa keterangan'),
(4, 4, '2026-11-12', 'Izin', 'Izin tertulis orang tua'),
(5, 4, '2026-11-12', 'Hadir', NULL),
(6, 4, '2026-11-12', 'Hadir', NULL),
(7, 5, '2026-11-06', 'Hadir', NULL),
(8, 5, '2026-11-06', 'Hadir', NULL),
(9, 5, '2026-11-06', 'Hadir', NULL),
(7, 5, '2026-11-13', 'Hadir', NULL),
(8, 5, '2026-11-13', 'Sakit', 'Surat dokter'),
(9, 5, '2026-11-13', 'Hadir', NULL),
(7, 6, '2026-11-02', 'Hadir', NULL),
(8, 6, '2026-11-02', 'Izin', 'Acara keluarga'),
(9, 6, '2026-11-02', 'Hadir', NULL),
(7, 6, '2026-11-09', 'Hadir', NULL),
(8, 6, '2026-11-09', 'Hadir', NULL),
(9, 6, '2026-11-09', 'Hadir', NULL),
(10, 7, '2026-11-03', 'Hadir', NULL),
(11, 7, '2026-11-03', 'Hadir', NULL),
(12, 7, '2026-11-03', 'Hadir', NULL),
(10, 7, '2026-11-10', 'Hadir', NULL),
(11, 7, '2026-11-10', 'Hadir', NULL),
(12, 7, '2026-11-10', 'Hadir', NULL),
(10, 8, '2026-11-04', 'Sakit', 'Flu dan batuk'),
(11, 8, '2026-11-04', 'Izin', 'Izin tertulis orang tua'),
(12, 8, '2026-11-04', 'Sakit', 'Flu dan batuk'),
(10, 8, '2026-11-11', 'Hadir', NULL),
(11, 8, '2026-11-11', 'Izin', 'Izin tertulis orang tua'),
(12, 8, '2026-11-11', 'Hadir', NULL),
(13, 9, '2026-11-05', 'Hadir', NULL),
(14, 9, '2026-11-05', 'Hadir', NULL),
(15, 9, '2026-11-05', 'Hadir', NULL),
(13, 9, '2026-11-12', 'Sakit', 'Demam'),
(14, 9, '2026-11-12', 'Hadir', NULL),
(15, 9, '2026-11-12', 'Hadir', NULL),
(13, 10, '2026-11-06', 'Hadir', NULL),
(14, 10, '2026-11-06', 'Sakit', 'Demam'),
(15, 10, '2026-11-06', 'Hadir', NULL),
(13, 10, '2026-11-13', 'Hadir', NULL),
(14, 10, '2026-11-13', 'Hadir', NULL),
(15, 10, '2026-11-13', 'Sakit', 'Surat dokter'),
(16, 11, '2026-11-02', 'Hadir', NULL),
(17, 11, '2026-11-02', 'Hadir', NULL),
(18, 11, '2026-11-02', 'Alpa', 'Tanpa keterangan'),
(16, 11, '2026-11-09', 'Izin', 'Acara keluarga'),
(17, 11, '2026-11-09', 'Hadir', NULL),
(18, 11, '2026-11-09', 'Hadir', NULL),
(16, 12, '2026-11-03', 'Hadir', NULL),
(17, 12, '2026-11-03', 'Hadir', NULL),
(18, 12, '2026-11-03', 'Hadir', NULL),
(16, 12, '2026-11-10', 'Hadir', NULL),
(17, 12, '2026-11-10', 'Hadir', NULL),
(18, 12, '2026-11-10', 'Hadir', NULL),
(19, 13, '2026-11-04', 'Hadir', NULL),
(20, 13, '2026-11-04', 'Sakit', 'Flu dan batuk'),
(21, 13, '2026-11-04', 'Hadir', NULL),
(19, 13, '2026-11-11', 'Hadir', NULL),
(20, 13, '2026-11-11', 'Hadir', NULL),
(21, 13, '2026-11-11', 'Hadir', NULL),
(19, 14, '2026-11-05', 'Hadir', NULL),
(20, 14, '2026-11-05', 'Hadir', NULL),
(21, 14, '2026-11-05', 'Hadir', NULL),
(19, 14, '2026-11-12', 'Hadir', NULL),
(20, 14, '2026-11-12', 'Hadir', NULL),
(21, 14, '2026-11-12', 'Izin', 'Acara keluarga'),
(22, 15, '2026-11-06', 'Hadir', NULL),
(23, 15, '2026-11-06', 'Izin', 'Izin tertulis orang tua'),
(24, 15, '2026-11-06', 'Hadir', NULL),
(22, 15, '2026-11-13', 'Sakit', 'Demam'),
(23, 15, '2026-11-13', 'Alpa', 'Tanpa keterangan'),
(24, 15, '2026-11-13', 'Alpa', 'Tanpa keterangan'),
(22, 16, '2026-11-02', 'Sakit', 'Flu dan batuk'),
(23, 16, '2026-11-02', 'Hadir', NULL),
(24, 16, '2026-11-02', 'Hadir', NULL),
(22, 16, '2026-11-09', 'Hadir', NULL),
(23, 16, '2026-11-09', 'Hadir', NULL),
(24, 16, '2026-11-09', 'Hadir', NULL),
(25, 17, '2026-11-03', 'Hadir', NULL),
(26, 17, '2026-11-03', 'Hadir', NULL),
(27, 17, '2026-11-03', 'Sakit', 'Demam'),
(25, 17, '2026-11-10', 'Hadir', NULL),
(26, 17, '2026-11-10', 'Hadir', NULL),
(27, 17, '2026-11-10', 'Hadir', NULL),
(25, 18, '2026-11-04', 'Hadir', NULL),
(26, 18, '2026-11-04', 'Hadir', NULL),
(27, 18, '2026-11-04', 'Hadir', NULL),
(25, 18, '2026-11-11', 'Hadir', NULL),
(26, 18, '2026-11-11', 'Hadir', NULL),
(27, 18, '2026-11-11', 'Hadir', NULL),
(28, 19, '2026-11-05', 'Hadir', NULL),
(29, 19, '2026-11-05', 'Hadir', NULL),
(30, 19, '2026-11-05', 'Sakit', 'Flu dan batuk'),
(28, 19, '2026-11-12', 'Hadir', NULL),
(29, 19, '2026-11-12', 'Sakit', 'Surat dokter'),
(30, 19, '2026-11-12', 'Hadir', NULL),
(28, 20, '2026-11-06', 'Hadir', NULL),
(29, 20, '2026-11-06', 'Alpa', 'Tanpa keterangan'),
(30, 20, '2026-11-06', 'Hadir', NULL),
(28, 20, '2026-11-13', 'Hadir', NULL),
(29, 20, '2026-11-13', 'Sakit', 'Surat dokter'),
(30, 20, '2026-11-13', 'Hadir', NULL);

insert into keterlambatan (id_terlambat, id_siswa, id_guru, tanggal, jam, alasan) overriding system value values
(1,  1,  2, '2026-11-10', '07:12:00', 'Macet di jalan'),
(2,  1,  2, '2026-11-17', '07:20:00', 'Ban motor bocor'),
(3,  1,  6, '2026-12-01', '07:05:00', 'Kesiangan'),
(4,  4,  6, '2026-11-11', '07:15:00', 'Kendaraan mogok'),
(5,  4,  2, '2026-11-18', '07:10:00', 'Macet di jalan'),
(6,  4,  6, '2026-12-02', '07:25:00', 'Membantu orang tua'),
(7,  4,  2, '2026-12-09', '07:08:00', 'Kesiangan'),
(8,  13, 6, '2026-11-12', '07:30:00', 'Macet di jalan'),
(9,  13, 2, '2026-12-03', '07:18:00', 'Ban motor bocor'),
(10, 13, 6, '2026-12-10', '07:22:00', 'Kesiangan'),
(11, 5,  2, '2026-12-04', '07:14:00', NULL),
(12, 6,  6, '2026-12-08', '07:35:00', 'Terlambat datang'),
(13, 7,  2, '2026-12-15', '07:09:00', 'Macet di jalan'),
(14, 7,  6, '2026-12-16', '07:11:00', 'Kesiangan');

-- Reset sequence agar id berikutnya tidak bentrok dengan data contoh
select setval(pg_get_serial_sequence('kelas', 'id_kelas'), (select max(id_kelas) from kelas), true);
select setval(pg_get_serial_sequence('guru', 'id_guru'), (select max(id_guru) from guru), true);
select setval(pg_get_serial_sequence('mata_pelajaran', 'id_mapel'), (select max(id_mapel) from mata_pelajaran), true);
select setval(pg_get_serial_sequence('siswa', 'id_siswa'), (select max(id_siswa) from siswa), true);
select setval(pg_get_serial_sequence('jadwal', 'id_jadwal'), (select max(id_jadwal) from jadwal), true);
select setval(pg_get_serial_sequence('keterlambatan', 'id_terlambat'), (select max(id_terlambat) from keterlambatan), true);

-- Akun login. Password default: admin123 / guru123 / piket123 / bk123
-- (hash bcrypt via pgcrypto)
insert into pengguna (id_pengguna, username, password_hash, nama, role, id_guru) overriding system value values
(1, 'admin', extensions.crypt('admin123', extensions.gen_salt('bf', 10)), 'Administrator',          'admin',      NULL),
(2, 'guru',  extensions.crypt('guru123',  extensions.gen_salt('bf', 10)), 'Budi Santoso, S.Pd.',  'guru',       1),
(3, 'piket', extensions.crypt('piket123', extensions.gen_salt('bf', 10)), 'Siti Aminah, S.Pd.',   'guru_piket', 2),
(4, 'bk',    extensions.crypt('bk123',    extensions.gen_salt('bf', 10)), 'Agus Prasetyo, M.Pd.', 'guru_bk',    3);
select setval(pg_get_serial_sequence('pengguna', 'id_pengguna'), (select max(id_pengguna) from pengguna), true);

-- ============================================================
-- SCHEMA APP: logika backend (tidak diekspos lewat API Supabase)
-- ============================================================
create schema app;

-- ---------- Helper ----------
create or replace function app._ok(p jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object('ok', true) || coalesce(p, '{}'::jsonb)
$$;

create or replace function app._err(p_teks text, p_tipe text default 'danger') returns jsonb
language sql immutable as $$
  select jsonb_build_object('ok', false, 'error', p_teks, 'tipe', p_tipe)
$$;

create or replace function app._today() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

create or replace function app._hari(p_tgl date) returns text
language sql immutable as $$
  select (array['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'])[extract(isodow from p_tgl)::int]
$$;

create or replace function app._tgl_valid(p text) returns date
language plpgsql immutable as $$
declare v date;
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then
    return null;
  end if;
  begin
    v := p::date;
  exception when others then
    return null;
  end;
  if to_char(v, 'YYYY-MM-DD') <> p then
    return null;
  end if;
  return v;
end
$$;

create or replace function app._jam_valid(p text) returns time
language plpgsql immutable as $$
declare v time;
begin
  if p is null or p !~ '^\d{2}:\d{2}(:\d{2})?$' then
    return null;
  end if;
  begin
    v := (case when length(p) = 5 then p || ':00' else p end)::time;
  exception when others then
    return null;
  end;
  return v;
end
$$;

create or replace function app._user_json(u pengguna) returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', u.id_pengguna, 'username', u.username, 'nama', u.nama, 'role', u.role, 'id_guru', u.id_guru)
$$;

-- ---------- Autentikasi ----------
create or replace function app.a_login(p jsonb) returns jsonb
language plpgsql as $$
declare
  v_u     pengguna%rowtype;
  v_token text;
begin
  select * into v_u from pengguna where lower(username) = lower(trim(coalesce(p->>'username', '')));
  if not found or extensions.crypt(coalesce(p->>'password', ''), v_u.password_hash) <> v_u.password_hash then
    return app._err('Username atau password salah. Periksa kembali.');
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  delete from sesi where kedaluwarsa < now();
  insert into sesi (token, id_pengguna, kedaluwarsa) values (v_token, v_u.id_pengguna, now() + interval '12 hours');
  return app._ok(jsonb_build_object('token', v_token, 'user', app._user_json(v_u), 'tanggal', app._today()));
end
$$;

create or replace function app.a_logout(p_token text) returns jsonb
language plpgsql as $$
begin
  delete from sesi where token = p_token;
  return app._ok('{}'::jsonb);
end
$$;

-- ---------- Opsi referensi ----------
create or replace function app.a_opsi(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_kelas jsonb;
  v_mapel jsonb;
  v_guru  jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id_kelas', id_kelas, 'nama_kelas', nama_kelas) order by nama_kelas), '[]'::jsonb) into v_kelas from kelas;
  select coalesce(jsonb_agg(jsonb_build_object('id_mapel', id_mapel, 'nama_mapel', nama_mapel) order by nama_mapel), '[]'::jsonb) into v_mapel from mata_pelajaran;
  select coalesce(jsonb_agg(jsonb_build_object('id_guru', id_guru, 'nama_guru', nama_guru) order by nama_guru), '[]'::jsonb) into v_guru from guru;
  return app._ok(jsonb_build_object('kelas', v_kelas, 'mapel', v_mapel, 'guru', v_guru));
end
$$;

-- ---------- Dashboard ----------
create or replace function app.a_dashboard(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_role    text := u.role;
  v_idguru  int  := u.id_guru;
  v_today   date := app._today();
  v_hari    text := app._hari(app._today());
  v_out     jsonb;
  v_jml     jsonb;
  v_status  jsonb;
  v_rekap   jsonb;
  v_terbaru jsonb;
  v_terlambat jsonb;
  v_jadwal  jsonb;
  v_stats   jsonb;
  v_terkini jsonb;
  v_rawan   jsonb;
begin
  if v_role = 'admin' then
    select jsonb_build_object(
      'siswa', (select count(*) from siswa),
      'guru', (select count(*) from guru),
      'kelas', (select count(*) from kelas),
      'mapel', (select count(*) from mata_pelajaran),
      'presensi', (select count(*) from presensi),
      'keterlambatan', (select count(*) from keterlambatan)
    ) into v_jml;

    select jsonb_build_object(
      'Hadir', coalesce((select count(*) from presensi where status = 'Hadir'), 0),
      'Izin',  coalesce((select count(*) from presensi where status = 'Izin'), 0),
      'Sakit', coalesce((select count(*) from presensi where status = 'Sakit'), 0),
      'Alpa',  coalesce((select count(*) from presensi where status = 'Alpa'), 0)
    ) into v_status;

    select coalesce(jsonb_agg(jsonb_build_object('nama_kelas', nama_kelas, 'total', total, 'hadir', hadir, 'persen', persen) order by nama_kelas), '[]'::jsonb) into v_rekap
    from (
      select k.nama_kelas,
             count(p.id_presensi)::int as total,
             count(*) filter (where p.status = 'Hadir')::int as hadir,
             case when count(p.id_presensi) = 0 then 0
                  else round(count(*) filter (where p.status = 'Hadir')::numeric / count(p.id_presensi) * 100, 1) end as persen
      from kelas k
      left join jadwal j on j.id_kelas = k.id_kelas
      left join presensi p on p.id_jadwal = j.id_jadwal
      group by k.id_kelas, k.nama_kelas
    ) rk;

    select coalesce(jsonb_agg(jsonb_build_object('tanggal', tanggal, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'nama_mapel', nama_mapel, 'status', status) order by tanggal desc, id_presensi desc), '[]'::jsonb) into v_terbaru
    from (
      select p.id_presensi, p.tanggal, s.nama_siswa, k.nama_kelas, m.nama_mapel, p.status
      from presensi p
      join siswa s on s.id_siswa = p.id_siswa
      join jadwal j on j.id_jadwal = p.id_jadwal
      join kelas k on k.id_kelas = j.id_kelas
      join mata_pelajaran m on m.id_mapel = j.id_mapel
      where p.status <> 'Hadir'
      order by p.tanggal desc, p.id_presensi desc
      limit 5
    ) tb;

    select coalesce(jsonb_agg(jsonb_build_object('tanggal', tanggal, 'jam', jam, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'nama_guru', nama_guru, 'alasan', alasan) order by tanggal desc, jam desc), '[]'::jsonb) into v_terlambat
    from (
      select t.tanggal, to_char(t.jam, 'HH24:MI') as jam, s.nama_siswa, k.nama_kelas, g.nama_guru, t.alasan
      from keterlambatan t
      join siswa s on s.id_siswa = t.id_siswa
      join kelas k on k.id_kelas = s.id_kelas
      join guru g on g.id_guru = t.id_guru
      order by t.tanggal desc, t.jam desc
      limit 8
    ) tl;

    return app._ok(jsonb_build_object('role', 'admin', 'tanggal', v_today, 'hari', v_hari,
      'jml', v_jml, 'per_status', v_status, 'rekap_kelas', v_rekap, 'terbaru', v_terbaru, 'terlambat', v_terlambat));
  end if;

  if v_role = 'guru_bk' then
    select coalesce(jsonb_agg(jsonb_build_object('id_siswa', id_siswa, 'nisn', nisn, 'nama_siswa', nama_siswa, 'no_hp_ortu', no_hp_ortu, 'nama_kelas', nama_kelas, 'total', total, 'terakhir', terakhir) order by total desc, terakhir desc), '[]'::jsonb) into v_rawan
    from (
      select s.id_siswa, s.nisn, s.nama_siswa, s.no_hp_ortu, k.nama_kelas, count(*)::int as total, max(t.tanggal) as terakhir
      from keterlambatan t
      join siswa s on s.id_siswa = t.id_siswa
      join kelas k on k.id_kelas = s.id_kelas
      group by s.id_siswa, s.nisn, s.nama_siswa, s.no_hp_ortu, k.nama_kelas
      having count(*) >= 3
    ) rw;

    return app._ok(jsonb_build_object('role', 'guru_bk', 'tanggal', v_today, 'hari', v_hari,
      'rawan', v_rawan,
      'stats', jsonb_build_object(
        'rawan', jsonb_array_length(v_rawan),
        'total_terlambat', (select count(*) from keterlambatan),
        'bulan_ini', (select count(*) from keterlambatan where tanggal >= date_trunc('month', v_today)::date),
        'hari_ini', (select count(*) from keterlambatan where tanggal = v_today)
      )));
  end if;

  -- Guru & Guru Piket
  select coalesce(jsonb_agg(jsonb_build_object(
      'id_jadwal', id_jadwal, 'jam_mulai', jam_mulai, 'jam_selesai', jam_selesai,
      'nama_kelas', nama_kelas, 'nama_mapel', nama_mapel, 'nama_guru', nama_guru,
      'jumlah_siswa', jumlah_siswa, 'terisi', terisi) order by jam_mulai, nama_kelas), '[]'::jsonb) into v_jadwal
  from (
    select j.id_jadwal, to_char(j.jam_mulai, 'HH24:MI') as jam_mulai, to_char(j.jam_selesai, 'HH24:MI') as jam_selesai,
           k.nama_kelas, m.nama_mapel, g.nama_guru,
           (select count(*) from siswa s where s.id_kelas = j.id_kelas)::int as jumlah_siswa,
           (select count(*) from presensi p where p.id_jadwal = j.id_jadwal and p.tanggal = v_today)::int as terisi
    from jadwal j
    join kelas k on k.id_kelas = j.id_kelas
    join mata_pelajaran m on m.id_mapel = j.id_mapel
    join guru g on g.id_guru = j.id_guru
    where j.hari = v_hari
    order by j.jam_mulai, k.nama_kelas
  ) jd;

  v_stats := jsonb_build_object(
    'jadwal', jsonb_array_length(v_jadwal),
    'presensi_hari_ini', (select count(*) from presensi where tanggal = v_today),
    'terlambat_hari_ini', (select count(*) from keterlambatan where tanggal = v_today)
  );

  v_terkini := '[]'::jsonb;
  if v_role = 'guru_piket' then
    select coalesce(jsonb_agg(jsonb_build_object('jam', jam, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'alasan', alasan) order by jam desc), '[]'::jsonb) into v_terkini
    from (
      select to_char(t.jam, 'HH24:MI') as jam, s.nama_siswa, k.nama_kelas, t.alasan
      from keterlambatan t
      join siswa s on s.id_siswa = t.id_siswa
      join kelas k on k.id_kelas = s.id_kelas
      where t.tanggal = v_today
      order by t.jam desc
      limit 5
    ) tk;
  end if;

  return app._ok(jsonb_build_object('role', v_role, 'tanggal', v_today, 'hari', v_hari,
    'jadwal', v_jadwal, 'stats', v_stats, 'terlambat_terkini', v_terkini));
end
$$;

-- ---------- Presensi ----------
create or replace function app.a_presensi_jadwal(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_today date := app._today();
  v_tgl   date;
  v_hari  text;
  v_daftar jsonb;
begin
  if v_role not in ('admin', 'guru', 'guru_piket') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  v_tgl := coalesce(app._tgl_valid(p->>'tanggal'), v_today);
  v_hari := app._hari(v_tgl);
  if v_tgl > v_today then
    return app._ok(jsonb_build_object('tanggal', to_char(v_tgl, 'YYYY-MM-DD'), 'hari', v_hari, 'masa_depan', true, 'daftar', '[]'::jsonb));
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id_jadwal', id_jadwal, 'jam_mulai', jam_mulai, 'jam_selesai', jam_selesai,
      'nama_kelas', nama_kelas, 'nama_mapel', nama_mapel, 'nama_guru', nama_guru,
      'jumlah_siswa', jumlah_siswa, 'terisi', terisi) order by jam_mulai, nama_kelas), '[]'::jsonb) into v_daftar
  from (
    select j.id_jadwal, to_char(j.jam_mulai, 'HH24:MI') as jam_mulai, to_char(j.jam_selesai, 'HH24:MI') as jam_selesai,
           k.nama_kelas, m.nama_mapel, g.nama_guru,
           (select count(*) from siswa s where s.id_kelas = j.id_kelas)::int as jumlah_siswa,
           (select count(*) from presensi pr where pr.id_jadwal = j.id_jadwal and pr.tanggal = v_tgl)::int as terisi
    from jadwal j
    join kelas k on k.id_kelas = j.id_kelas
    join mata_pelajaran m on m.id_mapel = j.id_mapel
    join guru g on g.id_guru = j.id_guru
    where j.hari = v_hari
    order by j.jam_mulai, k.nama_kelas
  ) jd;

  return app._ok(jsonb_build_object('tanggal', to_char(v_tgl, 'YYYY-MM-DD'), 'hari', v_hari, 'masa_depan', false, 'daftar', v_daftar));
end
$$;

create or replace function app.a_presensi_form(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_today date := app._today();
  v_tgl   date;
  v_idj   int  := coalesce((p->>'id_jadwal')::int, 0);
  v_j     record;
  v_siswa jsonb;
begin
  if v_role not in ('admin', 'guru', 'guru_piket') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  v_tgl := coalesce(app._tgl_valid(p->>'tanggal'), v_today);
  if v_tgl > v_today then
    return app._ok(jsonb_build_object('mode', 'masa_depan', 'masa_depan', true, 'tanggal', to_char(v_tgl, 'YYYY-MM-DD')));
  end if;

  select j.*, k.nama_kelas, m.nama_mapel, g.nama_guru into v_j
  from jadwal j
  join kelas k on k.id_kelas = j.id_kelas
  join mata_pelajaran m on m.id_mapel = j.id_mapel
  join guru g on g.id_guru = j.id_guru
  where j.id_jadwal = v_idj;
  if not found then
    return app._err('Jadwal tidak ditemukan.');
  end if;
  if v_j.hari <> app._hari(v_tgl) then
    return app._err('Jadwal tidak sesuai dengan hari pada tanggal yang dipilih.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id_siswa', id_siswa, 'nisn', nisn, 'nama_siswa', nama_siswa,
      'status', coalesce(status, ''), 'keterangan', coalesce(keterangan, '')) order by nama_siswa), '[]'::jsonb) into v_siswa
  from (
    select s.id_siswa, s.nisn, s.nama_siswa, pr.status, pr.keterangan
    from siswa s
    left join presensi pr on pr.id_siswa = s.id_siswa and pr.id_jadwal = v_idj and pr.tanggal = v_tgl
    where s.id_kelas = v_j.id_kelas
    order by s.nama_siswa
  ) sw;

  return app._ok(jsonb_build_object('mode', 'form', 'tanggal', to_char(v_tgl, 'YYYY-MM-DD'),
    'jadwal', jsonb_build_object('id_jadwal', v_j.id_jadwal, 'id_kelas', v_j.id_kelas, 'nama_kelas', v_j.nama_kelas,
      'nama_mapel', v_j.nama_mapel, 'nama_guru', v_j.nama_guru, 'hari', v_j.hari,
      'jam_mulai', to_char(v_j.jam_mulai, 'HH24:MI'), 'jam_selesai', to_char(v_j.jam_selesai, 'HH24:MI')),
    'siswa', v_siswa));
end
$$;

create or replace function app.a_presensi_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role   text := u.role;
  v_today  date := app._today();
  v_tgl    date := app._tgl_valid(p->>'tanggal');
  v_idj    int  := coalesce((p->>'id_jadwal')::int, 0);
  v_j      record;
  v_item   jsonb;
  v_ids    int;
  v_status text;
  v_ket    text;
  v_n      int := 0;
begin
  if v_role not in ('admin', 'guru', 'guru_piket') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_tgl is null then
    return app._err('Tanggal presensi tidak valid.');
  end if;
  if v_tgl > v_today then
    return app._err('Presensi tidak dapat diisi untuk tanggal yang akan datang.');
  end if;
  select j.* into v_j from jadwal j where j.id_jadwal = v_idj;
  if not found then
    return app._err('Jadwal tidak ditemukan.');
  end if;
  if v_j.hari <> app._hari(v_tgl) then
    return app._err('Jadwal tidak sesuai dengan hari pada tanggal yang dipilih.');
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
    v_ids := coalesce((v_item->>'id_siswa')::int, 0);
    v_status := coalesce(v_item->>'status', '');
    if not exists (select 1 from siswa where id_siswa = v_ids and id_kelas = v_j.id_kelas) then
      continue;
    end if;
    if not (v_status = any (array['Hadir', 'Izin', 'Sakit', 'Alpa'])) then
      continue;
    end if;
    v_ket := trim(coalesce(v_item->>'keterangan', ''));
    if v_status = 'Hadir' then
      v_ket := '';
    end if;
    insert into presensi (id_siswa, id_jadwal, tanggal, status, keterangan)
    values (v_ids, v_idj, v_tgl, v_status, nullif(left(v_ket, 150), ''))
    on conflict (id_siswa, id_jadwal, tanggal)
    do update set status = excluded.status, keterangan = excluded.keterangan;
    v_n := v_n + 1;
  end loop;

  if v_n > 0 then
    return app._ok(jsonb_build_object('jumlah', v_n, 'message', 'Presensi ' || v_n || ' siswa berhasil disimpan.'));
  end if;
  return app._err('Belum ada status kehadiran yang dipilih.', 'warning');
end
$$;

-- ---------- Laporan ----------
create or replace function app.a_laporan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_kelas    int  := coalesce((p->>'kelas')::int, 0);
  v_dari     date := app._tgl_valid(p->>'dari');
  v_sampai   date := app._tgl_valid(p->>'sampai');
  v_rk       jsonb;
  v_rs       jsonb;
  v_perhatian jsonb;
  v_absen    jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
      'nama_kelas', nama_kelas, 'jumlah_siswa', jumlah_siswa, 'total', total, 'hadir', hadir,
      'izin', izin, 'sakit', sakit, 'alpa', alpa, 'persen', persen) order by persen desc, nama_kelas), '[]'::jsonb) into v_rk
  from (
    select k.nama_kelas,
           (select count(*) from siswa s where s.id_kelas = k.id_kelas)::int as jumlah_siswa,
           count(pr.id_presensi)::int as total,
           count(*) filter (where pr.status = 'Hadir')::int as hadir,
           count(*) filter (where pr.status = 'Izin')::int as izin,
           count(*) filter (where pr.status = 'Sakit')::int as sakit,
           count(*) filter (where pr.status = 'Alpa')::int as alpa,
           case when count(pr.id_presensi) = 0 then 0
                else round(count(*) filter (where pr.status = 'Hadir')::numeric / count(pr.id_presensi) * 100, 1) end as persen
    from kelas k
    left join jadwal j on j.id_kelas = k.id_kelas
    left join presensi pr on pr.id_jadwal = j.id_jadwal
      and (v_dari is null or pr.tanggal >= v_dari)
      and (v_sampai is null or pr.tanggal <= v_sampai)
    where v_kelas = 0 or k.id_kelas = v_kelas
    group by k.id_kelas, k.nama_kelas
  ) rk;

  select coalesce(jsonb_agg(jsonb_build_object(
      'nisn', nisn, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'total', total, 'hadir', hadir,
      'izin', izin, 'sakit', sakit, 'alpa', alpa, 'persen', persen) order by persen asc, nama_siswa), '[]'::jsonb) into v_rs
  from (
    select s.nisn, s.nama_siswa, k.nama_kelas,
           count(pr.id_presensi)::int as total,
           count(*) filter (where pr.status = 'Hadir')::int as hadir,
           count(*) filter (where pr.status = 'Izin')::int as izin,
           count(*) filter (where pr.status = 'Sakit')::int as sakit,
           count(*) filter (where pr.status = 'Alpa')::int as alpa,
           case when count(pr.id_presensi) = 0 then 0
                else round(count(*) filter (where pr.status = 'Hadir')::numeric / count(pr.id_presensi) * 100, 1) end as persen
    from siswa s
    join kelas k on k.id_kelas = s.id_kelas
    left join presensi pr on pr.id_siswa = s.id_siswa
      and (v_dari is null or pr.tanggal >= v_dari)
      and (v_sampai is null or pr.tanggal <= v_sampai)
    where v_kelas = 0 or s.id_kelas = v_kelas
    group by s.id_siswa, s.nisn, s.nama_siswa, k.nama_kelas
  ) rs;

  select coalesce(jsonb_agg(jsonb_build_object('nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'jumlah_alpa', jumlah_alpa) order by jumlah_alpa desc), '[]'::jsonb) into v_perhatian
  from (
    select s.nama_siswa, k.nama_kelas, count(*)::int as jumlah_alpa
    from presensi pr
    join siswa s on s.id_siswa = pr.id_siswa
    join kelas k on k.id_kelas = s.id_kelas
    where pr.status = 'Alpa'
      and (v_dari is null or pr.tanggal >= v_dari)
      and (v_sampai is null or pr.tanggal <= v_sampai)
      and (v_kelas = 0 or s.id_kelas = v_kelas)
    group by s.id_siswa, s.nama_siswa, k.nama_kelas
    having count(*) >= 2
  ) ph;

  select coalesce(jsonb_agg(jsonb_build_object(
      'tanggal', tanggal, 'nisn', nisn, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas,
      'nama_mapel', nama_mapel, 'status', status, 'keterangan', coalesce(keterangan, '')) order by tanggal desc, nama_kelas, nama_siswa), '[]'::jsonb) into v_absen
  from (
    select pr.tanggal, s.nisn, s.nama_siswa, k.nama_kelas, m.nama_mapel, pr.status, pr.keterangan
    from presensi pr
    join siswa s on s.id_siswa = pr.id_siswa
    join jadwal j on j.id_jadwal = pr.id_jadwal
    join kelas k on k.id_kelas = j.id_kelas
    join mata_pelajaran m on m.id_mapel = j.id_mapel
    where pr.status <> 'Hadir'
      and (v_dari is null or pr.tanggal >= v_dari)
      and (v_sampai is null or pr.tanggal <= v_sampai)
      and (v_kelas = 0 or j.id_kelas = v_kelas)
    order by pr.tanggal desc, k.nama_kelas, s.nama_siswa
  ) ab;

  return app._ok(jsonb_build_object('rekap_kelas', v_rk, 'rekap_siswa', v_rs, 'perhatian', v_perhatian, 'absen', v_absen));
end
$$;

-- ---------- Keterlambatan ----------
create or replace function app.a_terlambat_list(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role   text := u.role;
  v_idguru int  := u.id_guru;
  v_q      text := trim(coalesce(p->>'q', ''));
  v_kelas  int  := coalesce((p->>'kelas')::int, 0);
  v_dari   date := app._tgl_valid(p->>'dari');
  v_sampai date := app._tgl_valid(p->>'sampai');
  v_data   jsonb;
begin
  if v_role not in ('admin', 'guru_piket', 'guru_bk') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id_terlambat', id_terlambat, 'tanggal', tanggal, 'jam', jam, 'alasan', alasan,
      'id_guru', id_guru, 'nisn', nisn, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas,
      'nama_guru', nama_guru, 'bisa', bisa) order by tanggal desc, jam desc), '[]'::jsonb) into v_data
  from (
    select t.id_terlambat, t.tanggal, to_char(t.jam, 'HH24:MI') as jam, t.alasan, t.id_guru,
           s.nisn, s.nama_siswa, k.nama_kelas, g.nama_guru,
           (v_role = 'admin' or (v_role = 'guru_piket' and t.id_guru = v_idguru)) as bisa
    from keterlambatan t
    join siswa s on s.id_siswa = t.id_siswa
    join kelas k on k.id_kelas = s.id_kelas
    join guru g on g.id_guru = t.id_guru
    where (v_role <> 'guru_piket' or t.id_guru = v_idguru)
      and (v_q = '' or s.nama_siswa ilike '%' || v_q || '%' or s.nisn ilike '%' || v_q || '%')
      and (v_kelas = 0 or s.id_kelas = v_kelas)
      and (v_dari is null or t.tanggal >= v_dari)
      and (v_sampai is null or t.tanggal <= v_sampai)
    order by t.tanggal desc, t.jam desc
    limit 300
  ) kl;

  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_terlambat_get(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role   text := u.role;
  v_idguru int  := u.id_guru;
  v_id     int  := coalesce((p->>'id')::int, 0);
  v_r      record;
begin
  if v_role not in ('admin', 'guru_piket') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select t.*, s.nisn, s.nama_siswa, k.nama_kelas into v_r
  from keterlambatan t
  join siswa s on s.id_siswa = t.id_siswa
  join kelas k on k.id_kelas = s.id_kelas
  where t.id_terlambat = v_id;
  if not found or (v_role = 'guru_piket' and v_r.id_guru is distinct from v_idguru) then
    return app._err('Catatan tidak ditemukan atau bukan milik Anda.');
  end if;
  return app._ok(jsonb_build_object('data', jsonb_build_object(
    'id_terlambat', v_r.id_terlambat, 'tanggal', to_char(v_r.tanggal, 'YYYY-MM-DD'),
    'jam', to_char(v_r.jam, 'HH24:MI:SS'), 'alasan', coalesce(v_r.alasan, ''),
    'nisn', v_r.nisn, 'nama_siswa', v_r.nama_siswa, 'nama_kelas', v_r.nama_kelas)));
end
$$;

create or replace function app.a_terlambat_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role    text := u.role;
  v_idguru  int  := u.id_guru;
  v_id      int  := coalesce((p->>'id')::int, 0);
  v_owner   int;
  v_tgl     date;
  v_jam     time;
  v_alasan  text := trim(coalesce(p->>'alasan', ''));
  v_n       int;
begin
  if v_role not in ('admin', 'guru_piket') then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select id_guru into v_owner from keterlambatan where id_terlambat = v_id;
  if not found or (v_role = 'guru_piket' and v_owner is distinct from v_idguru) then
    return app._err('Catatan tidak ditemukan atau bukan milik Anda.');
  end if;

  v_tgl := app._tgl_valid(p->>'tanggal');
  if v_tgl is null then
    return app._err('Tanggal tidak valid.');
  end if;
  v_jam := app._jam_valid(p->>'jam');
  if v_jam is null then
    return app._err('Jam tidak valid.');
  end if;
  if char_length(v_alasan) > 50 then
    return app._err('Alasan maksimal 50 karakter.');
  end if;

  update keterlambatan set tanggal = v_tgl, jam = v_jam, alasan = nullif(v_alasan, '')
  where id_terlambat = v_id and (v_role = 'admin' or id_guru = v_idguru);
  get diagnostics v_n = row_count;
  if v_n = 0 then
    return app._err('Catatan tidak ditemukan atau bukan milik Anda.');
  end if;
  return app._ok(jsonb_build_object('message', 'Catatan keterlambatan berhasil diperbarui.'));
end
$$;

create or replace function app.a_terlambat_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role   text := u.role;
  v_idguru int  := u.id_guru;
  v_id     int  := coalesce((p->>'id')::int, 0);
  v_n      int;
begin
  if v_role not in ('admin', 'guru_piket') then
    return app._err('Anda tidak memiliki izin untuk menghapus catatan.', 'warning');
  end if;
  delete from keterlambatan where id_terlambat = v_id and (v_role = 'admin' or id_guru = v_idguru);
  get diagnostics v_n = row_count;
  if v_n > 0 then
    return app._ok(jsonb_build_object('message', 'Catatan keterlambatan berhasil dihapus.'));
  end if;
  return app._err('Catatan tidak ditemukan atau bukan milik Anda.');
end
$$;

-- ---------- Catat Terlambat (guru piket) ----------
create or replace function app.a_catat_info(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_role    text := u.role;
  v_idguru  int  := u.id_guru;
  v_today   date := app._today();
  v_riwayat jsonb;
begin
  if v_role <> 'guru_piket' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('tanggal', tanggal, 'jam', jam, 'nisn', nisn, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas, 'alasan', alasan) order by tanggal desc, jam desc), '[]'::jsonb) into v_riwayat
  from (
    select t.tanggal, to_char(t.jam, 'HH24:MI') as jam, s.nisn, s.nama_siswa, k.nama_kelas, t.alasan
    from keterlambatan t
    join siswa s on s.id_siswa = t.id_siswa
    join kelas k on k.id_kelas = s.id_kelas
    where t.id_guru = v_idguru
    order by t.tanggal desc, t.jam desc
    limit 10
  ) rw;
  return app._ok(jsonb_build_object(
    'tanggal', v_today,
    'stat_hari_ini', (select count(*) from keterlambatan where tanggal = v_today),
    'stat_saya', (select count(*) from keterlambatan where tanggal = v_today and id_guru = v_idguru),
    'riwayat', v_riwayat));
end
$$;

create or replace function app.a_catat_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role   text := u.role;
  v_idguru int  := u.id_guru;
  v_mode   text := case when (p->>'mode') = 'manual' then 'manual' else 'scan' end;
  v_nisn   text := trim(coalesce(p->>'nisn', ''));
  v_nama   text := trim(coalesce(p->>'nama', ''));
  v_alasan text := left(trim(coalesce(p->>'alasan', '')), 50);
  v_siswa  record;
  v_today  date := app._today();
  v_dupe   time;
begin
  if v_role <> 'guru_piket' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_idguru is null then
    return app._err('Akun Anda belum tertaut ke data guru. Hubungi admin untuk menautkannya di menu Pengguna.');
  end if;
  if v_nisn !~ '^\d{5,10}$' then
    if v_mode = 'scan' then
      return app._err('Barcode belum terbaca. Scan ulang barcode siswa.');
    end if;
    return app._err('NISN harus berupa angka 5-10 digit.');
  end if;

  select id_siswa, nisn, nama_siswa into v_siswa from siswa where nisn = v_nisn;
  if not found then
    return app._err('NISN tidak ditemukan di data siswa.');
  end if;
  if v_mode = 'manual'
     and lower(regexp_replace(v_nama, '\s+', ' ', 'g')) <> lower(regexp_replace(v_siswa.nama_siswa, '\s+', ' ', 'g')) then
    return app._err('Nama tidak sesuai dengan NISN tersebut. Periksa kembali.');
  end if;

  select jam into v_dupe from keterlambatan where id_siswa = v_siswa.id_siswa and tanggal = v_today limit 1;
  if found then
    return app._err(v_siswa.nama_siswa || ' sudah tercatat terlambat hari ini pukul ' || to_char(v_dupe, 'HH24:MI') || '.', 'warning');
  end if;

  insert into keterlambatan (id_siswa, id_guru, tanggal, jam, alasan)
  values (v_siswa.id_siswa, v_idguru, v_today, (now() at time zone 'Asia/Jakarta')::time(0), nullif(v_alasan, ''));
  return app._ok(jsonb_build_object('message', 'Keterlambatan ' || v_siswa.nama_siswa || ' (NISN ' || v_siswa.nisn || ') berhasil dicatat.'));
end
$$;

-- ---------- Kartu barcode ----------
create or replace function app.a_kartu(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_q     text := trim(coalesce(p->>'q', ''));
  v_kelas int  := coalesce((p->>'kelas')::int, 0);
  v_data  jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('nisn', nisn, 'nama_siswa', nama_siswa, 'nama_kelas', nama_kelas) order by nama_kelas, nama_siswa), '[]'::jsonb) into v_data
  from (
    select s.nisn, s.nama_siswa, k.nama_kelas
    from siswa s join kelas k on k.id_kelas = s.id_kelas
    where (s.nama_siswa ilike '%' || v_q || '%' or s.nisn ilike '%' || v_q || '%')
      and (v_kelas = 0 or s.id_kelas = v_kelas)
    order by k.nama_kelas, s.nama_siswa
  ) kt;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

-- ---------- Data Siswa ----------
create or replace function app.a_siswa_list(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_q     text := trim(coalesce(p->>'q', ''));
  v_kelas int  := coalesce((p->>'kelas')::int, 0);
  v_data  jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id_siswa', id_siswa, 'nisn', nisn, 'nama_siswa', nama_siswa, 'jenis_kelamin', jenis_kelamin,
      'tanggal_lahir', to_char(tanggal_lahir, 'YYYY-MM-DD'), 'alamat', coalesce(alamat, ''),
      'no_hp_ortu', coalesce(no_hp_ortu, ''), 'id_kelas', id_kelas, 'nama_kelas', nama_kelas) order by nama_kelas, nama_siswa), '[]'::jsonb) into v_data
  from (
    select s.*, k.nama_kelas
    from siswa s join kelas k on k.id_kelas = s.id_kelas
    where (s.nama_siswa ilike '%' || v_q || '%' or s.nisn ilike '%' || v_q || '%')
      and (v_kelas = 0 or s.id_kelas = v_kelas)
    order by k.nama_kelas, s.nama_siswa
  ) sw;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_siswa_get(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_d    jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select jsonb_build_object('id_siswa', id_siswa, 'nisn', nisn, 'nama_siswa', nama_siswa,
      'jenis_kelamin', jenis_kelamin, 'tanggal_lahir', to_char(tanggal_lahir, 'YYYY-MM-DD'),
      'alamat', coalesce(alamat, ''), 'no_hp_ortu', coalesce(no_hp_ortu, ''), 'id_kelas', id_kelas)
  into v_d from siswa where id_siswa = v_id;
  if v_d is null then
    return app._err('Data siswa tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('data', v_d));
end
$$;

create or replace function app.a_siswa_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_id    int  := coalesce((p->>'id')::int, 0);
  v_nisn  text := trim(coalesce(p->>'nisn', ''));
  v_nama  text := trim(coalesce(p->>'nama_siswa', ''));
  v_jk    text := coalesce(p->>'jenis_kelamin', '');
  v_lahir date := app._tgl_valid(p->>'tanggal_lahir');
  v_alamat text := trim(coalesce(p->>'alamat', ''));
  v_hp    text := trim(coalesce(p->>'no_hp_ortu', ''));
  v_kelas int  := coalesce((p->>'id_kelas')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_nisn !~ '^\d{5,10}$' then
    return app._err('NISN wajib berupa angka 5-10 digit.');
  end if;
  if v_nama = '' or char_length(v_nama) > 100 then
    return app._err('Nama siswa wajib diisi (maksimal 100 karakter).');
  end if;
  if v_jk not in ('L', 'P') then
    return app._err('Jenis kelamin wajib dipilih.');
  end if;
  if v_lahir is null then
    return app._err('Tanggal lahir tidak valid.');
  end if;
  if not exists (select 1 from kelas where id_kelas = v_kelas) then
    return app._err('Kelas wajib dipilih.');
  end if;
  if v_hp <> '' and v_hp !~ '^[0-9+]{6,15}$' then
    return app._err('Nomor HP orang tua tidak valid.');
  end if;
  if exists (select 1 from siswa where nisn = v_nisn and id_siswa <> v_id) then
    return app._err('NISN sudah terdaftar. Gunakan NISN lain.');
  end if;

  if v_id > 0 then
    update siswa set nisn = v_nisn, nama_siswa = v_nama, jenis_kelamin = v_jk, tanggal_lahir = v_lahir,
      alamat = nullif(v_alamat, ''), no_hp_ortu = nullif(v_hp, ''), id_kelas = v_kelas
    where id_siswa = v_id;
    if not found then
      return app._err('Data siswa tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Data siswa berhasil diperbarui.'));
  end if;
  insert into siswa (nisn, nama_siswa, jenis_kelamin, tanggal_lahir, alamat, no_hp_ortu, id_kelas)
  values (v_nisn, v_nama, v_jk, v_lahir, nullif(v_alamat, ''), nullif(v_hp, ''), v_kelas);
  return app._ok(jsonb_build_object('message', 'Data siswa berhasil ditambahkan.'));
end
$$;

create or replace function app.a_siswa_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if exists (select 1 from keterlambatan where id_siswa = v_id) then
    return app._err('Siswa tidak dapat dihapus karena masih memiliki catatan keterlambatan. Hapus catatannya terlebih dahulu.');
  end if;
  delete from siswa where id_siswa = v_id;
  if not found then
    return app._err('Data siswa tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Data siswa berhasil dihapus (beserta data presensinya).'));
end
$$;

-- ---------- Data Kelas ----------
create or replace function app.a_kelas_list(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_data jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id_kelas', id_kelas, 'nama_kelas', nama_kelas, 'tingkat', tingkat, 'tahun_ajaran', tahun_ajaran, 'jumlah_siswa', jumlah_siswa) order by nama_kelas), '[]'::jsonb) into v_data
  from (
    select k.id_kelas, k.nama_kelas, k.tingkat, k.tahun_ajaran, count(s.id_siswa)::int as jumlah_siswa
    from kelas k left join siswa s on s.id_kelas = k.id_kelas
    group by k.id_kelas, k.nama_kelas, k.tingkat, k.tahun_ajaran
  ) kl;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_kelas_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_nama text := trim(coalesce(p->>'nama_kelas', ''));
  v_tkt  text := coalesce(p->>'tingkat', '');
  v_ta   text := trim(coalesce(p->>'tahun_ajaran', ''));
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_nama = '' or char_length(v_nama) > 20 then
    return app._err('Nama kelas wajib diisi (maksimal 20 karakter).');
  end if;
  if v_tkt not in ('X', 'XI', 'XII') then
    return app._err('Tingkat wajib dipilih.');
  end if;
  if v_ta !~ '^\d{4}/\d{4}$' then
    return app._err('Tahun ajaran harus berformat 2026/2027.');
  end if;
  if exists (select 1 from kelas where nama_kelas = v_nama and id_kelas <> v_id) then
    return app._err('Nama kelas sudah dipakai. Gunakan nama lain.');
  end if;
  if v_id > 0 then
    update kelas set nama_kelas = v_nama, tingkat = v_tkt, tahun_ajaran = v_ta where id_kelas = v_id;
    if not found then
      return app._err('Data kelas tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Data kelas berhasil diperbarui.'));
  end if;
  insert into kelas (nama_kelas, tingkat, tahun_ajaran) values (v_nama, v_tkt, v_ta);
  return app._ok(jsonb_build_object('message', 'Data kelas berhasil ditambahkan.'));
end
$$;

create or replace function app.a_kelas_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if exists (select 1 from siswa where id_kelas = v_id) or exists (select 1 from jadwal where id_kelas = v_id) then
    return app._err('Data kelas tidak dapat dihapus karena masih dipakai oleh data lain.');
  end if;
  delete from kelas where id_kelas = v_id;
  if not found then
    return app._err('Data kelas tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Data kelas berhasil dihapus.'));
end
$$;

-- ---------- Data Guru ----------
create or replace function app.a_guru_list(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_q    text := trim(coalesce(p->>'q', ''));
  v_data jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id_guru', id_guru, 'nip', nip, 'nama_guru', nama_guru, 'no_hp', coalesce(no_hp, '')) order by nama_guru), '[]'::jsonb) into v_data
  from guru
  where (nama_guru ilike '%' || v_q || '%' or nip ilike '%' || v_q || '%');
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_guru_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_nip  text := trim(coalesce(p->>'nip', ''));
  v_nama text := trim(coalesce(p->>'nama_guru', ''));
  v_hp   text := trim(coalesce(p->>'no_hp', ''));
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_nip = '' or char_length(v_nip) > 18 then
    return app._err('NIP wajib diisi (maksimal 18 karakter).');
  end if;
  if v_nama = '' or char_length(v_nama) > 120 then
    return app._err('Nama guru wajib diisi (maksimal 120 karakter).');
  end if;
  if v_hp <> '' and v_hp !~ '^[0-9+]{6,15}$' then
    return app._err('Nomor HP tidak valid.');
  end if;
  if exists (select 1 from guru where nip = v_nip and id_guru <> v_id) then
    return app._err('NIP sudah terdaftar. Gunakan NIP lain.');
  end if;
  if v_id > 0 then
    update guru set nip = v_nip, nama_guru = v_nama, no_hp = nullif(v_hp, '') where id_guru = v_id;
    if not found then
      return app._err('Data guru tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Data guru berhasil diperbarui.'));
  end if;
  insert into guru (nip, nama_guru, no_hp) values (v_nip, v_nama, nullif(v_hp, ''));
  return app._ok(jsonb_build_object('message', 'Data guru berhasil ditambahkan.'));
end
$$;

create or replace function app.a_guru_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if exists (select 1 from jadwal where id_guru = v_id) or exists (select 1 from keterlambatan where id_guru = v_id) then
    return app._err('Data guru tidak dapat dihapus karena masih dipakai oleh data lain.');
  end if;
  delete from guru where id_guru = v_id;
  if not found then
    return app._err('Data guru tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Data guru berhasil dihapus.'));
end
$$;

-- ---------- Mata Pelajaran ----------
create or replace function app.a_mapel_list(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_data jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id_mapel', id_mapel, 'nama_mapel', nama_mapel) order by nama_mapel), '[]'::jsonb) into v_data from mata_pelajaran;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_mapel_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_nama text := trim(coalesce(p->>'nama_mapel', ''));
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_nama = '' or char_length(v_nama) > 60 then
    return app._err('Nama mata pelajaran wajib diisi (maksimal 60 karakter).');
  end if;
  if exists (select 1 from mata_pelajaran where nama_mapel = v_nama and id_mapel <> v_id) then
    return app._err('Nama mata pelajaran sudah ada.');
  end if;
  if v_id > 0 then
    update mata_pelajaran set nama_mapel = v_nama where id_mapel = v_id;
    if not found then
      return app._err('Mata pelajaran tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Mata pelajaran berhasil diperbarui.'));
  end if;
  insert into mata_pelajaran (nama_mapel) values (v_nama);
  return app._ok(jsonb_build_object('message', 'Mata pelajaran berhasil ditambahkan.'));
end
$$;

create or replace function app.a_mapel_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if exists (select 1 from jadwal where id_mapel = v_id) then
    return app._err('Mata pelajaran tidak dapat dihapus karena masih dipakai oleh data lain.');
  end if;
  delete from mata_pelajaran where id_mapel = v_id;
  if not found then
    return app._err('Mata pelajaran tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Mata pelajaran berhasil dihapus.'));
end
$$;

-- ---------- Jadwal Pelajaran ----------
create or replace function app.a_jadwal_list(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role  text := u.role;
  v_kelas int  := coalesce((p->>'kelas')::int, 0);
  v_data  jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id_jadwal', id_jadwal, 'id_kelas', id_kelas, 'id_mapel', id_mapel, 'id_guru', id_guru,
      'nama_kelas', nama_kelas, 'hari', hari, 'jam_mulai', jam_mulai, 'jam_selesai', jam_selesai,
      'nama_mapel', nama_mapel, 'nama_guru', nama_guru)
      order by nama_kelas, array_position(array['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], hari), jam_mulai), '[]'::jsonb) into v_data
  from (
    select j.id_jadwal, j.id_kelas, j.id_mapel, j.id_guru, k.nama_kelas, j.hari,
           to_char(j.jam_mulai, 'HH24:MI') as jam_mulai, to_char(j.jam_selesai, 'HH24:MI') as jam_selesai,
           m.nama_mapel, g.nama_guru
    from jadwal j
    join kelas k on k.id_kelas = j.id_kelas
    join mata_pelajaran m on m.id_mapel = j.id_mapel
    join guru g on g.id_guru = j.id_guru
    where v_kelas = 0 or j.id_kelas = v_kelas
    order by k.nama_kelas, array_position(array['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], j.hari), j.jam_mulai
  ) jd;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_jadwal_get(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_d    jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select jsonb_build_object('id_jadwal', id_jadwal, 'id_kelas', id_kelas, 'id_mapel', id_mapel, 'id_guru', id_guru,
      'hari', hari, 'jam_mulai', to_char(jam_mulai, 'HH24:MI'), 'jam_selesai', to_char(jam_selesai, 'HH24:MI'))
  into v_d from jadwal where id_jadwal = v_id;
  if v_d is null then
    return app._err('Jadwal tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('data', v_d));
end
$$;

create or replace function app.a_jadwal_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role    text := u.role;
  v_id      int  := coalesce((p->>'id')::int, 0);
  v_kelas   int  := coalesce((p->>'id_kelas')::int, 0);
  v_mapel   int  := coalesce((p->>'id_mapel')::int, 0);
  v_guru    int  := coalesce((p->>'id_guru')::int, 0);
  v_hari    text := coalesce(p->>'hari', '');
  v_mulai   time := app._jam_valid(p->>'jam_mulai');
  v_selesai time := app._jam_valid(p->>'jam_selesai');
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if not exists (select 1 from kelas where id_kelas = v_kelas) then
    return app._err('Kelas wajib dipilih.');
  end if;
  if not exists (select 1 from mata_pelajaran where id_mapel = v_mapel) then
    return app._err('Mata pelajaran wajib dipilih.');
  end if;
  if not exists (select 1 from guru where id_guru = v_guru) then
    return app._err('Guru wajib dipilih.');
  end if;
  if v_hari not in ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu') then
    return app._err('Hari wajib dipilih.');
  end if;
  if v_mulai is null or v_selesai is null then
    return app._err('Jam mulai dan selesai wajib diisi.');
  end if;
  if v_selesai <= v_mulai then
    return app._err('Jam selesai harus lebih besar dari jam mulai.');
  end if;

  if v_id > 0 then
    update jadwal set id_kelas = v_kelas, id_mapel = v_mapel, id_guru = v_guru, hari = v_hari,
      jam_mulai = v_mulai, jam_selesai = v_selesai
    where id_jadwal = v_id;
    if not found then
      return app._err('Jadwal tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Jadwal berhasil diperbarui.'));
  end if;
  insert into jadwal (id_kelas, id_mapel, id_guru, hari, jam_mulai, jam_selesai)
  values (v_kelas, v_mapel, v_guru, v_hari, v_mulai, v_selesai);
  return app._ok(jsonb_build_object('message', 'Jadwal berhasil ditambahkan.'));
end
$$;

create or replace function app.a_jadwal_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  delete from jadwal where id_jadwal = v_id;
  if not found then
    return app._err('Jadwal tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Jadwal berhasil dihapus (beserta data presensinya).'));
end
$$;

-- ---------- Pengguna ----------
create or replace function app.a_pengguna_list(u pengguna) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_data jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id_pengguna', id_pengguna, 'username', username, 'nama', nama, 'role', role, 'id_guru', id_guru, 'nama_guru', coalesce(nama_guru, '')) order by role, nama), '[]'::jsonb) into v_data
  from (
    select us.id_pengguna, us.username, us.nama, us.role, us.id_guru, g.nama_guru
    from pengguna us left join guru g on g.id_guru = us.id_guru
    order by us.role, us.nama
  ) pw;
  return app._ok(jsonb_build_object('data', v_data));
end
$$;

create or replace function app.a_pengguna_get(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_id   int  := coalesce((p->>'id')::int, 0);
  v_d    jsonb;
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  select jsonb_build_object('id_pengguna', id_pengguna, 'username', username, 'nama', nama, 'role', role, 'id_guru', id_guru)
  into v_d from pengguna where id_pengguna = v_id;
  if v_d is null then
    return app._err('Akun pengguna tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('data', v_d));
end
$$;

create or replace function app.a_pengguna_simpan(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role     text := u.role;
  v_uid      int  := u.id_pengguna;
  v_id       int  := coalesce((p->>'id')::int, 0);
  v_username text := trim(coalesce(p->>'username', ''));
  v_nama     text := trim(coalesce(p->>'nama', ''));
  v_ro       text := coalesce(p->>'role', '');
  v_idguru   int  := nullif(coalesce(p->>'id_guru', ''), '')::int;
  v_pass     text := coalesce(p->>'password', '');
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_username !~ '^[a-zA-Z0-9._-]{3,30}$' then
    return app._err('Username 3-30 karakter, hanya huruf, angka, titik, garis bawah, atau strip.');
  end if;
  if v_nama = '' or char_length(v_nama) > 100 then
    return app._err('Nama wajib diisi (maksimal 100 karakter).');
  end if;
  if v_ro not in ('admin', 'guru', 'guru_piket', 'guru_bk') then
    return app._err('Peran wajib dipilih.');
  end if;
  if v_ro = 'guru_piket' and v_idguru is null then
    return app._err('Peran Guru Piket wajib ditautkan ke salah satu data guru.');
  end if;
  if v_idguru is not null and not exists (select 1 from guru where id_guru = v_idguru) then
    return app._err('Data guru yang ditautkan tidak ditemukan.');
  end if;
  if v_id = 0 and char_length(v_pass) < 6 then
    return app._err('Password minimal 6 karakter.');
  end if;
  if v_id > 0 and v_pass <> '' and char_length(v_pass) < 6 then
    return app._err('Password baru minimal 6 karakter.');
  end if;
  if v_id = v_uid and v_ro <> 'admin' then
    return app._err('Anda tidak dapat mengubah peran akun sendiri menjadi non-admin.');
  end if;
  if exists (select 1 from pengguna where lower(username) = lower(v_username) and id_pengguna <> v_id) then
    return app._err('Username sudah digunakan. Pilih username lain.');
  end if;

  if v_id > 0 then
    if v_pass <> '' then
      update pengguna set username = v_username, nama = v_nama, role = v_ro, id_guru = v_idguru,
        password_hash = extensions.crypt(v_pass, extensions.gen_salt('bf', 10))
      where id_pengguna = v_id;
    else
      update pengguna set username = v_username, nama = v_nama, role = v_ro, id_guru = v_idguru
      where id_pengguna = v_id;
    end if;
    if not found then
      return app._err('Akun pengguna tidak ditemukan.');
    end if;
    return app._ok(jsonb_build_object('message', 'Akun pengguna berhasil diperbarui.'));
  end if;

  -- akun baru: validasi panjang password memakai v_id = 0 di atas
  insert into pengguna (username, password_hash, nama, role, id_guru)
  values (v_username, extensions.crypt(v_pass, extensions.gen_salt('bf', 10)), v_nama, v_ro, v_idguru);
  return app._ok(jsonb_build_object('message', 'Akun pengguna berhasil ditambahkan.'));
end
$$;

create or replace function app.a_pengguna_hapus(u pengguna, p jsonb) returns jsonb
language plpgsql as $$
declare
  v_role text := u.role;
  v_uid  int  := u.id_pengguna;
  v_id   int  := coalesce((p->>'id')::int, 0);
begin
  if v_role <> 'admin' then
    return app._err('Anda tidak memiliki akses untuk tindakan ini.');
  end if;
  if v_id = v_uid then
    return app._err('Anda tidak dapat menghapus akun yang sedang digunakan.');
  end if;
  delete from pengguna where id_pengguna = v_id;
  if not found then
    return app._err('Akun pengguna tidak ditemukan.');
  end if;
  return app._ok(jsonb_build_object('message', 'Akun pengguna berhasil dihapus.'));
end
$$;

-- ============================================================
-- PINTU MASUK TUNGGAL (satu-satunya fungsi yang bisa dipanggil
-- dari browser memakai anon key)
-- ============================================================
create or replace function public.api(
  p_token text default null,
  p_aksi  text default null,
  p_data  jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_u    pengguna%rowtype;
  v_data jsonb := coalesce(p_data, '{}'::jsonb);
begin
  if p_aksi = 'login' then
    return app.a_login(v_data);
  end if;

  select u.* into v_u
  from sesi s
  join pengguna u on u.id_pengguna = s.id_pengguna
  where s.token = p_token and s.kedaluwarsa > now();
  if not found then
    return jsonb_build_object('ok', false, 'sesi', true, 'error', 'Sesi berakhir. Silakan login kembali.');
  end if;

  case p_aksi
    when 'logout'           then return app.a_logout(p_token);
    when 'me'               then return app._ok(jsonb_build_object('user', app._user_json(v_u), 'tanggal', app._today()));
    when 'opsi'             then return app.a_opsi(v_u);
    when 'dashboard'        then return app.a_dashboard(v_u);
    when 'presensi_jadwal'  then return app.a_presensi_jadwal(v_u, v_data);
    when 'presensi_form'    then return app.a_presensi_form(v_u, v_data);
    when 'presensi_simpan'  then return app.a_presensi_simpan(v_u, v_data);
    when 'laporan'          then return app.a_laporan(v_u, v_data);
    when 'terlambat_list'   then return app.a_terlambat_list(v_u, v_data);
    when 'terlambat_get'    then return app.a_terlambat_get(v_u, v_data);
    when 'terlambat_simpan' then return app.a_terlambat_simpan(v_u, v_data);
    when 'terlambat_hapus'  then return app.a_terlambat_hapus(v_u, v_data);
    when 'catat_info'       then return app.a_catat_info(v_u);
    when 'catat_simpan'     then return app.a_catat_simpan(v_u, v_data);
    when 'kartu'            then return app.a_kartu(v_u, v_data);
    when 'siswa_list'       then return app.a_siswa_list(v_u, v_data);
    when 'siswa_get'        then return app.a_siswa_get(v_u, v_data);
    when 'siswa_simpan'     then return app.a_siswa_simpan(v_u, v_data);
    when 'siswa_hapus'      then return app.a_siswa_hapus(v_u, v_data);
    when 'kelas_list'       then return app.a_kelas_list(v_u);
    when 'kelas_simpan'     then return app.a_kelas_simpan(v_u, v_data);
    when 'kelas_hapus'      then return app.a_kelas_hapus(v_u, v_data);
    when 'guru_list'        then return app.a_guru_list(v_u, v_data);
    when 'guru_simpan'      then return app.a_guru_simpan(v_u, v_data);
    when 'guru_hapus'       then return app.a_guru_hapus(v_u, v_data);
    when 'mapel_list'       then return app.a_mapel_list(v_u);
    when 'mapel_simpan'     then return app.a_mapel_simpan(v_u, v_data);
    when 'mapel_hapus'      then return app.a_mapel_hapus(v_u, v_data);
    when 'jadwal_list'      then return app.a_jadwal_list(v_u, v_data);
    when 'jadwal_get'       then return app.a_jadwal_get(v_u, v_data);
    when 'jadwal_simpan'    then return app.a_jadwal_simpan(v_u, v_data);
    when 'jadwal_hapus'     then return app.a_jadwal_hapus(v_u, v_data);
    when 'pengguna_list'    then return app.a_pengguna_list(v_u);
    when 'pengguna_get'     then return app.a_pengguna_get(v_u, v_data);
    when 'pengguna_simpan'  then return app.a_pengguna_simpan(v_u, v_data);
    when 'pengguna_hapus'   then return app.a_pengguna_hapus(v_u, v_data);
    else return jsonb_build_object('ok', false, 'error', 'Aksi tidak dikenal.');
  end case;
exception
  when others then
    return jsonb_build_object('ok', false, 'error', 'Terjadi kesalahan pada server: ' || sqlerrm);
end
$$;

-- ============================================================
-- HAK AKSES
-- ============================================================
revoke all on schema app from public;
revoke execute on all functions in schema app from public;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant execute on function public.api(text, text, jsonb) to anon, authenticated;

-- Minta PostgREST (API Supabase) memuat ulang daftar fungsi
notify pgrst, 'reload schema';
