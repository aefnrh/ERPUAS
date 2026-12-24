import Link from "next/link";
import { notFound } from "next/navigation";
import { MetodePembayaran, StatusBayar, StatusPesanan } from "@prisma/client";
import { z } from "zod";
import {
  mulaiPembayaranMidtrans,
  unggahBuktiPembayaran,
} from "@/app/actions/payments";
import { batalkanPesananSaya, terimaPesanan } from "@/app/actions/pelanggan";
import { simpanUlasan } from "@/app/actions/ulasan";
import { RatingCair } from "@/components/rating-cair";
import { StatusBadge } from "@/components/status-badge";
import { tanggal, rupiah } from "@/lib/format";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { getPaymentInstructions } from "@/lib/payment-instructions";
import { isMidtransConfigured } from "@/lib/midtrans";
import { requireCustomer } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MemuatForm } from "@/components/memuat-aksi";

const pesanError: Record<string, string> = {
  "tidak-bisa-dibatalkan": "Pesanan ini sudah tidak bisa dibatalkan.",
  "midtrans-batal": "Transaksi Midtrans belum bisa dibatalkan. Coba lagi atau tunggu hingga batas bayar habis.",
  "belum-bisa-diterima": "Pesanan ini belum bisa ditandai diterima.",
  bukti: "Pilih file bukti pembayaran yang valid.",
  "jenis-atau-ukuran-bukti": "File harus JPG, PNG, atau PDF dan ukurannya maksimal 2 MB.",
  "isi-bukti-tidak-valid": "Isi file tidak sesuai dengan format yang dipilih.",
  "pesanan-tidak-ditemukan": "Pesanan tidak ditemukan.",
  "batas-bayar-terlewati": "Batas pembayaran sudah lewat. Hubungi admin bila perlu bantuan.",
  "instruksi-pembayaran-belum-tersedia": "Pembayaran belum dapat dilakukan karena rekening toko belum dikonfigurasi. Hubungi admin.",
  "midtrans-belum-dikonfigurasi": "Pembayaran online belum dikonfigurasi. Hubungi admin atau gunakan transfer manual bila tersedia.",
  "midtrans-gagal": "Halaman pembayaran Midtrans belum dapat dibuat. Silakan coba lagi beberapa saat.",
  "midtrans-sedang-aktif": "Transaksi Midtrans sebelumnya masih aktif. Lanjutkan pembayaran tersebut atau tunggu statusnya diperbarui.",
  "midtrans-sedang-diproses": "Permintaan pembayaran sedang diproses. Muat ulang halaman sebelum mencoba lagi.",
  "metode-pembayaran-sedang-aktif": "Metode pembayaran sebelumnya masih aktif. Selesaikan atau tunggu statusnya sebelum memilih metode lain.",
  "total-pesanan-tidak-valid": "Total pesanan tidak dapat diproses sebagai pembayaran Rupiah. Hubungi admin.",
  "batas-bayar-hampir-habis": "Waktu pembayaran hampir habis sehingga transaksi online baru tidak dapat dibuat. Muat ulang pesanan atau gunakan transfer manual bila tersedia.",
};

