import { NavLink } from "@/components/nav-link";
import { TombolCetak } from "@/components/tombol-cetak";
import type { bacaPeriode } from "@/lib/periode";
import { MemuatForm } from "@/components/memuat-aksi";

type Props = { judul: string; alamat: string; periode: ReturnType<typeof bacaPeriode> };

export function KepalaLaporan({ judul, alamat, periode }: Props) {
  return (
    <>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Gluglu · Laporan pemilik</p>
          <h1>{judul}</h1>
          <p className="muted">Periode {periode.dariTeks} sampai {periode.sampaiTeks} (WIB)</p>
        </div>
        <TombolCetak />
      </header>
      <nav className="tab-laporan" aria-label="Jenis laporan">
        <NavLink href="/pemilik/laporan/penjualan" label="Penjualan" />
        {/* "/pemilik/laporan" adalah induk laporan lain, jadi penandanya diatur di CSS */}
        <a href="/pemilik/laporan" aria-current={alamat === "/pemilik/laporan" ? "page" : undefined}>Pendapatan</a>
        <NavLink href="/pemilik/laporan/persediaan" label="Persediaan & mutasi" />
      </nav>
      {periode.dibatasi && <p className="notice error" role="status">Rentang tanggal tidak valid atau lebih dari 366 hari; laporan menampilkan rentang yang dibatasi.</p>}
      <search aria-label="Filter tanggal laporan">
        <form className="filter-form" action={alamat} method="get">
          <label className="field"><span>Dari tanggal</span><input type="date" name="mulai" defaultValue={periode.dariTeks} required /></label>
          <label className="field"><span>Sampai tanggal</span><input type="date" name="sampai" defaultValue={periode.sampaiTeks} required /></label>
          <button className="button primary" type="submit">Tampilkan</button>
          <MemuatForm teks="Memuat data..." />
        </form>
      </search>
    </>
  );
}
