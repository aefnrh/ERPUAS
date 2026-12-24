import { ubahKataSandi } from "@/app/actions/auth";
import { PasswordInput } from "@/components/password-input";
import { requireUser } from "@/lib/permissions";

const pesan: Record<string, string> = {
  data: "Kata sandi baru minimal 8 karakter.",
  "sandi-salah": "Kata sandi saat ini tidak sesuai.",
};

export default async function KataSandiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; berhasil?: string }>;
}) {
  await requireUser();
  const query = await searchParams;
  return (
    <main id="konten" className="page-wrap">
      <section className="card panel" style={{ maxInlineSize: "42rem" }}>
        <p className="eyebrow">Keamanan akun</p>
        <h1>Ubah kata sandi</h1>
        <p className="muted">Gunakan kata sandi baru minimal 8 karakter.</p>
        {query.error && <p className="notice error" role="alert">{pesan[query.error] ?? "Perubahan kata sandi gagal."}</p>}
        {query.berhasil && <p className="notice success" role="status">Kata sandi berhasil diubah.</p>}
        <form action={ubahKataSandi} className="form-stack">
          <div className="field">
            <label htmlFor="current-password">Kata sandi saat ini</label>
            <PasswordInput id="current-password" name="currentPassword" autoComplete="current-password" required maxLength={128} />
          </div>
          <div className="field">
            <label htmlFor="new-password">Kata sandi baru</label>
            <PasswordInput id="new-password" name="newPassword" autoComplete="new-password" required minLength={8} maxLength={128} />
          </div>
          <button className="button primary" type="submit">Simpan kata sandi baru</button>
        </form>
      </section>
    </main>
  );
}
