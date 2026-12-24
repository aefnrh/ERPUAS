import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";

async function LoginStatus({
  searchParams,
}: {
  searchParams: Promise<{ terdaftar?: string; error?: string }>;
}) {
  const query = await searchParams;
  const pesan =
    query.terdaftar === "1"
      ? "Akun berhasil dibuat. Silakan masuk."
      : query.error === "akun-nonaktif"
        ? "Akun ini sedang dinonaktifkan. Hubungi administrator."
        : undefined;
  return <LoginForm pesan={pesan} />;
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
        <Suspense fallback={<p className="muted">Memuat formulir...</p>}>
          <LoginStatus searchParams={searchParams} />
        </Suspense>
        <p className="auth-footer">Belum punya akun? <Link href="/daftar">Daftar sebagai pelanggan</Link></p>
      </section>
    </main>
  );
}
