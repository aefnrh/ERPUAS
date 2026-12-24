import { redirect } from "next/navigation";
import { lengkapiProfil } from "@/app/actions/auth";
import { MemuatForm } from "@/components/memuat-aksi";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function LengkapiProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const pengguna = await requireRole("pelanggan");
  const ada = await prisma.pelanggan.findUnique({
    where: { id_pengguna: pengguna.id_pengguna },
    select: { id_pelanggan: true },
  });
  if (ada) redirect("/#produk");
  const query = await searchParams;

  return (
    <main id="konten" className="auth-page">
      <section className="auth-card" aria-labelledby="judul-profil">
        <p className="eyebrow">Satu langkah lagi</p>
        <h1 id="judul-profil">Lengkapi profil</h1>
        <p className="muted">Halo, {pengguna.nama}. Kami perlu nomor telepon dan alamat untuk mengirim pesananmu.</p>
        {query.error && <p className="notice error" role="alert">Periksa kembali nomor telepon dan alamat.</p>}
        <form action={lengkapiProfil} className="form-stack">
          <label className="field">
            <span>Nomor telepon</span>
            <input name="no_telepon" type="tel" autoComplete="tel" required minLength={6} maxLength={30} />
          </label>
          <label className="field">
            <span>Alamat</span>
            <textarea name="alamat" autoComplete="street-address" rows={3} required minLength={8} maxLength={2000} />
          </label>
          <button className="button primary wide" type="submit">Simpan dan mulai belanja</button>
          <MemuatForm teks="Menyimpan..." />
        </form>
      </section>
    </main>
  );
}
