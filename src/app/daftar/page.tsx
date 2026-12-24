import { FormDaftar } from "@/components/form-daftar";
import Link from "next/link";
import { TombolGoogle } from "@/components/tombol-google";
import { googleAktif } from "@/lib/google";

export default function DaftarPage() {
  return (
    <main id="konten" className="auth-page">
      <section className="auth-card auth-card-wide" aria-labelledby="judul-daftar">
        <Link className="brand auth-brand" href="/">Gluglu<span>®</span></Link>
        <p className="eyebrow">Pelanggan baru</p>
        <h1 id="judul-daftar">Buat akun</h1>
        <p className="muted">Daftar untuk menyimpan keranjang dan melacak pesanan.</p>
        {googleAktif() && (
          <>
            <TombolGoogle label="Daftar cepat dengan Google" />
            <p className="pemisah">atau daftar manual</p>
          </>
        )}
        <FormDaftar />
        <p className="auth-footer">Sudah terdaftar? <Link href="/login">Masuk</Link></p>
      </section>
    </main>
  );
}
