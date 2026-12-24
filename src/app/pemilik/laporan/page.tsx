import { Peran, StatusBayar } from "@prisma/client";
import { RevenueChart } from "@/components/revenue-chart";
import { tanggalInput, tanggalLokalAkhir, tanggalLokalAwal, rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const zonaJakarta = "Asia/Jakarta";

function kunciTanggalJakarta(nilai: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zonaJakarta,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(nilai);
}

function tanggalLabel(nilai: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: zonaJakarta,
    day: "2-digit",
    month: "short",
  }).format(nilai);
}

export default async function LaporanPemilikPage({
  searchParams,
}: {
  searchParams: Promise<{ mulai?: string; sampai?: string }>;
}) {
  await requireRole(Peran.pemilik);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const sekarang = new Date();
  const tanggalSampaiDefault = tanggalInput(sekarang);
  const tanggalMulaiDefault = tanggalInput(new Date(sekarang.getTime() - 29 * 24 * 60 * 60 * 1000));
  let tanggalMulai = tanggalLokalAwal(query.mulai ?? "") ?? tanggalLokalAwal(tanggalMulaiDefault)!;
  let tanggalSampaiAwal = tanggalLokalAwal(query.sampai ?? "") ?? tanggalLokalAwal(tanggalSampaiDefault)!;
  let rentangTidakValid = false;
  if (tanggalSampaiAwal < tanggalMulai) {
    rentangTidakValid = true;
    tanggalMulai = tanggalLokalAwal(tanggalMulaiDefault)!;
    tanggalSampaiAwal = tanggalLokalAwal(tanggalSampaiDefault)!;
  }
  const akhirEksklusif = tanggalLokalAkhir(tanggalInput(tanggalSampaiAwal))!;
  const jumlahHari = Math.ceil((akhirEksklusif.getTime() - tanggalMulai.getTime()) / 86_400_000);
  if (jumlahHari > 366) {
    rentangTidakValid = true;
    tanggalMulai = new Date(akhirEksklusif.getTime() - 366 * 86_400_000);
  }

  const [pembayaran, varian, totalPesanan] = await Promise.all([
    prisma.pembayaran.findMany({
      where: {
        status_bayar: StatusBayar.sah,
        tanggal_verifikasi: { gte: tanggalMulai, lt: akhirEksklusif },
      },
      select: { jumlah_bayar: true, tanggal_verifikasi: true },
      orderBy: { tanggal_verifikasi: "asc" },
    }),
    prisma.varian_produk.findMany({
      select: {
        harga: true,
        stok_fisik: true,
        stok_dipesan: true,
        stok_minimum: true,
        produk: { select: { nama_produk: true } },
        ukuran: true,
        warna: true,
      },
      orderBy: [{ produk: { nama_produk: "asc" } }, { ukuran: "asc" }],
    }),
    prisma.pesanan.count({
      where: { tanggal_pesan: { gte: tanggalMulai, lt: akhirEksklusif } },
    }),
  ]);
  const totalPendapatan = pembayaran.reduce(
    (total, item) => total + item.jumlah_bayar.toNumber(),
    0,
  );
  const stokFisik = varian.reduce((total, item) => total + item.stok_fisik, 0);
  const stokDipesan = varian.reduce((total, item) => total + item.stok_dipesan, 0);
  const stokTersedia = stokFisik - stokDipesan;
  const stokPeringatan = varian.filter(
    (item) => item.stok_fisik - item.stok_dipesan <= item.stok_minimum,
  );
  const nilaiPersediaan = varian.reduce(
    (total, item) => total + item.harga.toNumber() * item.stok_fisik,
    0,
  );

  const pendapatanPerHari = new Map<string, number>();
  for (const pembayaranItem of pembayaran) {
    if (!pembayaranItem.tanggal_verifikasi) continue;
    const hari = kunciTanggalJakarta(pembayaranItem.tanggal_verifikasi);
    pendapatanPerHari.set(
      hari,
      (pendapatanPerHari.get(hari) ?? 0) + pembayaranItem.jumlah_bayar.toNumber(),
    );
  }
  const chartData: { tanggal: string; pendapatan: number }[] = [];
  for (let hari = new Date(tanggalMulai); hari < akhirEksklusif; hari = new Date(hari.getTime() + 86_400_000)) {
    const kunci = kunciTanggalJakarta(hari);
    chartData.push({
      tanggal: tanggalLabel(hari),
      pendapatan: pendapatanPerHari.get(kunci) ?? 0,
    });
  }

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Ringkasan usaha</p><h1>Laporan pemilik</h1></div>
        <p className="muted">Zona waktu laporan: {zonaJakarta}</p>
      </header>
      {rentangTidakValid && <p className="notice error" role="status">Rentang tanggal tidak valid atau lebih dari 366 hari; laporan menampilkan rentang yang dibatasi.</p>}
      <search aria-label="Filter tanggal laporan">
        <form className="filter-form" action="/pemilik/laporan" method="get">
          <label className="field"><span>Dari tanggal (WIB)</span><input type="date" name="mulai" defaultValue={tanggalInput(tanggalMulai)} required /></label>
          <label className="field"><span>Sampai tanggal (WIB)</span><input type="date" name="sampai" defaultValue={tanggalInput(tanggalSampaiAwal)} required /></label>
          <button className="button primary" type="submit">Tampilkan laporan</button>
        </form>
      </search>

      <div className="stat-grid">
        <article className="stat-card"><span className="muted">Pendapatan sah</span><strong>{rupiah(totalPendapatan)}</strong><small>{pembayaran.length} pembayaran dalam periode</small></article>
        <article className="stat-card"><span className="muted">Pesanan dibuat</span><strong>{totalPesanan}</strong><small>Berdasarkan tanggal pesanan</small></article>
        <article className="stat-card"><span className="muted">Stok tersedia</span><strong>{stokTersedia}</strong><small>Fisik {stokFisik} · Dipesan {stokDipesan}</small></article>
        <article className="stat-card"><span className="muted">Nilai persediaan fisik</span><strong>{rupiah(nilaiPersediaan)}</strong><small>Harga saat ini × stok fisik</small></article>
      </div>

      <RevenueChart data={chartData} />
      <section className="card panel" aria-labelledby="judul-pendapatan-harian">
        <h2 id="judul-pendapatan-harian">Pendapatan per hari</h2>
        <div className="table-region" tabIndex={0} role="region" aria-label="Tabel pendapatan sah per hari">
          <table className="data-table">
            <caption>Hanya pembayaran berstatus sah berdasarkan tanggal verifikasi WIB</caption>
            <thead><tr><th scope="col">Tanggal WIB</th><th scope="col">Pendapatan sah</th></tr></thead>
            <tbody>{chartData.map((item, index) => (
              <tr key={`${item.tanggal}-${index}`}><th scope="row">{item.tanggal}</th><td data-label="Pendapatan sah">{rupiah(item.pendapatan)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="card panel" aria-labelledby="judul-persediaan">
        <h2 id="judul-persediaan">Persediaan dan peringatan stok minimum</h2>
        <p className="muted">{stokPeringatan.length} varian perlu diperiksa karena stok tersedia ≤ stok minimum.</p>
        {stokPeringatan.length ? (
          <ul className="list-links">{stokPeringatan.map((item) => (
            <li key={`${item.produk.nama_produk}-${item.ukuran}-${item.warna}`}>
              <span>{item.produk.nama_produk} · {item.ukuran} · {item.warna}</span>
              <span>{item.stok_fisik - item.stok_dipesan} tersedia / minimum {item.stok_minimum}</span>
            </li>
          ))}</ul>
        ) : <p className="notice success">Seluruh varian berada di atas batas minimum.</p>}
      </section>
    </main>
  );
}