export default async function DetailPesananPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; bukti?: string; midtrans?: string }>;
}) {
  const pelanggan = await requireCustomer();
  await batalkanPesananKedaluwarsa();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.string().uuid().safeParse(id).success) notFound();
  const pesanan = await prisma.pesanan.findFirst({
    where: {
      id_pesanan: id,
      id_pelanggan: pelanggan.id_pelanggan,
    },
    include: {
      detail_pesanan: { include: { varian_produk: { include: { produk: true } } } },
      pembayaran: { orderBy: { tanggal_bayar: "desc" } },
      pengiriman: true,
    },
  });
  if (!pesanan) notFound();
  const produkDibeli = [...new Map(pesanan.detail_pesanan.map((d) => [d.varian_produk.produk.id_produk, d.varian_produk.produk])).values()];
  const ulasan = await prisma.ulasan.findMany({
    where: { id_pelanggan: pelanggan.id_pelanggan, id_produk: { in: produkDibeli.map((p) => p.id_produk) } },
  });

  const bisaBayar =
    pesanan.status_pesanan === StatusPesanan.menunggu_pembayaran &&
    pesanan.batas_bayar > new Date();
  const instruksiPembayaran = bisaBayar ? getPaymentInstructions() : null;
  const midtransTersedia = bisaBayar && isMidtransConfigured();
  const pembayaranAktif = pesanan.pembayaran.find(
    (item) => item.status_bayar === StatusBayar.menunggu,
  );
  const midtransAktif =
    pembayaranAktif?.metode_pembayaran === MetodePembayaran.midtrans;

  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Ringkasan transaksi</p>
          <h1>Pesanan {pesanan.id_pesanan.slice(0, 8).toUpperCase()}</h1>
        </div>
        <Link className="button secondary" href="/pesanan">Kembali ke pesanan</Link>
      </header>
      {query.error && (
        <p className="notice error" role="alert">
          {pesanError[query.error] ?? "Bukti pembayaran belum berhasil diproses."}
        </p>
      )}
      {query.bukti && <p className="notice success" role="status">Bukti pembayaran terkirim untuk diverifikasi.</p>}
      {query.midtrans === "selesai" && (
        <p className="notice" role="status">
          Anda kembali dari Midtrans. Status pesanan diperbarui setelah notifikasi pembayaran diverifikasi oleh server.
        </p>
      )}

      <div className="dashboard-grid">
        <section className="card panel">
          <p className="eyebrow">Status pesanan</p>
          <p><StatusBadge value={pesanan.status_pesanan} /></p>
          <p className="muted">Dibuat {tanggal(pesanan.tanggal_pesan)}</p>
          {pesanan.status_pesanan === StatusPesanan.menunggu_pembayaran && (
            <p className="muted">Batas pembayaran: {tanggal(pesanan.batas_bayar)}</p>
          )}
          {pesanan.pengiriman && (
            <div>
              <h2>Pengiriman</h2>
              <p>{pesanan.pengiriman.kurir} · nomor resi <strong>{pesanan.pengiriman.no_resi}</strong></p>
              <StatusBadge value={pesanan.pengiriman.status_kirim} />
              {pesanan.pengiriman.tanggal_diterima && <p>Diterima {tanggal(pesanan.pengiriman.tanggal_diterima)}</p>}
            </div>
          )}
          <h2>Alamat kirim</h2>
          <p>{pesanan.alamat_kirim}</p>
          {pesanan.status_pesanan === StatusPesanan.menunggu_pembayaran && (
            <form action={batalkanPesananSaya}>
              <input type="hidden" name="id_pesanan" value={pesanan.id_pesanan} />
              <button className="button danger" type="submit" data-konfirmasi="Batalkan pesanan ini?">Batalkan pesanan</button>
              <MemuatForm />
            </form>
          )}
          {pesanan.status_pesanan === StatusPesanan.diproses && pesanan.pengiriman && (
            <form action={terimaPesanan}>
              <input type="hidden" name="id_pesanan" value={pesanan.id_pesanan} />
              <button className="button primary" type="submit" data-konfirmasi="Barang sudah Anda terima dengan baik?">Pesanan diterima</button>
              <MemuatForm />
            </form>
          )}
        </section>

        <section className="card panel">
          <p className="eyebrow">Pembayaran</p>
          <p className="product-price">{rupiah(pesanan.total)}</p>
          {bisaBayar ? (
            <>
              {midtransTersedia && pembayaranAktif?.metode_pembayaran !== MetodePembayaran.transfer_manual && (
                <section aria-labelledby="judul-midtrans">
                  <h2 id="judul-midtrans">Pembayaran online</h2>
                  <p className="muted">
                    Bayar dengan metode yang tersedia di Midtrans. Status pembayaran akan dikonfirmasi otomatis oleh server.
                  </p>
                  <form action={mulaiPembayaranMidtrans} className="form-stack">
                    <input type="hidden" name="id_pesanan" value={pesanan.id_pesanan} />
                    <button className="button primary" type="submit">
                      {midtransAktif ? "Lanjutkan pembayaran Midtrans" : "Bayar dengan Midtrans"} · {rupiah(pesanan.total)}
                    </button>
                    <MemuatForm />
                  </form>
                </section>
              )}
              {midtransAktif && !midtransTersedia && (
                <p className="notice error" role="alert">
                  Transaksi Midtrans masih aktif, tetapi konfigurasi pembayaran tidak tersedia. Hubungi toko; transfer manual tidak dapat digunakan bersamaan.
                </p>
              )}
              {instruksiPembayaran && !midtransAktif ? (
              <>
                <section aria-labelledby="judul-transfer">
                  <h2 id="judul-transfer">Transfer ke rekening toko</h2>
                  <dl>
                    <div><dt>Bank</dt><dd>{instruksiPembayaran.bank}</dd></div>
                    <div><dt>Nomor rekening</dt><dd><bdi dir="ltr">{instruksiPembayaran.accountNumber}</bdi></dd></div>
                    <div><dt>Atas nama</dt><dd>{instruksiPembayaran.accountHolder}</dd></div>
                    <div><dt>Jumlah transfer</dt><dd><strong>{rupiah(pesanan.total)}</strong></dd></div>
                  </dl>
                  <p className="muted">Transfer tepat sesuai jumlah di atas.</p>
                </section>
                <form action={unggahBuktiPembayaran} className="form-stack">
                  <input type="hidden" name="id_pesanan" value={pesanan.id_pesanan} />
                  <label className="field">
                    <span>Unggah bukti transfer</span>
                    <small>JPG, PNG, atau PDF · maksimal 2 MB</small>
                    <input type="file" name="bukti" accept="image/jpeg,image/png,application/pdf" required />
                  </label>
                  <button className="button primary" type="submit">Kirim bukti pembayaran</button>
                  <MemuatForm />
                </form>
              </>
              ) : !instruksiPembayaran && !midtransTersedia && !midtransAktif ? (
              <p className="notice error" role="alert">
                Pembayaran belum dapat dilakukan karena rekening toko dan Midtrans belum dikonfigurasi. Silakan hubungi toko.
              </p>
              ) : null}
            </>
          ) : pesanan.status_pesanan === StatusPesanan.menunggu_pembayaran ? (
            <p className="notice error">Waktu pembayaran telah habis. Pesanan dibatalkan atau menunggu pemeriksaan sistem.</p>
          ) : (
            <p className="muted">Bukti pembayaran tidak dapat diunggah pada status ini.</p>
          )}
        </section>
      </div>

      <section className="card panel" aria-labelledby="judul-rincian">
        <h2 id="judul-rincian">Rincian produk</h2>
        <div className="table-region" tabIndex={0} role="region" aria-label="Rincian produk pesanan">
          <table className="data-table">
            <caption>Harga yang tersimpan saat pesanan dibuat</caption>
            <thead><tr><th scope="col">Produk</th><th scope="col">Harga satuan</th><th scope="col">Jumlah</th><th scope="col">Subtotal</th></tr></thead>
            <tbody>
              {pesanan.detail_pesanan.map((item) => (
                <tr key={item.id_varian}>
                  <td data-label="Produk">{item.varian_produk.produk.nama_produk} · {item.varian_produk.ukuran} · {item.varian_produk.warna}</td>
                  <td data-label="Harga satuan">{rupiah(item.harga_satuan)}</td>
                  <td data-label="Jumlah">{item.jumlah}</td>
                  <td data-label="Subtotal">{rupiah(item.harga_satuan.toNumber() * item.jumlah)}</td>
                </tr>
              ))}
              <tr><th scope="row">Ongkos kirim</th><td /><td /><td>{rupiah(pesanan.total.toNumber() - pesanan.detail_pesanan.reduce((n, i) => n + i.harga_satuan.toNumber() * i.jumlah, 0))}</td></tr>
              <tr><th scope="row">Total</th><td /><td /><td><strong>{rupiah(pesanan.total)}</strong></td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="card panel" aria-labelledby="judul-riwayat-bayar">
        <h2 id="judul-riwayat-bayar">Riwayat pembayaran</h2>
        {pesanan.pembayaran.length ? (
          <ul className="list-links">
            {pesanan.pembayaran.map((item) => (
              <li key={item.id_pembayaran}>
                {item.bukti_bayar ? (
                  <a href={`/api/pembayaran/${item.id_pembayaran}/bukti`} target="_blank" rel="noreferrer">
                  <span>{tanggal(item.tanggal_bayar)} · {rupiah(item.jumlah_bayar)}</span>
                    <span>Transfer manual · <StatusBadge value={item.status_bayar} /> {item.catatan}</span>
                  </a>
                ) : (
                  <div>
                    <span>{tanggal(item.tanggal_bayar)} · {rupiah(item.jumlah_bayar)}</span>
                    <span>Midtrans · {item.midtrans_status ?? "menunggu"} · <StatusBadge value={item.status_bayar} /> {item.catatan}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="muted">Belum ada riwayat pembayaran.</p>}
      </section>
      {pesanan.status_pesanan === StatusPesanan.selesai && (
        <section className="card panel">
          <h2>Ulasan produk</h2>
          {produkDibeli.map((produk) => {
            const lama = ulasan.find((u) => u.id_produk === produk.id_produk);
            return (
              <form key={produk.id_produk} action={simpanUlasan} className="form-stack">
                <input type="hidden" name="id_pesanan" value={pesanan.id_pesanan} />
                <input type="hidden" name="id_produk" value={produk.id_produk} />
                <strong>{produk.nama_produk}</strong>
                <RatingCair awal={lama?.rating} />
                <label className="field"><span>Komentar (opsional)</span><textarea name="komentar" rows={3} maxLength={500} defaultValue={lama?.komentar ?? ""} /></label>
                <button className="button primary" type="submit">{lama ? "Perbarui ulasan" : "Kirim ulasan"}</button>
                <MemuatForm />
              </form>
            );
          })}
        </section>
      )}
    </main>
  );
}
