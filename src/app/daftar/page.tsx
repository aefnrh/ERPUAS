import Link from "next/link";
import { Suspense } from "react";
import { daftarPelanggan } from "@/app/actions/auth";
import { PasswordInput } from "@/components/password-input";
import { MemuatForm } from "@/components/memuat-aksi";
import { TombolGoogle } from "@/components/tombol-google";
import { googleAktif } from "@/lib/google";

const pesanError: Record<string, string> = {
  data: "Periksa kembali data yang dimasukkan.",
  "email-terdaftar": "Email sudah terdaftar. Silakan masuk (atau pakai tombol Google bila dulu mendaftar dengan Google).",
};

async function DaftarStatus({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  if (!query.error) return null;
  return (
    <p className="notice error" role="alert">
      {pesanError[query.error] ?? "Pendaftaran belum berhasil. Periksa data dan coba lagi."}
    </p>
  );
}

export default function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main id="konten" className="auth-page">
      <section className="auth-card auth-card-wide" aria-labelledby="judul-daftar">
        <Link className="brand auth-brand" href="/">Gluglu<span>®</span></Link>
        <p className="eyebrow">Pelanggan baru</p>
        <h1 id="judul-daftar">Buat akun</h1>
        <p className="muted">Daftar untuk menyimpan keranjang dan melacak pesanan.</p>
        <Suspense fallback={null}>
          <DaftarStatus searchParams={searchParams} />
        </Suspense>
        {googleAktif() && (
          <>
            <TombolGoogle label="Daftar cepat dengan Google" />
            <p className="pemisah">atau daftar manual</p>
          </>
        )}
        <form action={daftarPelanggan} className="form-stack">
          <label className="field">
            <span>Nama lengkap</span>
            <input name="nama" autoComplete="name" required minLength={2} maxLength={120} />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="username" required maxLength={255} />
          </label>
          <label className="field">
            <span>Nomor telepon</span>
            <input name="no_telepon" type="tel" autoComplete="tel" required minLength={6} maxLength={30} />
          </label>
          <label className="field">
            <span>Alamat</span>
            <textarea name="alamat" autoComplete="street-address" rows={3} required minLength={8} maxLength={2000} />
          </label>
          <div className="field">
            <label htmlFor="new-password">Kata sandi <small>Minimal 8 karakter</small></label>
            <PasswordInput id="new-password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
          </div>
          <button className="button primary wide" type="submit">Buat akun pelanggan</button>
          <MemuatForm teks="Membuat akun..." />
        </form>
        <p className="auth-footer">Sudah terdaftar? <Link href="/login">Masuk</Link></p>
      </section>
    </main>
  );
}
