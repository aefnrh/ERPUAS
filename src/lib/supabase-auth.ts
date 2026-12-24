import { createClient } from "@supabase/supabase-js";

// Supabase hanya dipakai untuk membuktikan kepemilikan email saat lupa sandi.
// Login tetap lewat NextAuth, dan kata sandi tetap disimpan di tabel pengguna.
export function supabaseAuth(jenis: "publik" | "admin") {
  const url = process.env.SUPABASE_URL;
  const kunci = jenis === "admin" ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !kunci) throw new Error("Konfigurasi Supabase Auth belum lengkap.");
  return createClient(url, kunci, { auth: { persistSession: false, autoRefreshToken: false } }).auth;
}
