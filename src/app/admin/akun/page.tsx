import { Peran } from "@prisma/client";
import { kelolaAkunStaf } from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { PasswordInput } from "@/components/password-input";
import { StatusBadge } from "@/components/status-badge";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MemuatForm } from "@/components/memuat-aksi";

const pilihanPeran = [
  { nilai: "admin", label: "Admin" },
  { nilai: "petugas", label: "Petugas gudang/pengiriman" },
  { nilai: "pemilik", label: "Pemilik" },
];

const pesanError: Record<string, string> = {
  data: "Periksa kembali data akun.",
  "kata-sandi-wajib": "Kata sandi awal wajib diisi untuk akun baru.",
  "tidak-bisa-nonaktifkan-diri": "Admin tidak dapat menonaktifkan akunnya sendiri.",
  "email-terdaftar": "Email sudah digunakan akun lain.",
};

export default async function AdminAkunPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; peran?: string; aktif?: string; error?: string; tersimpan?: string }>;
}) {
  const admin = await requireRole(Peran.admin);
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const peran = pilihanPeran.some((item) => item.nilai === query.peran)
    ? query.peran as Peran
    : undefined;
  const aktif = query.aktif === "true" ? true : query.aktif === "false" ? false : undefined;
  const akun = await prisma.pengguna.findMany({
    where: {
      peran: { in: [Peran.admin, Peran.petugas, Peran.pemilik] },
      ...(peran ? { peran } : {}),
      ...(aktif !== undefined ? { aktif } : {}),
      ...(q
        ? {
            OR: [
              { nama: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ peran: "asc" }, { nama: "asc" }],
  });

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Akses internal</p><h1>Akun staf</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      {query.error && (
        <p className="notice error" role="alert">
          {pesanError[query.error] ?? "Perubahan akun belum berhasil."}
        </p>
      )}
      {query.tersimpan && <p className="notice success" role="status">Akun staf tersimpan.</p>}
      <section className="card panel" aria-labelledby="judul-akun-baru">
        <h2 id="judul-akun-baru">Tambah akun staf</h2>
        <form action={kelolaAkunStaf} className="form-grid">
          <label className="field"><span>Nama</span><input name="nama" autoComplete="name" required minLength={2} maxLength={120} /></label>
          <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required maxLength={255} /></label>
          <label className="field"><span>Peran</span><select name="peran" defaultValue="petugas" required>{pilihanPeran.map((item) => <option value={item.nilai} key={item.nilai}>{item.label}</option>)}</select></label>
          <input type="hidden" name="aktif" value="true" />
          <div className="field"><label htmlFor="new-staff-password">Kata sandi awal</label><PasswordInput id="new-staff-password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></div>
          <button className="button primary" type="submit">Buat akun staf</button>
          <MemuatForm />
        </form>
      </section>
      <FilterBar action="/admin/akun" query={query} placeholder="Cari nama atau email" filters={[
        { name: "peran", label: "Peran", options: pilihanPeran },
        { name: "aktif", label: "Status akun", options: [{ nilai: "true", label: "Aktif" }, { nilai: "false", label: "Nonaktif" }] },
      ]} />
      {akun.length ? (
        <div className="table-region" tabIndex={0} role="region" aria-label="Daftar akun staf">
          <table className="data-table">
            <caption>Hanya akun admin, petugas, dan pemilik</caption>
            <thead><tr><th scope="col">Akun</th><th scope="col">Ubah data & kata sandi</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {akun.map((item) => (
                <tr key={item.id_pengguna}>
                  <td data-label="Akun"><strong>{item.nama}</strong><br />{item.email}<br /><span className="pill">{item.peran}</span></td>
                  <td data-label="Ubah data & kata sandi">
                    <form action={kelolaAkunStaf} className="form-grid">
                      <input type="hidden" name="id_pengguna" value={item.id_pengguna} />
                      <label className="field"><span>Nama</span><input name="nama" defaultValue={item.nama} required minLength={2} maxLength={120} /></label>
                      <label className="field"><span>Email</span><input name="email" type="email" defaultValue={item.email} required maxLength={255} /></label>
                      <label className="field"><span>Peran</span><select name="peran" defaultValue={item.peran}>{pilihanPeran.map((option) => <option value={option.nilai} key={option.nilai}>{option.label}</option>)}</select></label>
                      <label className="field"><span>Status akun</span><select name="aktif" defaultValue={item.aktif ? "true" : "false"}><option value="true">Aktif</option><option value="false" disabled={item.id_pengguna === admin.id_pengguna}>Nonaktif</option></select></label>
                      <div className="field"><label htmlFor={`reset-password-${item.id_pengguna}`}>Atur ulang kata sandi <small>Opsional, minimal 8 karakter</small></label><PasswordInput id={`reset-password-${item.id_pengguna}`} name="password" autoComplete="new-password" minLength={8} maxLength={128} /></div>
                      <button className="button secondary button-small" type="submit">Simpan akun</button>
                      <MemuatForm />
                    </form>
                  </td>
                  <td data-label="Status"><StatusBadge value={item.aktif ? "aktif" : "nonaktif"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state card">Belum ada akun staf sesuai filter.</p>}
    </main>
  );
}
