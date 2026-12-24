import Link from "next/link";

export default function AksesDitolakPage() {
  return (
    <main id="konten" className="page-wrap">
      <section className="card panel">
        <p className="eyebrow">Akses terbatas</p>
        <h1>Akun ini tidak memiliki akses ke halaman tersebut.</h1>
        <p className="muted">Gunakan menu sesuai peran akun Anda atau kembali ke katalog.</p>
        <Link className="button primary" href="/">Kembali ke katalog</Link>
      </section>
    </main>
  );
}
