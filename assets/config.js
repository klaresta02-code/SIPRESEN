// ============================================================
// KONFIGURASI SIPRESEN (versi GitHub Pages + Supabase)
// ------------------------------------------------------------
// Isi dua nilai di bawah dengan milik project Supabase Anda:
//   1. Buka https://supabase.com/dashboard -> pilih project Anda.
//   2. Menu "Project Settings" (ikon gerigi) -> "API".
//   3. Salin "Project URL" ke SUPABASE_URL (tanpa /rest/v1/).
//   4. Salin "anon public" key ke SUPABASE_ANON_KEY. Di Supabase versi baru,
//      nilainya ada di Settings > API Keys dengan nama "Publishable key"
//      (diawali "sb_publishable_..."). JANGAN pakai "Secret keys" (sb_secret_...).
//
// Catatan keamanan:
//   - anon key memang boleh tampil di kode publik (tanpa anon key apa pun
//     yang Anda kirim ke browser tetap bisa dibaca pengunjung). Keamanan data
//     diatur oleh Row Level Security + fungsi api() di database.
//   - JANGAN pernah menaruh "service_role" key di file ini.
//
// APP_ENV:
//   - 'local'      -> kotak akun demo (admin/admin123 dst.) tampil di halaman login.
//   - 'production' -> kotak akun demo disembunyikan (pakai ini saat website online).
// ============================================================
window.SIPRESEN_CONFIG = {
  SUPABASE_URL: 'https://obgldrubldimgxlncrae.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_mtBPZ7PTJjG7-8YTFYaaLQ_fnG1rwDI',
  APP_ENV: 'production'
};
