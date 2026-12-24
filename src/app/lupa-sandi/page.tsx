import Link from "next/link";
import { mintaResetSandi } from "@/app/actions/sandi";
import { MemuatForm } from "@/components/memuat-aksi";

export default async function Halaman({ searchParams }: { searchParams: Promise<{ terkirim?: string; kedaluwarsa?: string }> }) {
  const q = await searchParams;
  return (
    <main id="konten" className="auth-page">
      <section className="auth-card" aria-labelledby="judul">
        <Link className="brand auth-brand" href="/">Gluglu<span>®</span></Link>
        <h1 id="judul">Lupa sandi</h1>
        <p className="muted">Masukkan email akun Anda. Tautan atur ulang akan dikirim ke sana.</p>
        {q.terkirim && <p className="notice success" role="status">Jika email terdaftar dengan kata sandi, tautan sudah dikirim. Cek juga folder spam.</p>}
        {q.kedaluwarsa && <p className="notice error" role="alert">Tautan tidak berlaku lagi. Minta tautan baru.</p>}
        <form action={mintaResetSandi} className="form-stack">
          <label className="field"><span>Email</span><input name="email" type="email" required maxLength={255} /></label>
          <button className="button primary wide" type="submit">Kirim tautan</button>
          <MemuatForm />
        </form>
        <p className="auth-footer"><Link href="/login">Kembali ke halaman masuk</Link></p>
      </section>
    </main>
  );
}
