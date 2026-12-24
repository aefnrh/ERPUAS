import Link from "next/link";
import { aturSandiBaru } from "@/app/actions/sandi";
import { MemuatForm } from "@/components/memuat-aksi";
import { PasswordInput } from "@/components/password-input";

export default async function Halaman({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const q = await searchParams;
  return (
    <main id="konten" className="auth-page">
      <section className="auth-card" aria-labelledby="judul">
        <Link className="brand auth-brand" href="/">Gluglu<span>®</span></Link>
        <h1 id="judul">Sandi baru</h1>
        <form action={aturSandiBaru} className="form-stack">
          <input type="hidden" name="token_hash" value={q.token_hash ?? ""} />
          <div className="field">
            <label htmlFor="sandi-baru">Kata sandi baru <small>Minimal 8 karakter</small></label>
            <PasswordInput id="sandi-baru" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
          </div>
          <button className="button primary wide" type="submit">Simpan kata sandi</button>
          <MemuatForm />
        </form>
        <p className="auth-footer"><Link href="/login">Kembali ke halaman masuk</Link></p>
      </section>
    </main>
  );
}
