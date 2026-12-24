export const metadata = { title: "Kebijakan pengembalian" };

// DRAF: sesuaikan dengan aturan toko sebelum dipublikasikan.
export default function Kebijakan() {
  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading"><h1>Kebijakan pengembalian</h1></header>
      <section className="card panel">
        <ul>
          <li>Ajukan pengembalian paling lambat 3 hari setelah barang diterima.</li>
          <li>Berlaku untuk barang cacat, rusak saat pengiriman, atau tidak sesuai pesanan.</li>
          <li>Barang belum dipakai dan dikembalikan beserta kemasannya.</li>
          <li>Sertakan nomor pesanan serta foto atau video saat membuka paket.</li>
          <li>Setelah diperiksa, kami menawarkan penukaran barang atau pengembalian dana.</li>
        </ul>
        <p>Hubungi kami melalui kontak di bagian bawah halaman.</p>
      </section>
    </main>
  );
}
