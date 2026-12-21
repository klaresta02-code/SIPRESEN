/* ============================================================
   SIPRESEN - Sistem Presensi & Keterlambatan Siswa
   Aplikasi halaman tunggal (static) untuk GitHub Pages + Supabase.
   Seluruh data diambil lewat satu fungsi RPC database: public.api()
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Konstanta ---------- */
  const CFG = Object.assign(
    { SUPABASE_URL: '', SUPABASE_ANON_KEY: '', APP_ENV: 'production' },
    window.SIPRESEN_CONFIG || {}
  );
  const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const STATUS_LIST = ['Hadir', 'Izin', 'Sakit', 'Alpa'];
  const WARNA_STATUS = { Hadir: 'success', Izin: 'info', Sakit: 'warning', Alpa: 'danger' };
  const IKON_STATUS = { Hadir: 'bi-check-circle', Izin: 'bi-envelope-check', Sakit: 'bi-thermometer-half', Alpa: 'bi-x-circle' };
  const ROLE_LABEL = { admin: 'Admin', guru: 'Guru', guru_piket: 'Guru Piket', guru_bk: 'Guru BK' };
  const ROLE_WARNA = { admin: 'primary', guru: 'info', guru_piket: 'warning', guru_bk: 'success' };
  const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const IKON_FLASH = {
    success: 'bi-check-circle-fill',
    danger: 'bi-exclamation-triangle-fill',
    warning: 'bi-exclamation-circle-fill',
    info: 'bi-info-circle-fill'
  };
  const CDN = {
    scan: 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
    qr: 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
  };

  /* ---------- Status aplikasi ---------- */
  const S = {
    token: localStorage.getItem('sipresen_token') || null,
    user: null,
    today: null,
    flash: null,
    onDelete: null,
    pendingDelete: null,
    cleanup: null
  };
  try { S.user = JSON.parse(localStorage.getItem('sipresen_user') || 'null'); } catch (e) { S.user = null; }
  if (!S.token || !S.user) { S.token = null; S.user = null; }

  function simpanSesi() {
    if (S.token) localStorage.setItem('sipresen_token', S.token); else localStorage.removeItem('sipresen_token');
    if (S.user) localStorage.setItem('sipresen_user', JSON.stringify(S.user)); else localStorage.removeItem('sipresen_user');
  }

  /* ---------- Koneksi Supabase ---------- */
  let sb = null;

  function konfigurasiValid() {
    return !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
      !/^GANTI/i.test(CFG.SUPABASE_URL) && !/^GANTI/i.test(CFG.SUPABASE_ANON_KEY));
  }

  function getSb() {
    if (!konfigurasiValid()) {
      const e = new Error('Aplikasi belum terhubung ke database Supabase. Isi SUPABASE_URL dan SUPABASE_ANON_KEY di file assets/config.js (lihat README.md).');
      e.konfigurasi = true;
      throw e;
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Pustaka Supabase gagal dimuat. Pastikan perangkat terhubung internet, lalu muat ulang halaman.');
    }
    if (!sb) sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    return sb;
  }

  async function api(aksi, data) {
    const client = getSb();
    let res, error;
    try {
      const out = await client.rpc('api', { p_token: S.token, p_aksi: aksi, p_data: data || {} });
      res = out.data; error = out.error;
    } catch (e) {
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
    }
    if (error) {
      const msg = error.message || '';
      if (/could not find the function|schema cache|does not exist/i.test(msg)) {
        throw new Error('Fungsi api() belum ada di database. Jalankan file database/supabase.sql di SQL Editor Supabase (lihat README.md).');
      }
      if (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg)) {
        throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
      }
      throw new Error('Gagal memproses permintaan: ' + (msg || 'kesalahan tidak diketahui'));
    }
    if (res && res.sesi) {
      sesiBerakhir(res.error);
      const err = new Error(res.error || 'Sesi berakhir. Silakan login kembali.');
      err.sesi = true;
      if (parseHash().path !== '/login') location.replace('#/login');
      throw err;
    }
    return res || { ok: false, error: 'Tidak ada respons dari server.' };
  }

  function sesiBerakhir(pesan) {
    S.token = null; S.user = null; sb = null;
    simpanSesi();
    S.flash = { tipe: 'warning', teks: pesan || 'Sesi berakhir. Silakan login kembali.' };
  }

  /* ---------- Utilitas DOM & format ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function toInt(v) {
    const n = parseInt(v, 10);
    return isNaN(n) ? 0 : n;
  }

  function flash(tipe, teks) {
    S.flash = { tipe: tipe || 'danger', teks: teks || '' };
  }

  function flashHtml() {
    if (!S.flash) return '';
    const f = S.flash; S.flash = null;
    const tipe = IKON_FLASH[f.tipe] ? f.tipe : 'info';
    return '<div class="alert alert-' + tipe + ' alert-dismissible fade show shadow-sm" role="alert">' +
      '<i class="bi ' + IKON_FLASH[tipe] + ' me-2"></i>' + esc(f.teks) +
      '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Tutup"></button></div>';
  }

  function tglIndo(iso) {
    if (!iso) return '-';
    const p = String(iso).slice(0, 10).split('-');
    const y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (!y || !m || !d) return esc(iso);
    return d + ' ' + BULAN_PENDEK[m - 1] + ' ' + y;
  }

  function tanggalLengkap(iso) {
    if (!iso) return '';
    const p = String(iso).slice(0, 10).split('-');
    const y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (!y || !m || !d) return '';
    const dt = new Date(y, m - 1, d);
    return NAMA_HARI[dt.getDay()] + ', ' + d + ' ' + BULAN_PANJANG[m - 1] + ' ' + y;
  }

  function localToday() {
    const now = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate());
  }

  function jam(v) { return String(v || '').slice(0, 5); }

  const badgeStatus = (st) => '<span class="badge text-bg-' + (WARNA_STATUS[st] || 'secondary') + '">' + esc(st) + '</span>';
  const badgeKelas = (nama) => '<span class="badge text-bg-light border">' + esc(nama) + '</span>';
  const warnaPersen = (p) => (p >= 90 ? 'success' : p >= 75 ? 'warning' : 'danger');
  const strip = '<span class="text-muted">-</span>';
  const kosongAtau = (v, fn) => (v ? (fn ? fn(v) : esc(v)) : strip);

  function barisKosong(colspan, pesan) {
    return '<tr><td colspan="' + colspan + '" class="text-center text-muted py-4">' +
      '<i class="bi bi-inbox fs-3 d-block mb-1 opacity-50"></i>' + esc(pesan || 'Belum ada data.') + '</td></tr>';
  }

  function pesanError(list) {
    return (list || []).map((er) =>
      '<div class="alert alert-danger py-2" role="alert"><i class="bi bi-exclamation-triangle-fill me-1"></i>' + esc(er) + '</div>'
    ).join('');
  }

  function opsi(rows, idKey, namaKey, selected) {
    const sel = selected === null || selected === undefined ? '' : String(selected);
    return (rows || []).map((r) =>
      '<option value="' + esc(r[idKey]) + '"' + (String(r[idKey]) === sel ? ' selected' : '') + '>' + esc(r[namaKey]) + '</option>'
    ).join('');
  }

  const btnEdit = (href, label) =>
    '<a href="' + href + '" class="btn btn-sm btn-outline-primary"><i class="bi bi-pencil"></i> ' + (label || 'Edit') + '</a>';

  const btnHapus = (id, nama) =>
    '<button type="button" class="btn btn-sm btn-outline-danger btn-hapus" data-bs-toggle="modal" data-bs-target="#modalHapus" ' +
    'data-id="' + esc(id) + '" data-nama="' + esc(nama) + '"><i class="bi bi-trash"></i> Hapus</button>';

  const statCard = (ikon, warna, nilai, label) =>
    '<div class="card stat-card"><div class="stat-icon ' + warna + '"><i class="bi ' + ikon + '"></i></div>' +
    '<div><div class="stat-nilai">' + esc(nilai) + '</div><div class="stat-label">' + esc(label) + '</div></div></div>';

  function sibuk(btn, fn) {
    if (btn && btn.disabled) return;
    const teksAsli = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>Memproses...';
    }
    Promise.resolve().then(fn).catch((e) => {
      flash('danger', e && e.message ? e.message : 'Terjadi kesalahan.');
      render();
    }).finally(() => {
      if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = teksAsli; }
    });
  }

  const dimuat = {};
  function loadScript(src) {
    if (dimuat[src]) return dimuat[src];
    dimuat[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { delete dimuat[src]; reject(new Error('Gagal memuat pustaka dari internet. Pastikan perangkat terhubung internet lalu muat ulang halaman.')); };
      document.head.appendChild(s);
    });
    return dimuat[src];
  }

  /* ---------- Router (hash) ---------- */
  function parseHash() {
    let h = location.hash.replace(/^#\/?/, '');
    const qi = h.indexOf('?');
    const rawPath = qi >= 0 ? h.slice(0, qi) : h;
    const params = {};
    if (qi >= 0) {
      new URLSearchParams(h.slice(qi + 1)).forEach((v, k) => { params[k] = v; });
    }
    let path = '/' + rawPath.replace(/^\/+|\/+$/g, '');
    if (path === '/') path = '/login';
    return { path, params };
  }

  function hashOf(path, params) {
    const qs = new URLSearchParams();
    Object.keys(params || {}).forEach((k) => {
      const v = params[k];
      if (v !== undefined && v !== null && v !== '' && v !== 0 && v !== '0' && v !== false) qs.set(k, v);
    });
    const s = qs.toString();
    return '#' + path + (s ? '?' + s : '');
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ---------- Kerangka halaman (sidebar + topbar + footer) ---------- */
  function menuUntuk(role) {
    const menu = [{ hash: '#/dashboard', label: 'Dashboard', icon: 'bi-speedometer2', aktif: 'dashboard' }];
    if (['admin', 'guru', 'guru_piket'].indexOf(role) >= 0) {
      menu.push({ grup: 'Presensi' });
      menu.push({ hash: '#/presensi', label: 'Input Presensi', icon: 'bi-clipboard-check', aktif: 'presensi' });
      menu.push({ hash: '#/laporan', label: 'Laporan Kehadiran', icon: 'bi-bar-chart-line', aktif: 'laporan' });
    }
    if (['admin', 'guru_piket', 'guru_bk'].indexOf(role) >= 0) {
      menu.push({ grup: 'Keterlambatan' });
      if (role === 'guru_piket') menu.push({ hash: '#/catat-terlambat', label: 'Catat Terlambat', icon: 'bi-qr-code-scan', aktif: 'catat' });
      menu.push({ hash: '#/keterlambatan', label: 'Data Keterlambatan', icon: 'bi-clock-history', aktif: 'keterlambatan' });
      if (role === 'admin') menu.push({ hash: '#/kartu', label: 'Kartu Barcode', icon: 'bi-upc-scan', aktif: 'kartu' });
    }
    if (role === 'admin') {
      menu.push({ grup: 'Data Master' });
      menu.push({ hash: '#/siswa', label: 'Data Siswa', icon: 'bi-people', aktif: 'siswa' });
      menu.push({ hash: '#/kelas', label: 'Data Kelas', icon: 'bi-building', aktif: 'kelas' });
      menu.push({ hash: '#/guru', label: 'Data Guru', icon: 'bi-person-badge', aktif: 'guru' });
      menu.push({ hash: '#/mapel', label: 'Mata Pelajaran', icon: 'bi-book', aktif: 'mapel' });
      menu.push({ hash: '#/jadwal', label: 'Jadwal Pelajaran', icon: 'bi-calendar3', aktif: 'jadwal' });
      menu.push({ hash: '#/pengguna', label: 'Pengguna', icon: 'bi-person-gear', aktif: 'pengguna' });
    }
    return menu;
  }

  function layout(judul, aktif, html) {
    const u = S.user;
    const inisial = String(u.nama || '?').trim().charAt(0).toUpperCase() || '?';
    const role = ROLE_LABEL[u.role] || u.role;
    document.title = judul + ' · SIPRESEN';

    const nav = menuUntuk(u.role).map((m) => {
      if (m.grup) return '<div class="nav-grup">' + esc(m.grup) + '</div>';
      return '<a class="nav-item-link' + (aktif === m.aktif ? ' active' : '') + '" href="' + m.hash + '">' +
        '<i class="bi ' + m.icon + '"></i><span>' + esc(m.label) + '</span></a>';
    }).join('');

    const brand = '<span class="brand-icon"><i class="bi bi-clipboard2-check-fill"></i></span>' +
      '<span class="brand-text"><strong>SIPRESEN</strong><small>Presensi &amp; Keterlambatan</small></span>';

    $('#app').innerHTML =
      '<div class="app-wrapper">' +
        '<aside class="sidebar offcanvas-lg offcanvas-start" tabindex="-1" id="sidebar" aria-label="Menu utama">' +
          '<div class="offcanvas-header">' +
            '<a class="sidebar-brand" href="#/dashboard">' + brand + '</a>' +
            '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas" data-bs-target="#sidebar" aria-label="Tutup menu"></button>' +
          '</div>' +
          '<div class="sidebar-brand d-none d-lg-flex"><a class="sidebar-brand-link" href="#/dashboard">' + brand + '</a></div>' +
          '<div class="offcanvas-body sidebar-body">' +
            '<nav class="sidebar-nav">' + nav + '</nav>' +
            '<div class="sidebar-foot d-none d-lg-flex flex-column align-items-start gap-1">' +
              (u.nama_sekolah ? '<span class="fw-semibold small text-truncate w-100" style="color:#e2e8f0"><i class="bi bi-building me-2"></i>' + esc(u.nama_sekolah) + '</span>' : '') +
              '<span><i class="bi bi-calendar3 me-2"></i>' + esc(tanggalLengkap(S.today || localToday())) + '</span></div>' +
          '</div>' +
        '</aside>' +
        '<div class="app-main">' +
          '<header class="topbar d-print-none">' +
            '<button class="btn btn-icon d-lg-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebar" aria-controls="sidebar" aria-label="Buka menu"><i class="bi bi-list fs-4"></i></button>' +
            '<h1 class="topbar-title">' + esc(judul) + '</h1>' +
            '<div class="dropdown ms-auto">' +
              '<button class="btn user-chip dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">' +
                '<span class="avatar">' + esc(inisial) + '</span>' +
                '<span class="d-none d-sm-flex flex-column text-start lh-1"><span class="fw-semibold small">' + esc(u.nama) + '</span>' +
                '<span class="text-muted" style="font-size:.72rem">' + esc(role) + '</span></span>' +
              '</button>' +
              '<ul class="dropdown-menu dropdown-menu-end shadow-sm border-0">' +
                '<li class="px-3 py-2"><div class="fw-semibold">' + esc(u.nama) + '</div>' +
                '<div class="small text-muted">@' + esc(u.username) + ' &middot; ' + esc(role) + '</div>' +
                (u.nama_sekolah ? '<div class="small text-muted mt-1"><i class="bi bi-building me-1"></i>' + esc(u.nama_sekolah) + (u.kode_sekolah ? ' <span class="badge text-bg-light border">' + esc(u.kode_sekolah) + '</span>' : '') + '</div>' : '') + '</li>' +
                '<li><hr class="dropdown-divider"></li>' +
                '<li><a class="dropdown-item text-danger" href="#/logout"><i class="bi bi-box-arrow-right me-2"></i>Keluar</a></li>' +
              '</ul>' +
            '</div>' +
          '</header>' +
          '<main class="app-content">' + flashHtml() + html + '</main>' +
          '<footer class="app-footer d-print-none">SIPRESEN &middot; Sistem Presensi &amp; Keterlambatan Siswa &copy; ' + new Date().getFullYear() + '</footer>' +
        '</div>' +
      '</div>' +
      '<div class="modal fade" id="modalHapus" tabindex="-1" aria-hidden="true">' +
        '<div class="modal-dialog modal-dialog-centered">' +
          '<form id="formHapus" class="modal-content border-0 shadow">' +
            '<div class="modal-header border-0 pb-0"><h5 class="modal-title"><i class="bi bi-exclamation-triangle text-danger me-2"></i>Konfirmasi Hapus</h5>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>' +
            '<div class="modal-body">Yakin ingin menghapus <b id="hapusNama"></b>?<br><span class="text-muted small">Tindakan ini tidak dapat dibatalkan.</span></div>' +
            '<div class="modal-footer border-0 pt-0"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button>' +
            '<button type="submit" class="btn btn-danger"><i class="bi bi-trash me-1"></i>Ya, Hapus</button></div>' +
          '</form>' +
        '</div>' +
      '</div>';

    // Tutup menu samping (mode HP) setelah berpindah halaman
    const sbEl = document.getElementById('sidebar');
    if (sbEl && window.bootstrap) {
      const oc = window.bootstrap.Offcanvas.getInstance(sbEl);
      if (oc) oc.hide();
    }
    window.scrollTo(0, 0);
  }

  const halamanError = (pesan) =>
    '<div class="alert alert-danger" role="alert"><i class="bi bi-exclamation-triangle-fill me-2"></i>' + esc(pesan) + '</div>' +
    '<a href="#/dashboard" class="btn btn-primary"><i class="bi bi-house me-1"></i>Kembali ke Dashboard</a>';

  /* ---------- Render utama ---------- */
  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    if (S.cleanup) { try { S.cleanup(); } catch (e) { /* abaikan */ } S.cleanup = null; }
    S.onDelete = null; S.pendingDelete = null;

    const { path, params } = parseHash();

    if (path === '/logout') { await doLogout(); return; }

    if (!S.token || !S.user) {
      if (path !== '/login') { location.replace('#/login'); return; }
      renderLogin();
      return;
    }
    if (path === '/login') { location.replace('#/dashboard'); return; }

    const def = ROUTES[path];
    if (!def) { flash('warning', 'Halaman tidak ditemukan.'); go('#/dashboard'); return; }
    if (def.roles && def.roles.indexOf(S.user.role) < 0) {
      flash('warning', 'Anda tidak memiliki akses ke halaman tersebut.');
      go('#/dashboard');
      return;
    }

    try {
      const v = await def.view(params);
      if (seq !== renderSeq || !v) return;
      layout(v.judul, v.aktif || '', v.html);
      if (v.after) v.after(params);
    } catch (e) {
      if (seq !== renderSeq) return;
      if (e && e.sesi) return;
      if (e && e.konfigurasi) {
        S.token = null; S.user = null; simpanSesi();
        S.flash = { tipe: 'warning', teks: e.message };
        if (parseHash().path !== '/login') location.replace('#/login'); else renderLogin();
        return;
      }
      layout('Terjadi Kesalahan', '', halamanError(e && e.message ? e.message : 'Terjadi kesalahan.'));
    }
  }

  async function doLogout() {
    try { if (S.token && konfigurasiValid()) await api('logout'); } catch (e) { /* abaikan */ }
    S.token = null; S.user = null; sb = null;
    simpanSesi();
    flash('info', 'Anda telah keluar dari aplikasi.');
    if (location.hash === '#/login') render(); else location.replace('#/login');
  }

  /* ---------- Halaman login ---------- */
  function renderLogin() {
    document.title = 'Masuk · SIPRESEN';
    const tampilDemo = CFG.APP_ENV !== 'production';
    const akunDemo = [
      ['DEMO', 'admin', 'admin123', 'Admin'],
      ['DEMO', 'guru', 'guru123', 'Guru'],
      ['DEMO', 'piket', 'piket123', 'Guru Piket'],
      ['DEMO', 'bk', 'bk123', 'Guru BK']
    ];
    const pesanAwal = flashHtml();
    const demo = tampilDemo
      ? '<div class="demo-box"><div class="fw-semibold small mb-2"><i class="bi bi-info-circle me-1 text-primary"></i>Akun demo <span class="text-muted fw-normal">(klik untuk mengisi otomatis)</span></div>' +
        '<div class="d-flex flex-wrap gap-2">' +
        akunDemo.map((a) => '<button type="button" class="demo-chip" data-s="' + a[0] + '" data-u="' + a[1] + '" data-p="' + a[2] + '">' + a[3] + ': <span class="fw-normal">' + a[1] + ' / ' + a[2] + '</span></button>').join('') +
        '</div></div>'
      : '';
    const peringatanKonfigurasi = konfigurasiValid() ? '' :
      '<div class="alert alert-warning py-2 small" role="alert"><i class="bi bi-exclamation-triangle-fill me-2"></i>' +
      'Aplikasi belum terhubung ke database. Buka file <b>assets/config.js</b>, isi <b>SUPABASE_URL</b> dan <b>SUPABASE_ANON_KEY</b> dari project Supabase Anda, ' +
      'lalu jalankan file <b>database/supabase.sql</b> di SQL Editor Supabase. Panduan lengkap ada di README.md.</div>';

    $('#app').innerHTML =
      '<div class="login-page"><main class="login-card"><div class="row g-0">' +
        '<div class="col-lg-6 d-none d-lg-flex login-left">' +
          '<div>' +
            '<div class="login-brand mb-4"><span class="brand-icon"><i class="bi bi-clipboard2-check-fill"></i></span>' +
              '<div class="lh-1"><strong style="letter-spacing:.08em;font-size:1.1rem">SIPRESEN</strong><br>' +
              '<small style="color:#c7d2fe">Sistem Presensi &amp; Keterlambatan Siswa</small></div></div>' +
            '<h1 class="login-title mb-2">Satu pintu untuk<br>presensi &amp; kedisiplinan siswa.</h1>' +
            '<p class="mb-4" style="color:#c7d2fe;font-size:.9rem">Kelola kehadiran kelas, catat siswa terlambat dengan scan barcode, dan pantau siswa yang perlu pembinaan dalam satu aplikasi.</p>' +
            '<div class="login-feature"><span class="ikon"><i class="bi bi-clipboard-check"></i></span><div><strong>Presensi kelas</strong><span>Isi kehadiran per jadwal &amp; lihat rekap otomatis</span></div></div>' +
            '<div class="login-feature"><span class="ikon"><i class="bi bi-qr-code-scan"></i></span><div><strong>Catat keterlambatan</strong><span>Scan barcode siswa, simpan dalam hitungan detik</span></div></div>' +
            '<div class="login-feature"><span class="ikon"><i class="bi bi-person-exclamation"></i></span><div><strong>Pembinaan BK</strong><span>Deteksi dini siswa dengan keterlambatan berulang</span></div></div>' +
          '</div>' +
          '<div class="small" style="color:#c7d2fe">&copy; ' + new Date().getFullYear() + ' SIPRESEN</div>' +
        '</div>' +
        '<div class="col-lg-6 login-right d-flex flex-column justify-content-center">' +
          '<div class="d-lg-none d-flex align-items-center gap-2 mb-4">' +
            '<span class="brand-icon" style="background:linear-gradient(135deg,#6366f1,#8b5cf6)"><i class="bi bi-clipboard2-check-fill"></i></span>' +
            '<div class="lh-1"><strong style="letter-spacing:.08em">SIPRESEN</strong><br><small class="text-muted">Presensi &amp; Keterlambatan</small></div>' +
          '</div>' +
          '<h2 class="h4 fw-bold mb-1">Selamat datang kembali</h2>' +
          '<p class="text-muted mb-4 small">Masuk dengan akun yang diberikan admin sekolah.</p>' +
          '<div id="loginError">' + pesanAwal + peringatanKonfigurasi + '</div>' +
          '<form id="formLogin" method="post" autocomplete="off" novalidate>' +
            '<div class="mb-3"><label class="form-label" for="kodeSekolah">Kode Sekolah</label>' +
              '<div class="input-group"><span class="input-group-text bg-white border-end-0" style="border-radius:10px 0 0 10px"><i class="bi bi-building text-muted"></i></span>' +
              '<input type="text" id="kodeSekolah" name="kode_sekolah" class="form-control border-start-0 text-uppercase" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Masukkan kode sekolah"></div>' +
              '<div class="form-text">Kode sekolah diberikan oleh admin sekolah Anda.</div></div>' +
            '<div class="mb-3"><label class="form-label" for="username">Username</label>' +
              '<div class="input-group"><span class="input-group-text bg-white border-end-0" style="border-radius:10px 0 0 10px"><i class="bi bi-person text-muted"></i></span>' +
              '<input type="text" id="username" name="username" class="form-control border-start-0" required autocomplete="username" placeholder="Masukkan username"></div></div>' +
            '<div class="mb-4"><label class="form-label" for="password">Password</label>' +
              '<div class="input-group"><span class="input-group-text bg-white border-end-0" style="border-radius:10px 0 0 10px"><i class="bi bi-lock text-muted"></i></span>' +
              '<input type="password" id="password" name="password" class="form-control border-start-0" required autocomplete="current-password" placeholder="Masukkan password">' +
              '<button class="btn btn-outline-secondary" type="button" id="lihatPassword" aria-label="Tampilkan password" style="border-radius:0 10px 10px 0"><i class="bi bi-eye"></i></button></div></div>' +
            '<button type="submit" id="btnMasuk" class="btn btn-primary w-100 py-2"><i class="bi bi-box-arrow-in-right me-1"></i>Masuk</button>' +
          '</form>' + demo +
        '</div>' +
      '</div></main></div>';

    const inpKode = $('#kodeSekolah');
    const inpUser = $('#username');
    const inpPass = $('#password');
    if (inpKode) inpKode.focus();
    if (inpKode) inpKode.addEventListener('input', () => {
      inpKode.value = inpKode.value.toUpperCase().replace(/\s+/g, '');
    });

    $('#lihatPassword').addEventListener('click', function () {
      const tampil = inpPass.type === 'password';
      inpPass.type = tampil ? 'text' : 'password';
      this.querySelector('i').className = tampil ? 'bi bi-eye-slash' : 'bi bi-eye';
    });

    $$('.demo-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        inpKode.value = chip.dataset.s || '';
        inpUser.value = chip.dataset.u;
        inpPass.value = chip.dataset.p;
        inpPass.focus();
      });
    });

    $('#formLogin').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const kode = inpKode.value.trim().toUpperCase();
      const username = inpUser.value.trim();
      const password = inpPass.value;
      const kotak = $('#loginError');
      const tampilPesan = (tipe, teks) => {
        kotak.innerHTML = '<div class="alert alert-' + tipe + ' py-2 d-flex align-items-center" role="alert">' +
          '<i class="bi ' + (IKON_FLASH[tipe] || 'bi-info-circle-fill') + ' me-2"></i><span>' + esc(teks) + '</span></div>';
      };
      if (!kode) { tampilPesan('danger', 'Kode sekolah wajib diisi.'); inpKode.focus(); return; }
      if (!username || !password) { tampilPesan('danger', 'Username dan password wajib diisi.'); return; }
      const btn = $('#btnMasuk');
      sibuk(btn, async () => {
        try {
          const r = await api('login', { kode_sekolah: kode, username: username, password: password });
          if (!r.ok) { tampilPesan(r.tipe || 'danger', r.error || 'Login gagal.'); inpPass.value = ''; inpPass.focus(); return; }
          S.token = r.token; S.user = r.user; S.today = r.tanggal || null; S.flash = null;
          simpanSesi();
          go('#/dashboard');
        } catch (e) {
          if (e && e.sesi) { tampilPesan('warning', e.message); return; }
          tampilPesan('danger', e && e.message ? e.message : 'Login gagal.');
        }
      });
    });
  }

  /* ---------- Dashboard ---------- */
  function badgeIsi(j) {
    const jml = toInt(j.jumlah_siswa), isi = toInt(j.terisi);
    if (jml === 0) return '<span class="badge text-bg-secondary">Tidak ada siswa</span>';
    if (isi >= jml) return '<span class="badge text-bg-success"><i class="bi bi-check2 me-1"></i>Lengkap ' + isi + '/' + jml + '</span>';
    if (isi > 0) return '<span class="badge text-bg-info">Sebagian ' + isi + '/' + jml + '</span>';
    return '<span class="badge text-bg-warning">Belum diisi</span>';
  }

  function barisJadwal(j, tanggal, suffix) {
    const terisi = toInt(j.terisi);
    return '<tr>' +
      '<td class="text-nowrap fw-semibold">' + esc(jam(j.jam_mulai)) + '–' + esc(jam(j.jam_selesai)) + '</td>' +
      '<td>' + badgeKelas(j.nama_kelas) + '</td>' +
      '<td>' + esc(j.nama_mapel) + '</td>' +
      '<td class="small text-muted">' + esc(j.nama_guru) + '</td>' +
      '<td>' + badgeIsi(j) + '</td>' +
      '<td class="text-end"><a class="btn btn-sm ' + (terisi > 0 ? 'btn-outline-primary' : 'btn-primary') +
        '" href="#/presensi?id_jadwal=' + toInt(j.id_jadwal) + '&tanggal=' + encodeURIComponent(tanggal) + '">' +
        (terisi > 0 ? 'Edit' : 'Isi Presensi') + (suffix || '') + '</a></td>' +
    '</tr>';
  }

  function dashAdmin(d) {
    const u = S.user;
    const tgl = tanggalLengkap(d.tanggal);
    const jml = d.jml || {};
    const perStatus = d.per_status || {};
    const total = STATUS_LIST.reduce((a, st) => a + toInt(perStatus[st]), 0);

    const kartu = [
      ['Siswa', jml.siswa, 'bi-people', 'soft-primary', '#/siswa'],
      ['Guru', jml.guru, 'bi-person-badge', 'soft-success', '#/guru'],
      ['Kelas', jml.kelas, 'bi-building', 'soft-warning', '#/kelas'],
      ['Mata Pelajaran', jml.mapel, 'bi-book', 'soft-info', '#/mapel'],
      ['Data Presensi', jml.presensi, 'bi-clipboard-check', 'soft-purple', '#/laporan'],
      ['Catatan Terlambat', jml.keterlambatan, 'bi-clock-history', 'soft-danger', '#/keterlambatan']
    ];
    const kartuHtml = kartu.map((k) =>
      '<div class="col"><a href="' + k[4] + '" class="text-decoration-none text-reset">' + statCard(k[2], k[3], toInt(k[1]), k[0]) + '</a></div>'
    ).join('');

    const statusHtml = STATUS_LIST.map((st) => {
      const n = toInt(perStatus[st]);
      const persen = total ? Math.round(n / total * 1000) / 10 : 0;
      return '<div class="col"><div class="status-card ' + st.toLowerCase() + '">' +
        '<i class="bi ' + IKON_STATUS[st] + ' bg-ikon"></i>' +
        '<div class="ket">Presensi ' + st + '</div>' +
        '<div class="nilai">' + n + '</div>' +
        '<div class="ket">' + persen + '% dari ' + total + ' data</div>' +
      '</div></div>';
    }).join('');

    const rekapKelas = d.rekap_kelas || [];
    const barisKelas = rekapKelas.map((r) =>
      '<div class="d-flex justify-content-between small mb-1"><span class="fw-semibold">' + esc(r.nama_kelas) + '</span>' +
      '<span class="text-muted">' + esc(r.persen) + '%</span></div>' +
      '<div class="progress mb-2" style="height:8px"><div class="progress-bar bg-' + warnaPersen(Number(r.persen)) +
      '" style="width:' + Number(r.persen) + '%"></div></div>'
    ).join('') || '<div class="text-muted text-center py-3">Belum ada data kelas.</div>';

    const terbaru = d.terbaru || [];
    const barisTerbaru = terbaru.map((r) =>
      '<tr><td class="text-nowrap">' + tglIndo(r.tanggal) + '</td>' +
      '<td>' + esc(r.nama_siswa) + '<div class="text-muted small">' + esc(r.nama_kelas) + '</div></td>' +
      '<td>' + esc(r.nama_mapel) + '</td><td>' + badgeStatus(r.status) + '</td></tr>'
    ).join('') || barisKosong(4, 'Belum ada data ketidakhadiran.');

    const terlambat = d.terlambat || [];
    const barisTerlambat = terlambat.map((r) =>
      '<tr><td class="text-nowrap">' + tglIndo(r.tanggal) + '</td><td>' + esc(jam(r.jam)) + '</td>' +
      '<td class="fw-semibold">' + esc(r.nama_siswa) + '</td><td>' + badgeKelas(r.nama_kelas) + '</td>' +
      '<td>' + esc(r.nama_guru) + '</td><td>' + kosongAtau(r.alasan) + '</td></tr>'
    ).join('') || barisKosong(6, 'Belum ada catatan keterlambatan.');

    return '<div class="page-head">' +
        '<p>Selamat datang, <b>' + esc(u.nama) + '</b> &middot; ' + esc(tgl) + '</p>' +
        '<div class="d-flex flex-wrap gap-2">' +
          '<a href="#/presensi" class="btn btn-primary"><i class="bi bi-clipboard-check me-1"></i>Input Presensi</a>' +
          '<a href="#/siswa/tambah" class="btn btn-outline-primary"><i class="bi bi-person-plus me-1"></i>Tambah Siswa</a>' +
        '</div>' +
      '</div>' +
      '<div class="row row-cols-2 row-cols-md-3 row-cols-xl-6 g-3 mb-4">' + kartuHtml + '</div>' +
      '<div class="row row-cols-2 row-cols-lg-4 g-3 mb-4">' + statusHtml + '</div>' +
      '<div class="row g-3 mb-3">' +
        '<div class="col-lg-6"><div class="card h-100">' +
          '<div class="card-header"><i class="bi bi-graph-up-arrow text-primary me-1"></i>Persentase Kehadiran per Kelas</div>' +
          '<div class="card-body">' + barisKelas + '</div>' +
        '</div></div>' +
        '<div class="col-lg-6"><div class="card h-100">' +
          '<div class="card-header d-flex justify-content-between align-items-center"><span><i class="bi bi-person-dash text-danger me-1"></i>Ketidakhadiran Terbaru</span>' +
            '<a href="#/laporan" class="small text-decoration-none">Lihat laporan</a></div>' +
          '<div class="table-responsive"><table class="table table-sm table-hover mb-0 align-middle">' +
            '<thead><tr><th>Tanggal</th><th>Siswa</th><th>Mapel</th><th>Status</th></tr></thead>' +
            '<tbody>' + barisTerbaru + '</tbody></table></div>' +
        '</div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header d-flex justify-content-between align-items-center"><span><i class="bi bi-clock-history text-warning me-1"></i>Keterlambatan Terbaru</span>' +
          '<a href="#/keterlambatan" class="small text-decoration-none">Lihat semua</a></div>' +
        '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
          '<thead><tr><th>Tanggal</th><th>Jam</th><th>Siswa</th><th>Kelas</th><th>Dicatat oleh</th><th>Alasan</th></tr></thead>' +
          '<tbody>' + barisTerlambat + '</tbody></table></div>' +
      '</div>';
  }

  function dashBk(d) {
    const u = S.user;
    const tgl = tanggalLengkap(d.tanggal);
    const st = d.stats || {};
    const rawan = d.rawan || [];

    const kartu = [
      ['soft-danger', 'bi-person-exclamation', toInt(st.rawan), 'Siswa perlu pembinaan (≥3x)'],
      ['soft-warning', 'bi-clock-history', toInt(st.total_terlambat), 'Total keterlambatan'],
      ['soft-primary', 'bi-calendar-month', toInt(st.bulan_ini), 'Terlambat bulan ini'],
      ['soft-info', 'bi-calendar-day', toInt(st.hari_ini), 'Terlambat hari ini']
    ].map((k) => '<div class="col-6 col-xl-3">' + statCard(k[1], k[0], k[2], k[3]) + '</div>').join('');

    const baris = rawan.map((r, i) =>
      '<tr><td class="text-center">' + (i + 1) + '</td><td>' + esc(r.nisn) + '</td>' +
      '<td class="fw-semibold">' + esc(r.nama_siswa) + '</td><td>' + badgeKelas(r.nama_kelas) + '</td>' +
      '<td>' + kosongAtau(r.no_hp_ortu) + '</td>' +
      '<td class="text-center"><span class="badge text-bg-danger rounded-pill">' + toInt(r.total) + 'x</span></td>' +
      '<td>' + tglIndo(r.terakhir) + '</td>' +
      '<td class="text-end"><a class="btn btn-sm btn-outline-primary" href="#/keterlambatan?q=' + encodeURIComponent(r.nisn) + '">' +
        '<i class="bi bi-list-ul me-1"></i>Riwayat</a></td></tr>'
    ).join('') || barisKosong(8, 'Belum ada siswa yang terlambat 3 kali atau lebih.');

    return '<div class="page-head">' +
        '<p>Selamat datang, <b>' + esc(u.nama) + '</b> &middot; ' + esc(tgl) + '</p>' +
        '<a href="#/keterlambatan" class="btn btn-primary"><i class="bi bi-clock-history me-1"></i>Semua Catatan Keterlambatan</a>' +
      '</div>' +
      '<div class="row g-3 mb-4">' + kartu + '</div>' +
      '<div class="card">' +
        '<div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">' +
          '<span><i class="bi bi-person-exclamation text-danger me-1"></i>Siswa dengan 3 keterlambatan atau lebih</span>' +
          '<span class="badge text-bg-danger rounded-pill">' + rawan.length + ' siswa</span>' +
        '</div>' +
        '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
          '<thead><tr><th class="text-center">No</th><th>NISN</th><th>Nama Siswa</th><th>Kelas</th>' +
          '<th>No. HP Orang Tua</th><th class="text-center">Total Terlambat</th><th>Terakhir</th><th class="text-end">Aksi</th></tr></thead>' +
          '<tbody>' + baris + '</tbody></table></div>' +
        '<div class="card-footer bg-white small text-muted"><i class="bi bi-info-circle me-1"></i>Siswa dengan total keterlambatan 3 kali atau lebih disarankan untuk mengikuti pembinaan bersama Guru BK.</div>' +
      '</div>';
  }

  function dashGuru(d) {
    const u = S.user;
    const role = d.role || S.user.role;
    const tgl = tanggalLengkap(d.tanggal);
    const hari = d.hari || '';
    const st = d.stats || {};
    const jadwal = d.jadwal || [];
    const terkini = d.terlambat_terkini || [];

    const kartu = [
      ['soft-primary', 'bi-calendar3', toInt(st.jadwal), 'Jadwal hari ' + hari],
      ['soft-success', 'bi-clipboard-check', toInt(st.presensi_hari_ini), 'Presensi tercatat hari ini'],
      ['soft-warning', 'bi-clock-history', toInt(st.terlambat_hari_ini), 'Siswa terlambat hari ini']
    ].map((k) => '<div class="col">' + statCard(k[1], k[0], k[2], k[3]) + '</div>').join('');

    const baris = jadwal.map((j) => barisJadwal(j, d.tanggal)).join('') ||
      barisKosong(6, 'Tidak ada jadwal pelajaran hari ' + hari + '.');

    const panelKanan = role === 'guru_piket'
      ? '<div class="col-xl-5"><div class="card h-100">' +
          '<div class="card-header d-flex justify-content-between align-items-center"><span><i class="bi bi-clock-history text-warning me-1"></i>Terlambat Hari Ini</span>' +
            '<a href="#/catat-terlambat" class="small text-decoration-none">Catat baru</a></div>' +
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead><tr><th>Jam</th><th>Siswa</th><th>Kelas</th><th>Alasan</th></tr></thead><tbody>' +
            (terkini.map((r) =>
              '<tr><td class="fw-semibold">' + esc(jam(r.jam)) + '</td><td>' + esc(r.nama_siswa) + '</td>' +
              '<td>' + badgeKelas(r.nama_kelas) + '</td><td class="small">' + kosongAtau(r.alasan) + '</td></tr>'
            ).join('') || barisKosong(4, 'Belum ada siswa terlambat hari ini.')) +
          '</tbody></table></div>' +
        '</div></div>'
      : '';

    return '<div class="page-head">' +
        '<p>Selamat datang, <b>' + esc(u.nama) + '</b> &middot; ' + esc(tgl) + '</p>' +
        '<div class="d-flex flex-wrap gap-2">' +
          (role === 'guru_piket' ? '<a href="#/catat-terlambat" class="btn btn-primary"><i class="bi bi-qr-code-scan me-1"></i>Catat Terlambat</a>' : '') +
          '<a href="#/presensi" class="btn btn-outline-primary"><i class="bi bi-clipboard-check me-1"></i>Input Presensi</a>' +
          '<a href="#/laporan" class="btn btn-outline-secondary"><i class="bi bi-bar-chart-line me-1"></i>Laporan</a>' +
        '</div>' +
      '</div>' +
      '<div class="row row-cols-1 row-cols-md-3 g-3 mb-4">' + kartu + '</div>' +
      '<div class="row g-3">' +
        '<div class="col-xl-' + (role === 'guru_piket' ? '7' : '12') + '"><div class="card h-100">' +
          '<div class="card-header"><i class="bi bi-calendar-week text-primary me-1"></i>Jadwal Hari ' + esc(hari) + ', ' + esc(tglIndo(d.tanggal)) + '</div>' +
          '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
            '<thead><tr><th>Jam</th><th>Kelas</th><th>Mata Pelajaran</th><th>Guru</th><th>Status Presensi</th><th class="text-end">Aksi</th></tr></thead>' +
            '<tbody>' + baris + '</tbody></table></div>' +
        '</div></div>' + panelKanan +
      '</div>';
  }

  async function viewDashboard() {
    const d = await api('dashboard');
    if (!d.ok) { flash(d.tipe || 'danger', d.error || 'Gagal memuat dashboard.'); return { judul: 'Dashboard', aktif: 'dashboard', html: '' }; }
    if (d.tanggal) S.today = d.tanggal;
    let html;
    if (d.role === 'admin') html = dashAdmin(d);
    else if (d.role === 'guru_bk') html = dashBk(d);
    else html = dashGuru(d);
    return { judul: 'Dashboard', aktif: 'dashboard', html: html };
  }

  /* ---------- Input Presensi ---------- */
  function formPresensiHtml(f) {
    const j = f.jadwal;
    const siswa = f.siswa || [];
    const sudahAda = siswa.filter((s) => s.status).length;

    const baris = siswa.map((s, i) => {
      const radios = STATUS_LIST.map((st) => {
        const rid = 'st' + s.id_siswa + '_' + st;
        return '<input type="radio" class="btn-check" name="st_' + toInt(s.id_siswa) + '" id="' + rid + '" value="' + st + '"' +
          (s.status === st ? ' checked' : '') + '>' +
          '<label class="btn btn-outline-' + WARNA_STATUS[st] + '" for="' + rid + '">' + st + '</label>';
      }).join('');
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td>' + esc(s.nisn) + '</td>' +
        '<td class="fw-semibold">' + esc(s.nama_siswa) + '</td>' +
        '<td class="text-nowrap"><div class="btn-group btn-group-sm" role="group" aria-label="Status kehadiran ' + esc(s.nama_siswa) + '">' + radios + '</div></td>' +
        '<td><input type="text" id="ket_' + toInt(s.id_siswa) + '" maxlength="150" class="form-control form-control-sm" value="' + esc(s.keterangan) + '" placeholder="Opsional"></td>' +
      '</tr>';
    }).join('');

    const alertInfo = sudahAda > 0
      ? '<div class="alert alert-info py-2 mb-3"><i class="bi bi-info-circle me-1"></i>Presensi untuk jadwal dan tanggal ini sudah pernah diisi (<b>' + sudahAda + '</b> dari ' + siswa.length + ' siswa). Menyimpan akan memperbarui data, bukan menambah data ganda.</div>'
      : '<div class="alert alert-secondary py-2 mb-3"><i class="bi bi-info-circle me-1"></i>Belum ada data presensi pada tanggal ini. Pilih status masing-masing siswa, atau klik <b>Tandai Semua Hadir</b> lalu ubah siswa yang tidak hadir.</div>';

    return '<div class="page-head"><p>Pilih tanggal, lalu pilih jadwal pelajaran untuk mengisi kehadiran siswa.</p></div>' +
      '<div class="card">' +
        '<div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">' +
          '<div>' +
            '<div class="fw-bold"><i class="bi bi-journal-check text-primary me-1"></i>' + esc(j.nama_kelas) + ' &middot; ' + esc(j.nama_mapel) + '</div>' +
            '<div class="small text-muted fw-normal">' + esc(j.nama_guru) + ' &bull; ' + esc(j.hari) + ', ' + esc(jam(j.jam_mulai)) + '–' + esc(jam(j.jam_selesai)) +
              ' &bull; ' + esc(tglIndo(f.tanggal)) + '</div>' +
          '</div>' +
          '<a href="#/presensi?tanggal=' + encodeURIComponent(f.tanggal) + '" class="btn btn-sm btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Ganti jadwal</a>' +
        '</div>' +
        '<div class="card-body pb-0">' + alertInfo + '</div>' +
        (siswa.length === 0
          ? '<div class="card-body text-muted"><i class="bi bi-inbox me-1"></i>Belum ada siswa pada kelas ini.</div>'
          : '<form id="formPresensi">' +
              '<div class="table-responsive"><table class="table align-middle mb-0">' +
                '<thead class="table-light"><tr><th>No</th><th>NISN</th><th>Nama Siswa</th><th>Status</th><th style="min-width:180px">Keterangan</th></tr></thead>' +
                '<tbody>' + baris + '</tbody>' +
              '</table></div>' +
              '<div class="card-footer bg-white d-flex flex-wrap gap-2">' +
                '<button type="submit" class="btn btn-primary" id="btnSimpanPresensi"><i class="bi bi-save me-1"></i>Simpan Presensi</button>' +
                '<button type="button" class="btn btn-outline-success" id="semuaHadir"><i class="bi bi-check2-all me-1"></i>Tandai Semua Hadir</button>' +
              '</div>' +
            '</form>') +
      '</div>';
  }

  function ikatFormPresensi(f) {
    const form = $('#formPresensi');
    if (!form) return;
    const tombolSemua = $('#semuaHadir');
    if (tombolSemua) {
      tombolSemua.addEventListener('click', () => {
        $$('input[type=radio][value=Hadir]', form).forEach((r) => { r.checked = true; });
      });
    }
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const items = [];
      (f.siswa || []).forEach((s) => {
        const r = form.querySelector('input[name="st_' + toInt(s.id_siswa) + '"]:checked');
        if (r) {
          const k = document.getElementById('ket_' + toInt(s.id_siswa));
          items.push({ id_siswa: toInt(s.id_siswa), status: r.value, keterangan: k ? k.value : '' });
        }
      });
      sibuk($('#btnSimpanPresensi'), async () => {
        const res = await api('presensi_simpan', { id_jadwal: toInt(f.jadwal.id_jadwal), tanggal: f.tanggal, items: items });
        flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
        render();
      });
    });
  }

  async function viewPresensi(params) {
    if (!S.today) {
      const m = await api('me');
      if (m.ok && m.tanggal) S.today = m.tanggal;
    }
    const idJadwal = toInt(params.id_jadwal);
    let tanggal = params.tanggal || '';

    if (idJadwal > 0) {
      const f = await api('presensi_form', { id_jadwal: idJadwal, tanggal: tanggal });
      if (!f.ok) {
        flash(f.tipe || 'danger', f.error || 'Terjadi kesalahan.');
        go(hashOf('/presensi', { tanggal: tanggal }));
        return null;
      }
      if (f.mode === 'form') {
        return {
          judul: 'Input Presensi',
          aktif: 'presensi',
          html: formPresensiHtml(f),
          after: () => ikatFormPresensi(f)
        };
      }
      tanggal = f.tanggal;
    }

    const r = await api('presensi_jadwal', { tanggal: tanggal });
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat jadwal.');
      return { judul: 'Input Presensi', aktif: 'presensi', html: '' };
    }
    const tgl = r.tanggal, hari = r.hari;
    const maxTgl = S.today || localToday();

    const filter =
      '<div class="page-head"><p>Pilih tanggal, lalu pilih jadwal pelajaran untuk mengisi kehadiran siswa.</p></div>' +
      '<div class="card mb-3"><div class="card-body">' +
        '<form id="formFilterPresensi" class="row g-2 align-items-end">' +
          '<div class="col-sm-5 col-md-4 col-lg-3"><label class="form-label" for="tanggal">Tanggal presensi</label>' +
            '<input type="date" id="tanggal" name="tanggal" class="form-control" max="' + esc(maxTgl) + '" value="' + esc(tgl) + '"></div>' +
          '<div class="col-auto"><button type="submit" class="btn btn-primary"><i class="bi bi-eye me-1"></i>Tampilkan</button></div>' +
          '<div class="col-auto ms-auto"><span class="badge text-bg-light border fs-6 fw-semibold py-2 px-3">' +
            '<i class="bi bi-calendar-week me-1 text-primary"></i>' + esc(hari) + ', ' + esc(tglIndo(tgl)) + '</span></div>' +
        '</form>' +
      '</div></div>';

    let isi;
    if (r.masa_depan) {
      isi = '<div class="alert alert-danger"><i class="bi bi-exclamation-triangle-fill me-1"></i>' +
        'Presensi tidak dapat diisi untuk tanggal yang akan datang (<b>' + esc(tglIndo(tgl)) + '</b>). ' +
        'Maksimal tanggal hari ini (<b>' + esc(tglIndo(maxTgl)) + '</b>).</div>';
    } else {
      const daftar = r.daftar || [];
      const baris = daftar.map((j) => barisJadwal(j, tgl, ' Presensi')).join('') ||
        barisKosong(6, 'Tidak ada jadwal pelajaran pada hari ' + hari + '.');
      isi = '<div class="card">' +
        '<div class="card-header"><i class="bi bi-calendar3 text-primary me-1"></i>Jadwal Hari ' + esc(hari) + ', ' + esc(tglIndo(tgl)) + '</div>' +
        '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
          '<thead><tr><th>Jam</th><th>Kelas</th><th>Mata Pelajaran</th><th>Guru</th><th>Status Presensi</th><th class="text-end">Aksi</th></tr></thead>' +
          '<tbody>' + baris + '</tbody></table></div>' +
      '</div>';
    }

    return {
      judul: 'Input Presensi',
      aktif: 'presensi',
      html: filter + isi,
      after: () => {
        const form = $('#formFilterPresensi');
        if (!form) return;
        form.addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/presensi', { tanggal: $('#tanggal').value }));
        });
        $('#tanggal').addEventListener('change', () => {
          if ($('#tanggal').value) go(hashOf('/presensi', { tanggal: $('#tanggal').value }));
        });
      }
    };
  }

  /* ---------- Laporan Kehadiran ---------- */
  async function viewLaporan(params) {
    const fKelas = toInt(params.kelas);
    const dari = params.dari || '';
    const sampai = params.sampai || '';
    const hasil = await Promise.all([
      api('laporan', { kelas: fKelas, dari: dari, sampai: sampai }),
      api('opsi')
    ]);
    const r = hasil[0], o = hasil[1];
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat laporan.');
      return { judul: 'Laporan Kehadiran', aktif: 'laporan', html: '' };
    }
    const dKelas = (o && o.ok && o.kelas) || [];
    const kls = fKelas ? dKelas.find((k) => toInt(k.id_kelas) === fKelas) : null;

    const periode = 'Periode: <b>' + (dari ? esc(tglIndo(dari)) : 'awal data') + '</b> s.d. <b>' + (sampai ? esc(tglIndo(sampai)) : 'akhir data') + '</b>' +
      (fKelas ? ' &middot; Kelas: <b>' + esc(kls ? kls.nama_kelas : '-') + '</b>' : '');

    const filter =
      '<form id="formFilterLaporan" class="card card-body mb-4 no-print"><div class="row g-3 align-items-end">' +
        '<div class="col-md-3"><label class="form-label" for="fkelas">Kelas</label>' +
          '<select name="kelas" id="fkelas" class="form-select"><option value="0">Semua Kelas</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', fKelas || '') + '</select></div>' +
        '<div class="col-md-3"><label class="form-label" for="fdari">Dari Tanggal</label>' +
          '<input type="date" name="dari" id="fdari" class="form-control" value="' + esc(dari) + '"></div>' +
        '<div class="col-md-3"><label class="form-label" for="fsampai">Sampai Tanggal</label>' +
          '<input type="date" name="sampai" id="fsampai" class="form-control" value="' + esc(sampai) + '"></div>' +
        '<div class="col-md-3 d-flex gap-2"><button type="submit" class="btn btn-primary"><i class="bi bi-funnel me-1"></i>Tampilkan</button>' +
          '<a href="#/laporan" class="btn btn-outline-secondary">Reset</a></div>' +
      '</div></form>';

    const rekapKelas = r.rekap_kelas || [];
    const barisKelas = rekapKelas.map((x) =>
      '<tr><td class="fw-semibold">' + esc(x.nama_kelas) + '</td>' +
      '<td class="text-center">' + toInt(x.jumlah_siswa) + '</td>' +
      '<td class="text-center">' + toInt(x.total) + '</td>' +
      '<td class="text-center">' + toInt(x.hadir) + '</td>' +
      '<td class="text-center">' + toInt(x.izin) + '</td>' +
      '<td class="text-center">' + toInt(x.sakit) + '</td>' +
      '<td class="text-center">' + toInt(x.alpa) + '</td>' +
      '<td><div class="d-flex align-items-center gap-2"><div class="progress flex-grow-1" style="height:8px">' +
        '<div class="progress-bar bg-' + warnaPersen(Number(x.persen)) + '" style="width:' + Number(x.persen) + '%"></div></div>' +
        '<span class="small fw-semibold">' + esc(x.persen) + '%</span></div></td></tr>'
    ).join('') || barisKosong(8, 'Tidak ada data.');

    const rekapSiswa = r.rekap_siswa || [];
    const barisSiswa = rekapSiswa.map((x) =>
      '<tr><td>' + esc(x.nisn) + '</td><td class="fw-semibold">' + esc(x.nama_siswa) + '</td><td>' + badgeKelas(x.nama_kelas) + '</td>' +
      '<td class="text-center">' + toInt(x.total) + '</td>' +
      '<td class="text-center">' + toInt(x.hadir) + '</td>' +
      '<td class="text-center">' + toInt(x.izin) + '</td>' +
      '<td class="text-center">' + toInt(x.sakit) + '</td>' +
      '<td class="text-center">' + toInt(x.alpa) + '</td>' +
      '<td class="text-center">' + (toInt(x.total)
        ? '<span class="badge text-bg-' + warnaPersen(Number(x.persen)) + '">' + esc(x.persen) + '%</span>'
        : strip) + '</td></tr>'
    ).join('') || barisKosong(9, 'Tidak ada data.');

    const perhatian = r.perhatian || [];
    const bagianPerhatian = perhatian.length
      ? '<h5 class="fw-bold mb-2"><i class="bi bi-exclamation-triangle text-danger me-1"></i>Siswa dengan Alpa 2 Kali atau Lebih</h5>' +
        '<div class="card mb-4"><div class="table-responsive"><table class="table mb-0 align-middle">' +
          '<thead><tr><th>Nama Siswa</th><th>Kelas</th><th class="text-center">Jumlah Alpa</th></tr></thead><tbody>' +
          perhatian.map((x) =>
            '<tr><td class="fw-semibold">' + esc(x.nama_siswa) + '</td><td>' + esc(x.nama_kelas) + '</td>' +
            '<td class="text-center"><span class="badge text-bg-danger rounded-pill">' + toInt(x.jumlah_alpa) + 'x</span></td></tr>'
          ).join('') +
        '</tbody></table></div></div>'
      : '';

    const absen = r.absen || [];
    const barisAbsen = absen.map((x) =>
      '<tr><td class="text-nowrap">' + tglIndo(x.tanggal) + '</td><td>' + esc(x.nisn) + '</td>' +
      '<td class="fw-semibold">' + esc(x.nama_siswa) + '</td><td>' + esc(x.nama_kelas) + '</td><td>' + esc(x.nama_mapel) + '</td>' +
      '<td>' + badgeStatus(x.status) + '</td><td class="small">' + kosongAtau(x.keterangan) + '</td></tr>'
    ).join('') || barisKosong(7, 'Tidak ada data.');

    const html =
      '<div class="page-head"><div><p>' + periode + '</p></div>' +
        '<button type="button" class="btn btn-outline-secondary no-print" id="btnCetakLaporan"><i class="bi bi-printer me-1"></i>Cetak Laporan</button></div>' +
      filter +
      '<h5 class="fw-bold mb-2"><i class="bi bi-building text-primary me-1"></i>Rekap Kehadiran per Kelas</h5>' +
      '<div class="card mb-4"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>Kelas</th><th class="text-center">Jumlah Siswa</th><th class="text-center">Total Presensi</th>' +
        '<th class="text-center">Hadir</th><th class="text-center">Izin</th><th class="text-center">Sakit</th><th class="text-center">Alpa</th>' +
        '<th style="min-width:170px">% Hadir</th></tr></thead><tbody>' + barisKelas + '</tbody></table></div></div>' +
      '<h5 class="fw-bold mb-2"><i class="bi bi-people text-primary me-1"></i>Rekap Kehadiran per Siswa <small class="text-muted fw-normal fs-6">(kehadiran terendah di atas)</small></h5>' +
      '<div class="card mb-4"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>NISN</th><th>Nama Siswa</th><th>Kelas</th><th class="text-center">Total</th>' +
        '<th class="text-center">Hadir</th><th class="text-center">Izin</th><th class="text-center">Sakit</th><th class="text-center">Alpa</th>' +
        '<th class="text-center">% Hadir</th></tr></thead><tbody>' + barisSiswa + '</tbody></table></div></div>' +
      bagianPerhatian +
      '<h5 class="fw-bold mb-2"><i class="bi bi-person-dash text-danger me-1"></i>Daftar Siswa Tidak Hadir ' +
        '<span class="badge text-bg-secondary rounded-pill ms-1">' + absen.length + '</span></h5>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>Tanggal</th><th>NISN</th><th>Nama Siswa</th><th>Kelas</th><th>Mapel</th><th>Status</th><th>Keterangan</th></tr></thead>' +
        '<tbody>' + barisAbsen + '</tbody></table></div></div>';

    return {
      judul: 'Laporan Kehadiran',
      aktif: 'laporan',
      html: html,
      after: () => {
        $('#btnCetakLaporan').addEventListener('click', () => window.print());
        $('#formFilterLaporan').addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/laporan', { kelas: $('#fkelas').value, dari: $('#fdari').value, sampai: $('#fsampai').value }));
        });
      }
    };
  }

  /* ---------- Catat Terlambat (Guru Piket) ---------- */
  function ikatCatat() {
    const el = (id) => document.getElementById(id);
    let scanner = null, jalan = false;

    function parseKode(teks) {
      const bagian = String(teks).split(/[|;,\n]/).map((s) => s.trim()).filter(Boolean);
      let nisn = bagian.find((p) => /^\d{5,10}$/.test(p)) || '';
      let nama = bagian.filter((p) => p !== nisn).join(' ');
      if (!nisn) {
        const m = String(teks).match(/\d{5,10}/);
        if (m) { nisn = m[0]; nama = String(teks).replace(m[0], ' ').replace(/\s+/g, ' ').trim(); }
      }
      return { nisn: nisn, nama: nama };
    }

    function isiHasil(teks) {
      const k = parseKode(teks);
      const h = el('hasil-scan');
      if (!h) return false;
      if (!k.nisn) {
        h.className = 'alert alert-danger';
        h.textContent = 'Barcode tidak dikenali. Pastikan isinya NISN dan nama siswa, lalu scan ulang.';
        el('nisn-scan').value = '';
        el('btn-simpan-scan').disabled = true;
        return false;
      }
      el('nisn-scan').value = k.nisn;
      h.className = 'alert alert-success';
      h.textContent = 'Terbaca: ' + (k.nama ? k.nama + ', ' : '') + 'NISN ' + k.nisn;
      el('btn-simpan-scan').disabled = false;
      el('alasan-scan').focus();
      return true;
    }

    function pesanKamera(teks) {
      const p = el('pesan-kamera');
      if (!p) return;
      p.textContent = teks;
      p.classList.toggle('d-none', !teks);
    }

    function aturTombol(aktif) {
      if (el('btn-mulai')) el('btn-mulai').classList.toggle('d-none', aktif);
      if (el('btn-stop')) el('btn-stop').classList.toggle('d-none', !aktif);
    }

    async function stop() {
      if (scanner && jalan) {
        try { await scanner.stop(); scanner.clear(); } catch (e) { /* abaikan */ }
      }
      jalan = false;
      aturTombol(false);
    }

    async function mulai() {
      pesanKamera('');
      try {
        await loadScript(CDN.scan);
      } catch (e) {
        pesanKamera('Pustaka scanner gagal dimuat. Pastikan komputer terhubung internet, atau pakai alat scanner / input manual.');
        return;
      }
      if (typeof window.Html5Qrcode === 'undefined') {
        pesanKamera('Pustaka scanner gagal dimuat. Pastikan komputer terhubung internet, atau pakai alat scanner / input manual.');
        return;
      }
      const F = window.Html5QrcodeSupportedFormats;
      const area = el('area-scan');
      for (const sisi of ['environment', 'user']) {
        if (!el('area-scan')) return;
        area.innerHTML = '';
        scanner = new window.Html5Qrcode('area-scan', {
          formatsToSupport: [F.QR_CODE, F.CODE_128, F.CODE_39, F.EAN_13, F.EAN_8],
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          verbose: false
        });
        try {
          await scanner.start({ facingMode: sisi }, { fps: 10 }, function (teks) {
            if (isiHasil(teks)) stop();
          }, function () { /* abaikan frame yang gagal dibaca */ });
          jalan = true;
          aturTombol(true);
          return;
        } catch (err) { /* coba kamera berikutnya */ }
      }
      pesanKamera('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pakai alat scanner / input manual.');
    }

    el('btn-mulai').addEventListener('click', mulai);
    el('btn-stop').addEventListener('click', stop);
    el('tab-manual').addEventListener('click', stop);
    S.cleanup = function () { stop(); };

    // Alat scanner barcode (USB/Bluetooth) mengetik isi barcode lalu menekan Enter
    el('kode-scanner').addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      if (this.value.trim()) isiHasil(this.value);
      this.value = '';
    });

    el('form-scan').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nisn = el('nisn-scan').value;
      if (!nisn) return;
      const alasan = el('alasan-scan').value;
      const btn = el('btn-simpan-scan');
      sibuk(btn, async () => {
        await stop();
        const res = await api('catat_simpan', { mode: 'scan', nisn: nisn, alasan: alasan });
        if (res.ok) { flash('success', res.message); go('#/catat-terlambat'); return; }
        flash(res.tipe || 'danger', res.error || 'Gagal menyimpan catatan.');
        render();
      });
    });

    el('form-manual').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const btn = el('btn-simpan-manual');
      sibuk(btn, async () => {
        const res = await api('catat_simpan', {
          mode: 'manual', nisn: el('nisn').value.trim(), nama: el('nama').value.trim(), alasan: el('alasan').value
        });
        if (res.ok) { flash('success', res.message); go('#/catat-terlambat'); return; }
        flash(res.tipe || 'danger', res.error || 'Gagal menyimpan catatan.');
        render();
      });
    });

    // Muat pustaka scanner di latar belakang agar tombol kamera langsung siap
    loadScript(CDN.scan).catch(() => { /* ditangani saat tombol kamera diklik */ });
  }

  async function viewCatat(params) {
    const mode = params.mode === 'manual' ? 'manual' : 'scan';
    const r = await api('catat_info');
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat halaman.');
      return { judul: 'Catat Terlambat', aktif: 'catat', html: '' };
    }
    S.today = r.tanggal || S.today;
    const riwayat = r.riwayat || [];
    const tglLengkap = tanggalLengkap(r.tanggal);

    const barisRiwayat = riwayat.map((x) =>
      '<tr><td class="text-nowrap">' + tglIndo(x.tanggal) + '</td><td>' + esc(jam(x.jam)) + '</td><td>' + esc(x.nisn) + '</td>' +
      '<td class="fw-semibold">' + esc(x.nama_siswa) + '</td><td>' + badgeKelas(x.nama_kelas) + '</td><td>' + kosongAtau(x.alasan) + '</td></tr>'
    ).join('') || barisKosong(6, 'Belum ada catatan. Scan barcode atau isi form di atas untuk mencatat siswa terlambat.');

    const html =
      '<div class="page-head">' +
        '<p>Scan barcode kartu siswa atau input manual, lalu simpan catatan keterlambatan.</p>' +
        '<span class="badge text-bg-light border fs-6 fw-semibold py-2 px-3"><i class="bi bi-calendar-week me-1 text-primary"></i>' + esc(tglLengkap) + '</span>' +
      '</div>' +
      '<div class="row row-cols-2 g-3 mb-4">' +
        '<div class="col">' + statCard('bi-clock-history', 'soft-warning', toInt(r.stat_hari_ini), 'Siswa terlambat hari ini') + '</div>' +
        '<div class="col">' + statCard('bi-person-check', 'soft-primary', toInt(r.stat_saya), 'Catatan Anda hari ini') + '</div>' +
      '</div>' +
      '<ul class="nav nav-pills mb-3" role="tablist">' +
        '<li class="nav-item" role="presentation"><button class="nav-link' + (mode === 'scan' ? ' active' : '') + '" id="tab-scan" data-bs-toggle="pill" data-bs-target="#pane-scan" type="button" role="tab" aria-controls="pane-scan" aria-selected="' + (mode === 'scan') + '"><i class="bi bi-qr-code-scan me-1"></i>Scan barcode</button></li>' +
        '<li class="nav-item" role="presentation"><button class="nav-link' + (mode === 'manual' ? ' active' : '') + '" id="tab-manual" data-bs-toggle="pill" data-bs-target="#pane-manual" type="button" role="tab" aria-controls="pane-manual" aria-selected="' + (mode === 'manual') + '"><i class="bi bi-keyboard me-1"></i>Input manual</button></li>' +
      '</ul>' +
      '<div class="tab-content mb-4">' +
        '<div class="tab-pane fade' + (mode === 'scan' ? ' show active' : '') + '" id="pane-scan" role="tabpanel" aria-labelledby="tab-scan"><div class="card"><div class="card-body">' +
          '<div id="area-scan" class="mx-auto mb-2" style="max-width:420px"></div>' +
          '<div id="pesan-kamera" class="alert alert-warning d-none" role="alert"></div>' +
          '<div class="d-flex flex-wrap gap-2 mb-3">' +
            '<button type="button" id="btn-mulai" class="btn btn-outline-primary"><i class="bi bi-camera me-1"></i>Buka kamera</button>' +
            '<button type="button" id="btn-stop" class="btn btn-outline-secondary d-none"><i class="bi bi-camera-video-off me-1"></i>Tutup kamera</button>' +
          '</div>' +
          '<div class="mb-3"><label for="kode-scanner" class="form-label">Atau pakai alat scanner barcode</label>' +
            '<input id="kode-scanner" class="form-control" autocomplete="off" placeholder="Klik kolom ini, lalu scan barcode siswa"></div>' +
          '<form id="form-scan" novalidate>' +
            '<input type="hidden" name="nisn" id="nisn-scan">' +
            '<div id="hasil-scan" class="alert alert-secondary" role="status"><i class="bi bi-upc-scan me-1"></i>Belum ada barcode yang dibaca.</div>' +
            '<div class="row g-2">' +
              '<div class="col-md-9"><label for="alasan-scan" class="visually-hidden">Alasan terlambat</label>' +
                '<input id="alasan-scan" name="alasan" class="form-control" maxlength="50" placeholder="Alasan terlambat (opsional)"></div>' +
              '<div class="col-md-3 d-grid"><button type="submit" id="btn-simpan-scan" class="btn btn-primary" disabled><i class="bi bi-save me-1"></i>Simpan</button></div>' +
            '</div>' +
          '</form>' +
        '</div></div></div>' +
        '<div class="tab-pane fade' + (mode === 'manual' ? ' show active' : '') + '" id="pane-manual" role="tabpanel" aria-labelledby="tab-manual"><div class="card"><div class="card-body">' +
          '<form id="form-manual" class="row g-3">' +
            '<div class="col-md-3"><label for="nisn" class="form-label">NISN</label>' +
              '<input id="nisn" name="nisn" class="form-control" inputmode="numeric" pattern="\\d{5,10}" maxlength="10" placeholder="Contoh: 20260001" required></div>' +
            '<div class="col-md-4"><label for="nama" class="form-label">Nama siswa</label>' +
              '<input id="nama" name="nama" class="form-control" maxlength="100" placeholder="Sesuai data siswa" required></div>' +
            '<div class="col-md-5"><label for="alasan" class="form-label">Alasan terlambat</label>' +
              '<input id="alasan" name="alasan" class="form-control" maxlength="50" placeholder="Opsional"></div>' +
            '<div class="col-12"><button type="submit" id="btn-simpan-manual" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan Catatan</button></div>' +
          '</form>' +
        '</div></div></div>' +
      '</div>' +
      '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
        '<h2 class="h6 fw-bold mb-0"><i class="bi bi-list-ul text-primary me-1"></i>10 catatan terakhir Anda</h2>' +
        '<a href="#/keterlambatan" class="small text-decoration-none">Edit atau hapus catatan <i class="bi bi-arrow-right"></i></a>' +
      '</div>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>Tanggal</th><th>Jam</th><th>NISN</th><th>Nama Siswa</th><th>Kelas</th><th>Alasan</th></tr></thead>' +
        '<tbody>' + barisRiwayat + '</tbody></table></div></div>';

    return { judul: 'Catat Terlambat', aktif: 'catat', html: html, after: () => ikatCatat() };
  }

  /* ---------- Data Keterlambatan ---------- */
  async function viewKeterlambatan(params) {
    const role = S.user.role;
    const q = params.q || '';
    const fKelas = toInt(params.kelas);
    const dari = params.dari || '';
    const sampai = params.sampai || '';
    const hasil = await Promise.all([
      api('terlambat_list', { q: q, kelas: fKelas, dari: dari, sampai: sampai }),
      api('opsi')
    ]);
    const r = hasil[0], o = hasil[1];
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data.');
      return { judul: 'Data Keterlambatan', aktif: 'keterlambatan', html: '' };
    }
    const dKelas = (o && o.ok && o.kelas) || [];
    const data = r.data || [];
    const tampilPencatat = role !== 'guru_piket';
    const bisaEdit = role === 'admin' || role === 'guru_piket';

    const deskripsi = role === 'admin'
      ? 'Semua catatan keterlambatan siswa (maks. 300 terbaru).'
      : (role === 'guru_piket' ? 'Catatan keterlambatan yang Anda buat (maks. 300 terbaru).' : 'Pantau seluruh catatan keterlambatan siswa. Mode lihat saja.');

    const baris = data.map((x) => {
      const bolehAksi = bisaEdit && (role === 'admin' || !!x.bisa);
      let selAksi = '';
      if (bisaEdit) {
        selAksi = '<td class="text-end text-nowrap">' + (bolehAksi
          ? btnEdit('#/keterlambatan/edit?id=' + toInt(x.id_terlambat)) +
            btnHapus(x.id_terlambat, 'catatan terlambat ' + x.nama_siswa + ' (' + tglIndo(x.tanggal) + ')')
          : '<span class="text-muted small">-</span>') + '</td>';
      }
      return '<tr>' +
        '<td class="text-nowrap">' + tglIndo(x.tanggal) + '</td>' +
        '<td>' + esc(jam(x.jam)) + '</td>' +
        '<td><div class="fw-semibold">' + esc(x.nama_siswa) + '</div><div class="small text-muted">NISN ' + esc(x.nisn) + '</div></td>' +
        '<td>' + badgeKelas(x.nama_kelas) + '</td>' +
        (tampilPencatat ? '<td class="small">' + esc(x.nama_guru) + '</td>' : '') +
        '<td>' + kosongAtau(x.alasan) + '</td>' +
        selAksi +
      '</tr>';
    }).join('') || barisKosong((tampilPencatat ? 6 : 5) + (bisaEdit ? 1 : 0), 'Tidak ada catatan keterlambatan yang cocok.');

    const html =
      '<div class="page-head">' +
        '<p>' + esc(deskripsi) + '</p>' +
        (role === 'guru_piket' ? '<a href="#/catat-terlambat" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Catat Terlambat</a>' : '') +
      '</div>' +
      '<form id="formFilterTerlambatan" class="card card-body mb-3"><div class="row g-2 align-items-end">' +
        '<div class="col-md-3"><label class="form-label" for="q">Cari siswa</label>' +
          '<input type="text" id="q" name="q" class="form-control" placeholder="Nama atau NISN" value="' + esc(q) + '"></div>' +
        '<div class="col-md-2"><label class="form-label" for="fkelas">Kelas</label>' +
          '<select name="kelas" id="fkelas" class="form-select"><option value="0">Semua Kelas</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', fKelas || '') + '</select></div>' +
        '<div class="col-md-2 col-6"><label class="form-label" for="dari">Dari</label>' +
          '<input type="date" id="dari" name="dari" class="form-control" value="' + esc(dari) + '"></div>' +
        '<div class="col-md-2 col-6"><label class="form-label" for="sampai">Sampai</label>' +
          '<input type="date" id="sampai" name="sampai" class="form-control" value="' + esc(sampai) + '"></div>' +
        '<div class="col-md-3 d-flex gap-2"><button type="submit" class="btn btn-primary"><i class="bi bi-funnel me-1"></i>Filter</button>' +
          '<a href="#/keterlambatan" class="btn btn-outline-secondary">Reset</a></div>' +
      '</div></form>' +
      '<div class="card">' +
        '<div class="card-header d-flex justify-content-between align-items-center">' +
          '<span><i class="bi bi-clock-history text-warning me-1"></i>Daftar Keterlambatan</span>' +
          '<span class="badge text-bg-light border rounded-pill">' + data.length + ' catatan</span>' +
        '</div>' +
        '<div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
          '<thead><tr><th>Tanggal</th><th>Jam</th><th>Siswa</th><th>Kelas</th>' +
            (tampilPencatat ? '<th>Dicatat oleh</th>' : '') + '<th>Alasan</th>' +
            (bisaEdit ? '<th class="text-end">Aksi</th>' : '') + '</tr></thead>' +
          '<tbody>' + baris + '</tbody></table></div>' +
      '</div>';

    return {
      judul: 'Data Keterlambatan',
      aktif: 'keterlambatan',
      html: html,
      after: () => {
        $('#formFilterTerlambatan').addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/keterlambatan', {
            q: $('#q').value.trim(), kelas: $('#fkelas').value, dari: $('#dari').value, sampai: $('#sampai').value
          }));
        });
        if (bisaEdit) {
          S.onDelete = async (id) => {
            const res = await api('terlambat_hapus', { id: toInt(id) });
            flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
            render();
          };
        }
      }
    };
  }

  /* ---------- Edit Keterlambatan ---------- */
  async function viewEditTerlambatan(params) {
    const id = toInt(params.id);
    const r = await api('terlambat_get', { id: id });
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Catatan tidak ditemukan.');
      go('#/keterlambatan');
      return null;
    }
    const c = r.data;
    const html =
      '<div class="page-head">' +
        '<div><p><span class="fw-semibold text-dark">' + esc(c.nama_siswa) + '</span> &middot; ' + esc(c.nama_kelas) + ' &middot; NISN ' + esc(c.nisn) + '</p></div>' +
        '<a href="#/keterlambatan" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a>' +
      '</div>' +
      '<div id="errEdit"></div>' +
      '<form id="formEditTerlambatan" class="card" style="max-width:560px"><div class="card-body">' +
        '<div class="row g-3 mb-3">' +
          '<div class="col-sm-6"><label for="tanggal" class="form-label">Tanggal</label>' +
            '<input id="tanggal" name="tanggal" type="date" class="form-control" required value="' + esc(String(c.tanggal).slice(0, 10)) + '"></div>' +
          '<div class="col-sm-6"><label for="jam" class="form-label">Jam</label>' +
            '<input id="jam" name="jam" type="time" step="1" class="form-control" required value="' + esc(c.jam) + '"></div>' +
        '</div>' +
        '<div class="mb-3"><label for="alasan" class="form-label">Alasan</label>' +
          '<input id="alasan" name="alasan" class="form-control" maxlength="50" placeholder="Opsional" value="' + esc(c.alasan) + '"></div>' +
        '<div class="d-flex gap-2">' +
          '<button type="submit" id="btnSimpanEdit" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan Perubahan</button>' +
          '<a href="#/keterlambatan" class="btn btn-outline-secondary">Batal</a>' +
        '</div>' +
      '</div></form>';

    return {
      judul: 'Edit Keterlambatan',
      aktif: 'keterlambatan',
      html: html,
      after: () => {
        $('#formEditTerlambatan').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errEdit');
          kotak.innerHTML = '';
          sibuk($('#btnSimpanEdit'), async () => {
            const res = await api('terlambat_simpan', {
              id: id, tanggal: $('#tanggal').value, jam: $('#jam').value, alasan: $('#alasan').value
            });
            if (res.ok) { flash('success', res.message); go('#/keterlambatan'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan perubahan.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Kartu Barcode Siswa ---------- */
  async function viewKartu(params) {
    const q = params.q || '';
    const fKelas = toInt(params.kelas);
    const hasil = await Promise.all([api('kartu', { q: q, kelas: fKelas }), api('opsi')]);
    const r = hasil[0], o = hasil[1];
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data.');
      return { judul: 'Kartu Barcode', aktif: 'kartu', html: '' };
    }
    const dKelas = (o && o.ok && o.kelas) || [];
    const siswa = r.data || [];

    const filter =
      '<form id="formFilterKartu" class="card card-body mb-3 no-print"><div class="row g-2 align-items-end">' +
        '<div class="col-md-4"><label class="form-label" for="q">Cari siswa</label>' +
          '<input id="q" name="q" class="form-control" placeholder="Nama atau NISN" value="' + esc(q) + '"></div>' +
        '<div class="col-md-3"><label class="form-label" for="fkelas">Kelas</label>' +
          '<select name="kelas" id="fkelas" class="form-select"><option value="0">Semua Kelas</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', fKelas || '') + '</select></div>' +
        '<div class="col-md-5 d-flex gap-2"><button type="submit" class="btn btn-primary"><i class="bi bi-funnel me-1"></i>Tampilkan</button>' +
          '<a href="#/kartu" class="btn btn-outline-secondary">Reset</a></div>' +
      '</div></form>';

    const isi = siswa.length === 0
      ? '<div class="card card-body text-center text-muted py-5"><i class="bi bi-inbox fs-2 d-block mb-1 opacity-50"></i>Tidak ada siswa yang cocok. Tambahkan siswa lewat menu Data Siswa.</div>'
      : '<div id="qrError" class="no-print"></div>' +
        '<div class="row g-3 kartu-grid">' +
        siswa.map((s) =>
          '<div class="col-6 col-md-4 col-xl-3 kartu-col"><div class="card kartu h-100 text-center">' +
            '<div class="kartu-top"><span class="kartu-brand"><i class="bi bi-clipboard2-check-fill"></i> SIPRESEN</span>' +
              '<span class="kartu-label">KARTU SISWA</span></div>' +
            '<div class="card-body">' +
              '<div class="qr-wrap mb-2"><div class="qr" data-kode="' + esc(s.nisn + '|' + s.nama_siswa) + '"></div></div>' +
              '<div class="fw-bold">' + esc(s.nama_siswa) + '</div>' +
              '<div class="small text-muted">NISN ' + esc(s.nisn) + '</div>' +
              '<div class="badge text-bg-light border mt-1">' + esc(s.nama_kelas) + '</div>' +
            '</div>' +
          '</div></div>'
        ).join('') +
        '</div>';

    const html =
      '<div class="page-head">' +
        '<p>Kartu berisi QR code <b>NISN|Nama</b> untuk di-scan saat mencatat siswa terlambat. Cetak lalu bagikan ke siswa.</p>' +
        '<button type="button" class="btn btn-primary no-print" id="btnCetakKartu"><i class="bi bi-printer me-1"></i>Cetak Kartu</button>' +
      '</div>' + filter + isi;

    return {
      judul: 'Kartu Barcode',
      aktif: 'kartu',
      html: html,
      after: () => {
        $('#btnCetakKartu').addEventListener('click', () => window.print());
        $('#formFilterKartu').addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/kartu', { q: $('#q').value.trim(), kelas: $('#fkelas').value }));
        });
        if (!siswa.length) return;
        loadScript(CDN.qr).then(() => {
          $$('.qr').forEach((elm) => {
            if (!elm.dataset.kode || elm.childElementCount) return;
            new window.QRCode(elm, {
              text: elm.dataset.kode, width: 132, height: 132, correctLevel: window.QRCode.CorrectLevel.M
            });
          });
        }).catch((e) => {
          const kotak = $('#qrError');
          if (kotak) kotak.innerHTML = '<div class="alert alert-danger"><i class="bi bi-exclamation-triangle-fill me-1"></i>' + esc(e.message) + '</div>';
        });
      }
    };
  }

  /* ---------- Data Master: Siswa ---------- */
  async function viewSiswaList(params) {
    const q = params.q || '';
    const fKelas = toInt(params.kelas);
    const hasil = await Promise.all([api('siswa_list', { q: q, kelas: fKelas }), api('opsi')]);
    const r = hasil[0], o = hasil[1];
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data siswa.');
      return { judul: 'Data Siswa', aktif: 'siswa', html: '' };
    }
    const dKelas = (o && o.ok && o.kelas) || [];
    const data = r.data || [];

    const baris = data.map((x, i) =>
      '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nisn) + '</td><td class="fw-semibold">' + esc(x.nama_siswa) + '</td>' +
      '<td>' + esc(x.jenis_kelamin) + '</td><td class="text-nowrap">' + tglIndo(x.tanggal_lahir) + '</td>' +
      '<td>' + badgeKelas(x.nama_kelas) + '</td>' +
      '<td class="small d-none d-lg-table-cell">' + kosongAtau(x.alamat) + '</td>' +
      '<td class="small d-none d-md-table-cell">' + kosongAtau(x.no_hp_ortu) + '</td>' +
      '<td class="text-end text-nowrap">' + btnEdit('#/siswa/edit?id=' + toInt(x.id_siswa)) + ' ' + btnHapus(x.id_siswa, 'siswa ' + x.nama_siswa) + '</td></tr>'
    ).join('') || barisKosong(9, 'Data siswa tidak ditemukan.');

    const html =
      '<div class="page-head"><p>Kelola data siswa, cari berdasarkan nama/NISN, dan filter per kelas.</p>' +
        '<a href="#/siswa/tambah" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Tambah Siswa</a></div>' +
      '<form id="formFilterSiswa" class="card card-body mb-3"><div class="row g-2 align-items-end">' +
        '<div class="col-md-5"><label class="form-label" for="q">Cari siswa</label>' +
          '<input type="text" id="q" name="q" class="form-control" placeholder="Nama atau NISN..." value="' + esc(q) + '"></div>' +
        '<div class="col-md-3"><label class="form-label" for="fkelas">Kelas</label>' +
          '<select name="kelas" id="fkelas" class="form-select"><option value="0">Semua Kelas</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', fKelas || '') + '</select></div>' +
        '<div class="col-md-4 d-flex gap-2"><button type="submit" class="btn btn-primary"><i class="bi bi-search me-1"></i>Cari / Filter</button>' +
          '<a href="#/siswa" class="btn btn-outline-secondary">Reset</a></div>' +
      '</div></form>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>NISN</th><th>Nama Siswa</th><th>L/P</th><th>Tgl Lahir</th><th>Kelas</th>' +
          '<th class="d-none d-lg-table-cell">Alamat</th><th class="d-none d-md-table-cell">No. HP Ortu</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div>' +
        '<div class="card-footer bg-white small text-muted">Total: ' + data.length + ' siswa</div>' +
      '</div>';

    return {
      judul: 'Data Siswa', aktif: 'siswa', html: html,
      after: () => {
        $('#formFilterSiswa').addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/siswa', { q: $('#q').value.trim(), kelas: $('#fkelas').value }));
        });
        S.onDelete = async (id) => {
          const res = await api('siswa_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewSiswaForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    const hasil = await Promise.all([api('opsi'), edit ? api('siswa_get', { id: id }) : Promise.resolve(null)]);
    const o = hasil[0], g = hasil[1];
    if (edit) {
      if (!g.ok) { flash(g.tipe || 'danger', g.error || 'Data siswa tidak ditemukan.'); go('#/siswa'); return null; }
    }
    const d = edit ? g.data : { id_siswa: 0, nisn: '', nama_siswa: '', jenis_kelamin: '', tanggal_lahir: '', alamat: '', no_hp_ortu: '', id_kelas: '' };
    const dKelas = (o && o.ok && o.kelas) || [];

    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui data siswa.' : 'Lengkapi data siswa baru.') + '</p>' +
        '<a href="#/siswa" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:820px"><div class="card-body">' +
        '<form id="formSiswa" class="row g-3" novalidate>' +
          '<div class="col-md-4"><label class="form-label" for="nisn">NISN</label>' +
            '<input type="text" id="nisn" name="nisn" inputmode="numeric" maxlength="10" class="form-control" required value="' + esc(d.nisn) + '" placeholder="Contoh: 20260001">' +
            '<div class="form-text">Angka 5-10 digit, juga dipakai untuk barcode.</div></div>' +
          '<div class="col-md-8"><label class="form-label" for="nama_siswa">Nama Siswa</label>' +
            '<input type="text" id="nama_siswa" name="nama_siswa" maxlength="100" class="form-control" required value="' + esc(d.nama_siswa) + '"></div>' +
          '<div class="col-md-4"><label class="form-label" for="jenis_kelamin">Jenis Kelamin</label>' +
            '<select id="jenis_kelamin" name="jenis_kelamin" class="form-select" required><option value="">-- Pilih --</option>' +
              '<option value="L"' + (d.jenis_kelamin === 'L' ? ' selected' : '') + '>Laki-laki</option>' +
              '<option value="P"' + (d.jenis_kelamin === 'P' ? ' selected' : '') + '>Perempuan</option></select></div>' +
          '<div class="col-md-4"><label class="form-label" for="tanggal_lahir">Tanggal Lahir</label>' +
            '<input type="date" id="tanggal_lahir" name="tanggal_lahir" class="form-control" required value="' + esc(d.tanggal_lahir || '') + '"></div>' +
          '<div class="col-md-4"><label class="form-label" for="id_kelas">Kelas</label>' +
            '<select id="id_kelas" name="id_kelas" class="form-select" required><option value="">-- Pilih Kelas --</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', d.id_kelas === null || d.id_kelas === undefined ? '' : d.id_kelas) + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="no_hp_ortu">No. HP Orang Tua <span class="text-muted fw-normal">(opsional)</span></label>' +
            '<input type="text" id="no_hp_ortu" name="no_hp_ortu" maxlength="15" class="form-control" value="' + esc(d.no_hp_ortu || '') + '"></div>' +
          '<div class="col-md-8"><label class="form-label" for="alamat">Alamat <span class="text-muted fw-normal">(opsional)</span></label>' +
            '<input type="text" id="alamat" name="alamat" maxlength="150" class="form-control" value="' + esc(d.alamat || '') + '"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanSiswa" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/siswa" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Siswa' : 'Tambah Siswa', aktif: 'siswa', html: html,
      after: () => {
        $('#formSiswa').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          sibuk($('#btnSimpanSiswa'), async () => {
            const res = await api('siswa_simpan', {
              id: id, nisn: $('#nisn').value.trim(), nama_siswa: $('#nama_siswa').value.trim(),
              jenis_kelamin: $('#jenis_kelamin').value, tanggal_lahir: $('#tanggal_lahir').value,
              alamat: $('#alamat').value.trim(), no_hp_ortu: $('#no_hp_ortu').value.trim(),
              id_kelas: toInt($('#id_kelas').value)
            });
            if (res.ok) { flash('success', res.message); go('#/siswa'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan data siswa.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Data Master: Kelas ---------- */
  async function viewKelasList() {
    const r = await api('kelas_list');
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data kelas.');
      return { judul: 'Data Kelas', aktif: 'kelas', html: '' };
    }
    const data = r.data || [];
    const baris = data.map((x, i) =>
      '<tr><td>' + (i + 1) + '</td><td class="fw-semibold">' + esc(x.nama_kelas) + '</td><td>' + esc(x.tingkat) + '</td>' +
      '<td>' + esc(x.tahun_ajaran) + '</td>' +
      '<td class="text-center"><span class="badge text-bg-light border">' + toInt(x.jumlah_siswa) + ' siswa</span></td>' +
      '<td class="text-end text-nowrap">' + btnEdit('#/kelas/edit?id=' + toInt(x.id_kelas)) + ' ' + btnHapus(x.id_kelas, 'kelas ' + x.nama_kelas) + '</td></tr>'
    ).join('') || barisKosong(6);

    const html =
      '<div class="page-head"><p>Daftar kelas beserta jumlah siswa di dalamnya.</p>' +
        '<a href="#/kelas/tambah" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Tambah Kelas</a></div>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>Nama Kelas</th><th>Tingkat</th><th>Tahun Ajaran</th><th class="text-center">Jumlah Siswa</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div></div>';

    return {
      judul: 'Data Kelas', aktif: 'kelas', html: html,
      after: () => {
        S.onDelete = async (id) => {
          const res = await api('kelas_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewKelasForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    let d = { id_kelas: 0, nama_kelas: '', tingkat: '', tahun_ajaran: '2026/2027' };
    if (edit) {
      const r = await api('kelas_list');
      if (!r.ok) { flash(r.tipe || 'danger', r.error || 'Gagal memuat data kelas.'); go('#/kelas'); return null; }
      const found = (r.data || []).find((x) => toInt(x.id_kelas) === id);
      if (!found) { flash('danger', 'Data kelas tidak ditemukan.'); go('#/kelas'); return null; }
      d = found;
    }
    const tingkat = ['X', 'XI', 'XII'].map((t) =>
      '<option value="' + t + '"' + (d.tingkat === t ? ' selected' : '') + '>' + t + '</option>').join('');

    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui data kelas.' : 'Tambahkan kelas baru.') + '</p>' +
        '<a href="#/kelas" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:680px"><div class="card-body">' +
        '<form id="formKelas" class="row g-3" novalidate>' +
          '<div class="col-md-4"><label class="form-label" for="nama_kelas">Nama Kelas</label>' +
            '<input type="text" id="nama_kelas" name="nama_kelas" maxlength="20" class="form-control" required value="' + esc(d.nama_kelas) + '" placeholder="Contoh: X IPA 1"></div>' +
          '<div class="col-md-4"><label class="form-label" for="tingkat">Tingkat</label>' +
            '<select id="tingkat" name="tingkat" class="form-select" required><option value="">-- Pilih --</option>' + tingkat + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="tahun_ajaran">Tahun Ajaran</label>' +
            '<input type="text" id="tahun_ajaran" name="tahun_ajaran" maxlength="9" placeholder="2026/2027" class="form-control" required value="' + esc(d.tahun_ajaran) + '"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanKelas" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/kelas" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Kelas' : 'Tambah Kelas', aktif: 'kelas', html: html,
      after: () => {
        $('#formKelas').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          sibuk($('#btnSimpanKelas'), async () => {
            const res = await api('kelas_simpan', {
              id: id, nama_kelas: $('#nama_kelas').value.trim(), tingkat: $('#tingkat').value, tahun_ajaran: $('#tahun_ajaran').value.trim()
            });
            if (res.ok) { flash('success', res.message); go('#/kelas'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan data kelas.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Data Master: Guru ---------- */
  async function viewGuruList(params) {
    const q = params.q || '';
    const r = await api('guru_list', { q: q });
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data guru.');
      return { judul: 'Data Guru', aktif: 'guru', html: '' };
    }
    const data = r.data || [];
    const baris = data.map((x, i) =>
      '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nip) + '</td><td class="fw-semibold">' + esc(x.nama_guru) + '</td>' +
      '<td>' + kosongAtau(x.no_hp) + '</td>' +
      '<td class="text-end text-nowrap">' + btnEdit('#/guru/edit?id=' + toInt(x.id_guru)) + ' ' + btnHapus(x.id_guru, 'guru ' + x.nama_guru) + '</td></tr>'
    ).join('') || barisKosong(5, 'Data guru tidak ditemukan.');

    const html =
      '<div class="page-head"><p>Data guru pengajar, guru piket, dan guru BK.</p>' +
        '<a href="#/guru/tambah" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Tambah Guru</a></div>' +
      '<form id="formFilterGuru" class="card card-body mb-3"><div class="row g-2 align-items-end">' +
        '<div class="col-md-5"><label class="form-label" for="q">Cari guru</label>' +
          '<input type="text" id="q" name="q" class="form-control" placeholder="Nama atau NIP..." value="' + esc(q) + '"></div>' +
        '<div class="col-md-4 d-flex gap-2"><button type="submit" class="btn btn-primary"><i class="bi bi-search me-1"></i>Cari</button>' +
          '<a href="#/guru" class="btn btn-outline-secondary">Reset</a></div>' +
      '</div></form>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>NIP</th><th>Nama Guru</th><th>No. HP</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div>' +
        '<div class="card-footer bg-white small text-muted">Total: ' + data.length + ' guru</div>' +
      '</div>';

    return {
      judul: 'Data Guru', aktif: 'guru', html: html,
      after: () => {
        $('#formFilterGuru').addEventListener('submit', (ev) => {
          ev.preventDefault();
          go(hashOf('/guru', { q: $('#q').value.trim() }));
        });
        S.onDelete = async (id) => {
          const res = await api('guru_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewGuruForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    let d = { id_guru: 0, nip: '', nama_guru: '', no_hp: '' };
    if (edit) {
      const r = await api('guru_list', { q: '' });
      if (!r.ok) { flash(r.tipe || 'danger', r.error || 'Gagal memuat data guru.'); go('#/guru'); return null; }
      const found = (r.data || []).find((x) => toInt(x.id_guru) === id);
      if (!found) { flash('danger', 'Data guru tidak ditemukan.'); go('#/guru'); return null; }
      d = found;
    }
    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui data guru.' : 'Tambahkan guru baru.') + '</p>' +
        '<a href="#/guru" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:680px"><div class="card-body">' +
        '<form id="formGuru" class="row g-3" novalidate>' +
          '<div class="col-md-4"><label class="form-label" for="nip">NIP</label>' +
            '<input type="text" id="nip" name="nip" maxlength="18" class="form-control" required value="' + esc(d.nip) + '"></div>' +
          '<div class="col-md-5"><label class="form-label" for="nama_guru">Nama Guru</label>' +
            '<input type="text" id="nama_guru" name="nama_guru" maxlength="120" class="form-control" required value="' + esc(d.nama_guru) + '"></div>' +
          '<div class="col-md-3"><label class="form-label" for="no_hp">No. HP</label>' +
            '<input type="text" id="no_hp" name="no_hp" maxlength="15" class="form-control" value="' + esc(d.no_hp || '') + '"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanGuru" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/guru" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Guru' : 'Tambah Guru', aktif: 'guru', html: html,
      after: () => {
        $('#formGuru').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          sibuk($('#btnSimpanGuru'), async () => {
            const res = await api('guru_simpan', {
              id: id, nip: $('#nip').value.trim(), nama_guru: $('#nama_guru').value.trim(), no_hp: $('#no_hp').value.trim()
            });
            if (res.ok) { flash('success', res.message); go('#/guru'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan data guru.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Data Master: Mata Pelajaran ---------- */
  async function viewMapelList() {
    const r = await api('mapel_list');
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data mata pelajaran.');
      return { judul: 'Mata Pelajaran', aktif: 'mapel', html: '' };
    }
    const data = r.data || [];
    const baris = data.map((x, i) =>
      '<tr><td>' + (i + 1) + '</td><td class="fw-semibold">' + esc(x.nama_mapel) + '</td>' +
      '<td class="text-end text-nowrap">' + btnEdit('#/mapel/edit?id=' + toInt(x.id_mapel)) + ' ' + btnHapus(x.id_mapel, 'mata pelajaran ' + x.nama_mapel) + '</td></tr>'
    ).join('') || barisKosong(3);

    const html =
      '<div class="page-head"><p>Daftar mata pelajaran yang diajarkan.</p>' +
        '<a href="#/mapel/tambah" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Tambah Mapel</a></div>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>Nama Mata Pelajaran</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div></div>';

    return {
      judul: 'Mata Pelajaran', aktif: 'mapel', html: html,
      after: () => {
        S.onDelete = async (id) => {
          const res = await api('mapel_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewMapelForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    let d = { id_mapel: 0, nama_mapel: '' };
    if (edit) {
      const r = await api('mapel_list');
      if (!r.ok) { flash(r.tipe || 'danger', r.error || 'Gagal memuat data mata pelajaran.'); go('#/mapel'); return null; }
      const found = (r.data || []).find((x) => toInt(x.id_mapel) === id);
      if (!found) { flash('danger', 'Mata pelajaran tidak ditemukan.'); go('#/mapel'); return null; }
      d = found;
    }
    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui nama mata pelajaran.' : 'Tambahkan mata pelajaran baru.') + '</p>' +
        '<a href="#/mapel" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:560px"><div class="card-body">' +
        '<form id="formMapel" class="row g-3" novalidate>' +
          '<div class="col-12"><label class="form-label" for="nama_mapel">Nama Mata Pelajaran</label>' +
            '<input type="text" id="nama_mapel" name="nama_mapel" maxlength="60" class="form-control" required value="' + esc(d.nama_mapel) + '"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanMapel" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/mapel" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran', aktif: 'mapel', html: html,
      after: () => {
        $('#formMapel').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          sibuk($('#btnSimpanMapel'), async () => {
            const res = await api('mapel_simpan', { id: id, nama_mapel: $('#nama_mapel').value.trim() });
            if (res.ok) { flash('success', res.message); go('#/mapel'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan mata pelajaran.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Data Master: Jadwal Pelajaran ---------- */
  async function viewJadwalList(params) {
    const fKelas = toInt(params.kelas);
    const hasil = await Promise.all([api('jadwal_list', { kelas: fKelas }), api('opsi')]);
    const r = hasil[0], o = hasil[1];
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat jadwal.');
      return { judul: 'Jadwal Pelajaran', aktif: 'jadwal', html: '' };
    }
    const dKelas = (o && o.ok && o.kelas) || [];
    const data = r.data || [];

    const baris = data.map((x, i) =>
      '<tr><td>' + (i + 1) + '</td><td>' + badgeKelas(x.nama_kelas) + '</td><td>' + esc(x.hari) + '</td>' +
      '<td class="text-nowrap">' + esc(jam(x.jam_mulai)) + '–' + esc(jam(x.jam_selesai)) + '</td>' +
      '<td class="fw-semibold">' + esc(x.nama_mapel) + '</td><td>' + esc(x.nama_guru) + '</td>' +
      '<td class="text-end text-nowrap">' + btnEdit('#/jadwal/edit?id=' + toInt(x.id_jadwal)) + ' ' +
        btnHapus(x.id_jadwal, 'jadwal ' + x.nama_mapel + ' - ' + x.nama_kelas + ' (' + x.hari + ')') + '</td></tr>'
    ).join('') || barisKosong(7, 'Belum ada jadwal.');

    const html =
      '<div class="page-head"><p>Atur jadwal pelajaran per kelas. Jadwal dipakai saat mengisi presensi.</p>' +
        '<a href="#/jadwal/tambah" class="btn btn-primary"><i class="bi bi-plus-lg me-1"></i>Tambah Jadwal</a></div>' +
      '<form class="card card-body mb-3"><div class="row g-2 align-items-end">' +
        '<div class="col-md-4"><label class="form-label" for="fkelas">Filter Kelas</label>' +
          '<select name="kelas" id="fkelas" class="form-select"><option value="0">Semua Kelas</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', fKelas || '') + '</select></div>' +
      '</div></form>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>Kelas</th><th>Hari</th><th>Jam</th><th>Mata Pelajaran</th><th>Guru</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div></div>';

    return {
      judul: 'Jadwal Pelajaran', aktif: 'jadwal', html: html,
      after: () => {
        $('#fkelas').addEventListener('change', () => go(hashOf('/jadwal', { kelas: $('#fkelas').value })));
        S.onDelete = async (id) => {
          const res = await api('jadwal_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewJadwalForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    const hasil = await Promise.all([api('opsi'), edit ? api('jadwal_get', { id: id }) : Promise.resolve(null)]);
    const o = hasil[0], g = hasil[1];
    if (edit && !g.ok) { flash(g.tipe || 'danger', g.error || 'Jadwal tidak ditemukan.'); go('#/jadwal'); return null; }
    const d = edit ? g.data : { id_jadwal: 0, id_kelas: '', id_mapel: '', id_guru: '', hari: '', jam_mulai: '', jam_selesai: '' };
    const dKelas = (o && o.ok && o.kelas) || [];
    const dMapel = (o && o.ok && o.mapel) || [];
    const dGuru = (o && o.ok && o.guru) || [];
    const opsiHari = HARI_LIST.map((h) => '<option value="' + h + '"' + (d.hari === h ? ' selected' : '') + '>' + h + '</option>').join('');

    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui jadwal pelajaran.' : 'Tambahkan jadwal pelajaran baru.') + '</p>' +
        '<a href="#/jadwal" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:820px"><div class="card-body">' +
        '<form id="formJadwal" class="row g-3" novalidate>' +
          '<div class="col-md-4"><label class="form-label" for="id_kelas">Kelas</label>' +
            '<select id="id_kelas" name="id_kelas" class="form-select" required><option value="">-- Pilih --</option>' + opsi(dKelas, 'id_kelas', 'nama_kelas', d.id_kelas) + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="id_mapel">Mata Pelajaran</label>' +
            '<select id="id_mapel" name="id_mapel" class="form-select" required><option value="">-- Pilih --</option>' + opsi(dMapel, 'id_mapel', 'nama_mapel', d.id_mapel) + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="id_guru">Guru Pengajar</label>' +
            '<select id="id_guru" name="id_guru" class="form-select" required><option value="">-- Pilih --</option>' + opsi(dGuru, 'id_guru', 'nama_guru', d.id_guru) + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="hari">Hari</label>' +
            '<select id="hari" name="hari" class="form-select" required><option value="">-- Pilih --</option>' + opsiHari + '</select></div>' +
          '<div class="col-md-4"><label class="form-label" for="jam_mulai">Jam Mulai</label>' +
            '<input type="time" id="jam_mulai" name="jam_mulai" class="form-control" required value="' + esc(jam(d.jam_mulai)) + '"></div>' +
          '<div class="col-md-4"><label class="form-label" for="jam_selesai">Jam Selesai</label>' +
            '<input type="time" id="jam_selesai" name="jam_selesai" class="form-control" required value="' + esc(jam(d.jam_selesai)) + '"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanJadwal" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/jadwal" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Jadwal' : 'Tambah Jadwal', aktif: 'jadwal', html: html,
      after: () => {
        $('#formJadwal').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          sibuk($('#btnSimpanJadwal'), async () => {
            const res = await api('jadwal_simpan', {
              id: id, id_kelas: toInt($('#id_kelas').value), id_mapel: toInt($('#id_mapel').value), id_guru: toInt($('#id_guru').value),
              hari: $('#hari').value, jam_mulai: $('#jam_mulai').value, jam_selesai: $('#jam_selesai').value
            });
            if (res.ok) { flash('success', res.message); go('#/jadwal'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan jadwal.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Data Master: Pengguna ---------- */
  async function viewPenggunaList() {
    const r = await api('pengguna_list');
    if (!r.ok) {
      flash(r.tipe || 'danger', r.error || 'Gagal memuat data pengguna.');
      return { judul: 'Pengguna', aktif: 'pengguna', html: '' };
    }
    const data = r.data || [];
    const idSaya = toInt(S.user.id);

    const baris = data.map((x, i) => {
      const sendiri = toInt(x.id_pengguna) === idSaya;
      return '<tr><td>' + (i + 1) + '</td>' +
        '<td class="fw-semibold">' + esc(x.nama) + (sendiri ? ' <span class="badge text-bg-light border ms-1">Anda</span>' : '') + '</td>' +
        '<td>@' + esc(x.username) + '</td>' +
        '<td><span class="badge text-bg-' + (ROLE_WARNA[x.role] || 'secondary') + '">' + esc(ROLE_LABEL[x.role] || x.role) + '</span></td>' +
        '<td class="small">' + kosongAtau(x.nama_guru) + '</td>' +
        '<td class="text-end text-nowrap">' + btnEdit('#/pengguna/edit?id=' + toInt(x.id_pengguna)) +
          (sendiri ? '' : ' ' + btnHapus(x.id_pengguna, 'akun ' + x.nama + ' (@' + x.username + ')')) + '</td></tr>';
    }).join('') || barisKosong(6);

    const html =
      '<div class="page-head"><p>Kelola akun login beserta perannya masing-masing.</p>' +
        '<a href="#/pengguna/tambah" class="btn btn-primary"><i class="bi bi-person-plus me-1"></i>Tambah Pengguna</a></div>' +
      '<div class="card mb-3"><div class="card-body py-3"><div class="row g-2 small">' +
        '<div class="col-md-6 col-xl-3"><span class="badge text-bg-primary me-1">Admin</span> Akses penuh: data master, presensi, laporan, keterlambatan, pengguna.</div>' +
        '<div class="col-md-6 col-xl-3"><span class="badge text-bg-info me-1">Guru</span> Input presensi dan melihat laporan kehadiran.</div>' +
        '<div class="col-md-6 col-xl-3"><span class="badge text-bg-warning me-1">Guru Piket</span> Catat keterlambatan (scan barcode), presensi, dan laporan.</div>' +
        '<div class="col-md-6 col-xl-3"><span class="badge text-bg-success me-1">Guru BK</span> Dashboard pembinaan siswa, pantau keterlambatan, dan laporan.</div>' +
      '</div></div></div>' +
      '<div class="card"><div class="table-responsive"><table class="table table-hover align-middle mb-0">' +
        '<thead><tr><th>No</th><th>Nama</th><th>Username</th><th>Peran</th><th>Guru Terkait</th><th class="text-end">Aksi</th></tr></thead>' +
        '<tbody>' + baris + '</tbody></table></div></div>';

    return {
      judul: 'Pengguna', aktif: 'pengguna', html: html,
      after: () => {
        S.onDelete = async (id) => {
          const res = await api('pengguna_hapus', { id: toInt(id) });
          flash(res.ok ? 'success' : (res.tipe || 'danger'), res.ok ? res.message : res.error);
          render();
        };
      }
    };
  }

  async function viewPenggunaForm(params, mode) {
    const edit = mode === 'edit';
    const id = edit ? toInt(params.id) : 0;
    const hasil = await Promise.all([api('opsi'), edit ? api('pengguna_get', { id: id }) : Promise.resolve(null)]);
    const o = hasil[0], g = hasil[1];
    if (edit && !g.ok) { flash(g.tipe || 'danger', g.error || 'Akun pengguna tidak ditemukan.'); go('#/pengguna'); return null; }
    const d = edit ? g.data : { id_pengguna: 0, username: '', nama: '', role: 'guru', id_guru: null };
    const dGuru = (o && o.ok && o.guru) || [];
    const opsiRole = Object.keys(ROLE_LABEL).map((kode) =>
      '<option value="' + kode + '"' + (d.role === kode ? ' selected' : '') + '>' + esc(ROLE_LABEL[kode]) + '</option>').join('');

    const html =
      '<div class="page-head"><p>' + (edit ? 'Perbarui akun pengguna.' : 'Buat akun baru untuk guru atau admin.') + '</p>' +
        '<a href="#/pengguna" class="btn btn-outline-secondary"><i class="bi bi-arrow-left me-1"></i>Kembali</a></div>' +
      '<div id="errForm"></div>' +
      '<div class="card" style="max-width:760px"><div class="card-body">' +
        '<form id="formPengguna" class="row g-3" autocomplete="off" novalidate>' +
          '<div class="col-md-5"><label class="form-label" for="nama">Nama Lengkap</label>' +
            '<input type="text" id="nama" name="nama" maxlength="100" class="form-control" required value="' + esc(d.nama) + '"></div>' +
          '<div class="col-md-4"><label class="form-label" for="username">Username</label>' +
            '<input type="text" id="username" name="username" maxlength="30" class="form-control" required value="' + esc(d.username) + '"></div>' +
          '<div class="col-md-3"><label class="form-label" for="role">Peran</label>' +
            '<select id="role" name="role" class="form-select" required>' + opsiRole + '</select></div>' +
          '<div class="col-md-5"><label class="form-label" for="id_guru">Tautkan ke Data Guru <span class="text-muted fw-normal">(opsional)</span></label>' +
            '<select id="id_guru" name="id_guru" class="form-select"><option value="">-- Tidak ditautkan --</option>' +
            opsi(dGuru, 'id_guru', 'nama_guru', d.id_guru === null || d.id_guru === undefined ? '' : d.id_guru) + '</select>' +
            '<div class="form-text">Wajib untuk peran <b>Guru Piket</b> (dipakai sebagai pencatat keterlambatan).</div></div>' +
          '<div class="col-md-7"><label class="form-label" for="password">Password ' + (edit ? '<span class="text-muted fw-normal">(kosongkan jika tidak diubah)</span>' : '') + '</label>' +
            '<input type="password" id="password" name="password" class="form-control" minlength="6" autocomplete="new-password" placeholder="Minimal 6 karakter"></div>' +
          '<div class="col-12 d-flex gap-2"><button type="submit" id="btnSimpanPengguna" class="btn btn-primary"><i class="bi bi-save me-1"></i>Simpan</button>' +
            '<a href="#/pengguna" class="btn btn-outline-secondary">Batal</a></div>' +
        '</form>' +
      '</div></div>';

    return {
      judul: edit ? 'Edit Pengguna' : 'Tambah Pengguna', aktif: 'pengguna', html: html,
      after: () => {
        $('#formPengguna').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const kotak = $('#errForm'); kotak.innerHTML = '';
          const idGuru = $('#id_guru').value;
          sibuk($('#btnSimpanPengguna'), async () => {
            const res = await api('pengguna_simpan', {
              id: id, username: $('#username').value.trim(), nama: $('#nama').value.trim(), role: $('#role').value,
              id_guru: idGuru === '' ? '' : toInt(idGuru), password: $('#password').value
            });
            if (res.ok) { flash('success', res.message); go('#/pengguna'); return; }
            kotak.innerHTML = pesanError([res.error || 'Gagal menyimpan akun pengguna.']);
            window.scrollTo(0, 0);
          });
        });
      }
    };
  }

  /* ---------- Daftar rute ---------- */
  const SEMUA = ['admin', 'guru', 'guru_piket', 'guru_bk'];
  const ROUTES = {
    '/dashboard': { roles: SEMUA, view: viewDashboard },
    '/presensi': { roles: ['admin', 'guru', 'guru_piket'], view: viewPresensi },
    '/laporan': { roles: ['admin', 'guru', 'guru_piket', 'guru_bk'], view: viewLaporan },
    '/catat-terlambat': { roles: ['guru_piket'], view: viewCatat },
    '/keterlambatan': { roles: ['admin', 'guru_piket', 'guru_bk'], view: viewKeterlambatan },
    '/keterlambatan/edit': { roles: ['admin', 'guru_piket'], view: viewEditTerlambatan },
    '/kartu': { roles: ['admin'], view: viewKartu },
    '/siswa': { roles: ['admin'], view: viewSiswaList },
    '/siswa/tambah': { roles: ['admin'], view: (p) => viewSiswaForm(p, 'tambah') },
    '/siswa/edit': { roles: ['admin'], view: (p) => viewSiswaForm(p, 'edit') },
    '/kelas': { roles: ['admin'], view: viewKelasList },
    '/kelas/tambah': { roles: ['admin'], view: (p) => viewKelasForm(p, 'tambah') },
    '/kelas/edit': { roles: ['admin'], view: (p) => viewKelasForm(p, 'edit') },
    '/guru': { roles: ['admin'], view: viewGuruList },
    '/guru/tambah': { roles: ['admin'], view: (p) => viewGuruForm(p, 'tambah') },
    '/guru/edit': { roles: ['admin'], view: (p) => viewGuruForm(p, 'edit') },
    '/mapel': { roles: ['admin'], view: viewMapelList },
    '/mapel/tambah': { roles: ['admin'], view: (p) => viewMapelForm(p, 'tambah') },
    '/mapel/edit': { roles: ['admin'], view: (p) => viewMapelForm(p, 'edit') },
    '/jadwal': { roles: ['admin'], view: viewJadwalList },
    '/jadwal/tambah': { roles: ['admin'], view: (p) => viewJadwalForm(p, 'tambah') },
    '/jadwal/edit': { roles: ['admin'], view: (p) => viewJadwalForm(p, 'edit') },
    '/pengguna': { roles: ['admin'], view: viewPenggunaList },
    '/pengguna/tambah': { roles: ['admin'], view: (p) => viewPenggunaForm(p, 'tambah') },
    '/pengguna/edit': { roles: ['admin'], view: (p) => viewPenggunaForm(p, 'edit') }
  };

  /* ---------- Pendengar global ---------- */
  document.addEventListener('click', (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest('.btn-hapus') : null;
    if (!b) return;
    S.pendingDelete = b.dataset.id;
    const elNama = document.getElementById('hapusNama');
    if (elNama) elNama.textContent = b.dataset.nama || '';
  });

  document.addEventListener('submit', (ev) => {
    if (!ev.target || ev.target.id !== 'formHapus') return;
    ev.preventDefault();
    const id = S.pendingDelete;
    S.pendingDelete = null;
    const cb = S.onDelete;
    if (!cb || id === null || id === undefined || id === '') return;
    let sudah = false;
    const jalankan = () => {
      if (sudah) return;
      sudah = true;
      Promise.resolve().then(() => cb(id)).catch((e) => {
        flash('danger', e && e.message ? e.message : 'Gagal menghapus data.');
        render();
      });
    };
    const modalEl = document.getElementById('modalHapus');
    if (window.bootstrap && modalEl && modalEl.classList.contains('show')) {
      modalEl.addEventListener('hidden.bs.modal', jalankan, { once: true });
      window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      setTimeout(jalankan, 600);
    } else {
      jalankan();
    }
  });

  window.addEventListener('hashchange', () => { render(); });

  /* ---------- PWA: daftarkan service worker (opsional, agar bisa di-install) ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* tetap jalan tanpa service worker */ });
    });
  }

  /* ---------- Mulai ---------- */
  if (!location.hash) {
    try { history.replaceState(null, '', '#/login'); } catch (e) { location.hash = '#/login'; }
  }
  render();
})();
