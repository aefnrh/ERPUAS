import { ubahProfil } from "@/app/actions/pelanggan";
import { MemuatForm } from "@/components/memuat-aksi";
import { requireCustomer } from "@/lib/permissions";

export default async function ProfilPage({ searchParams }: { searchParams: Promise<{ error?: string; tersimpan?: string }> }) {
  const p = await requireCustomer();
  const q = await searchParams;
  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading"><div><p className="eyebrow">Akun pelanggan</p><h1>Profil saya</h1></div></header>
      {q.error && <p className="notice error" role="alert">Periksa kembali isian Anda.</p>}
      {q.tersimpan && <p className="notice success" role="status">Profil tersimpan.</p>}
      <form action={ubahProfil} className="card panel form-stack">
        <p className="muted">Email: {p.email}</p>
        <label className="field"><span>Nama lengkap</span><input name="nama" defaultValue={p.nama} required minLength={2} maxLength={120} /></label>
        <label className="field"><span>Nomor telepon</span><input name="no_telepon" type="tel" defaultValue={p.no_telepon} required minLength={6} maxLength={30} /></label>
        <label className="field"><span>Alamat</span><textarea name="alamat" rows={4} defaultValue={p.alamat} required minLength={8} maxLength={2000} /></label>
        <button className="button primary" type="submit">Simpan profil</button>
        <MemuatForm />
      </form>
    </main>
  );
}
