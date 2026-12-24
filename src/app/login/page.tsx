import { Suspense } from "react";
import Link from "next/link";
import { Cincin } from "@/components/loader";
import { LoginForm } from "@/components/login-form";
import { TombolGoogle } from "@/components/tombol-google";
import { googleAktif } from "@/lib/google";

const pesanError: Record<string, string> = {
  "akun-nonaktif": "Akun ini sedang dinonaktifkan. Hubungi administrator.",
  "google-staf": "Masuk dengan Google hanya untuk pelanggan. Gunakan email dan kata sandi.",
  "pakai-sandi": "Email ini sudah terdaftar dengan kata sandi. Masuk memakai email dan kata sandi.",
  "google-email": "Email akun Google Anda belum terverifikasi.",
};

async function LoginStatus({
  searchParams,
}: {
  searchParams: Promise<{ terdaftar?: string; sandi?: string; error?: string }>;
}) {
  const query = await searchParams;
  const pesan =
    query.terdaftar === "1"
      ? "Akun berhasil dibuat. Silakan masuk."
      : query.sandi === "1"
        ? "Kata sandi diperbarui. Silakan masuk."
        : undefined;
  // Kode lain berasal dari proses Google, misalnya dibatalkan atau konfigurasi salah.
  const kesalahan = query.error
    ? pesanError[query.error] ?? "Masuk dengan Google belum berhasil. Silakan coba lagi."
    : undefined;
  return (
    <>
      {kesalahan && <p className="notice error" role="alert">{kesalahan}</p>}
      <LoginForm pesan={pesan} />
    </>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ terdaftar?: string; error?: string }>;
}) {

  return (
    <main id="konten" className="auth-page">
      <section className="auth-card" aria-labelledby="judul-masuk">
        <Link className="brand auth-brand" href="/">Gluglu<span>®</span></Link>
        <p className="eyebrow">Selamat datang kembali</p>
        <h1 id="judul-masuk">Masuk ke akun</h1>
        <p className="muted">Kelola pesanan dan temukan tumbler favoritmu.</p>
        <Suspense fallback={<div className="memuat-kecil" role="status" aria-label="Memuat formulir"><Cincin /></div>}>
          <LoginStatus searchParams={searchParams} />
        </Suspense>
        {googleAktif() && (
          <>
            <p className="pemisah">atau</p>
            <TombolGoogle label="Masuk dengan Google" />
          </>
        )}
        <p className="auth-footer">Belum punya akun? <Link href="/daftar">Daftar sebagai pelanggan</Link></p>
      </section>
    </main>
  );
}
