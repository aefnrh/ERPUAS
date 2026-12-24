import { ubahPelanggan } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Peran } from "@prisma/client";
import { MemuatForm } from "@/components/memuat-aksi";

export default async function AdminPelangganPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole(Peran.admin);
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const pelanggan = await prisma.pelanggan.findMany({
    where: q
      ? {
          OR: [
            { no_telepon: { contains: q, mode: "insensitive" } },
            { alamat: { contains: q, mode: "insensitive" } },
            { pengguna: { nama: { contains: q, mode: "insensitive" } } },
            { pengguna: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {},
    include: { pengguna: true },
    orderBy: { pengguna: { nama: "asc" } },
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Data pelanggan</p><h1>Kelola pelanggan</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      <FilterBar action="/admin/pelanggan" query={query} placeholder="Nama, email, telepon, atau alamat" />
      {pelanggan.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Daftar pelanggan">
          <table className="data-table">
            <caption>Kontak dan alamat pelanggan terdaftar</caption>
            <thead><tr><th scope="col">Pelanggan</th><th scope="col">Email</th><th scope="col">Perbarui kontak</th></tr></thead>
            <tbody>
              {pelanggan.map((item) => (
                <tr key={item.id_pelanggan}>
                  <td data-label="Pelanggan"><strong>{item.pengguna.nama}</strong><br />{item.no_telepon}</td>
                  <td data-label="Email">{item.pengguna.email}</td>
                  <td data-label="Perbarui kontak">
                    <form action={ubahPelanggan} className="form-grid">
                      <input type="hidden" name="id_pelanggan" value={item.id_pelanggan} />
                      <label className="field"><span>Nomor telepon</span><input name="no_telepon" type="tel" autoComplete="tel" defaultValue={item.no_telepon} minLength={6} maxLength={30} required /></label>
                      <label className="field"><span>Alamat</span><textarea name="alamat" autoComplete="street-address" defaultValue={item.alamat} rows={2} minLength={8} maxLength={2000} required /></label>
                      <button className="button secondary button-small" type="submit">Simpan kontak</button>
                      <MemuatForm />
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Tidak ada pelanggan yang cocok dengan pencarian.</p>}
    </main>
  );
}
