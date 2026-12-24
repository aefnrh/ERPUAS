import { Peran, StatusBayar } from "@prisma/client";
import { RevenueChart } from "@/components/revenue-chart";
import { KepalaLaporan } from "@/components/kepala-laporan";
import { rupiah } from "@/lib/format";
import { bacaPeriode, type QueryPeriode } from "@/lib/periode";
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
  searchParams: Promise<QueryPeriode>;
}) {
  await requireRole(Peran.pemilik);
  await batalkanPesananKedaluwarsa();
  const periode = bacaPeriode(await searchParams);
  const { mulai: tanggalMulai, akhir: akhirEksklusif } = periode;

  const pembayaran = await prisma.pembayaran.findMany({
    where: { status_bayar: StatusBayar.sah, tanggal_verifikasi: { gte: tanggalMulai, lt: akhirEksklusif } },
    select: { jumlah_bayar: true, tanggal_verifikasi: true },
    orderBy: { tanggal_verifikasi: "asc" },
  });
  const totalPendapatan = pembayaran.reduce(
    (total, item) => total + item.jumlah_bayar.toNumber(),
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
      <KepalaLaporan judul="Laporan pendapatan" alamat="/pemilik/laporan" periode={periode} />

      <div className="stat-grid">
        <article className="stat-card"><span className="muted">Pendapatan sah</span><strong>{rupiah(totalPendapatan)}</strong></article>
        <article className="stat-card"><span className="muted">Pembayaran sah</span><strong>{pembayaran.length}</strong></article>
        <article className="stat-card"><span className="muted">Rata-rata per pembayaran</span><strong>{rupiah(Math.round(totalPendapatan / (pembayaran.length || 1)))}</strong></article>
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

    </main>
  );
}
