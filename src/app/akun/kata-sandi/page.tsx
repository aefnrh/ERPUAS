import { ubahKataSandi } from "@/app/actions/auth";
import { PasswordInput } from "@/components/password-input";
import { requireUser } from "@/lib/permissions";
import { MemuatForm } from "@/components/memuat-aksi";
import { TANPA_SANDI } from "@/lib/google";
import { prisma } from "@/lib/prisma";

const pesan: Record<string, string> = {
  data: "Kata sandi baru minimal 8 karakter.",
  "sandi-salah": "Kata sandi saat ini tidak sesuai.",
};

export default async function KataSandiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; berhasil?: string }>;
}) {
  const pengguna = await requireUser();
  const akun = await prisma.pengguna.findUnique({
    where: { id_pengguna: pengguna.id_pengguna },
    select: { kata_sandi_hash: true },
  });
  if (akun?.kata_sandi_hash === TANPA_SANDI) {
    return (
      <main id="konten" className="page-wrap">
        <section className="card panel" style={{ maxInlineSize: "42rem" }}>
          <p className="eyebrow">Keamanan akun</p>
          <h1>Akun Google</h1>
          <p className="muted">Anda masuk memakai Google ({pengguna.email}), jadi tidak ada kata sandi toko yang perlu diubah.</p>
        </section>
      </main>
    );
  }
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
          <MemuatForm />
        </form>
      </section>
    </main>
  );
}
