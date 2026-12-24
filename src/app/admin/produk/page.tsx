import {
  aturAktifProduk,
  simpanProduk,
  ubahVarian,
} from "@/app/actions/erp";
import { FilterBar } from "@/components/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { requireRole } from "@/lib/permissions";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { Peran } from "@prisma/client";
import { MemuatForm } from "@/components/memuat-aksi";

const pesanError: Record<string, string> = {
  data: "Periksa kembali data produk dan varian.",
  varian: "Periksa kembali data varian dan harga.",
  "varian-wajib": "Produk baru harus memiliki varian pertama.",
  "varian-tidak-lengkap": "Ukuran, warna, dan harga varian harus diisi bersama.",
  "varian-duplikat": "Kombinasi ukuran dan warna tersebut sudah ada untuk produk ini.",
};

export default async function AdminProdukPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; aktif?: string; error?: string; tersimpan?: string }>;
}) {
  await requireRole(Peran.admin);
  await batalkanPesananKedaluwarsa();
  const query = await searchParams;
  const q = query.q?.trim().slice(0, 100);
  const aktif = query.aktif === "true" ? true : query.aktif === "false" ? false : undefined;
  const produk = await prisma.produk.findMany({
    where: {
      ...(aktif !== undefined ? { aktif } : {}),
      ...(q
        ? {
            OR: [
              { nama_produk: { contains: q, mode: "insensitive" } },
              { deskripsi: { contains: q, mode: "insensitive" } },
              { varian_produk: { some: { warna: { contains: q, mode: "insensitive" } } } },
              { varian_produk: { some: { ukuran: { contains: q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    include: { varian_produk: { orderBy: [{ ukuran: "asc" }, { warna: "asc" }] } },
    orderBy: { nama_produk: "asc" },
  });
  return (
    <main id="konten" className="page-wrap">
      <header className="page-heading">
        <div><p className="eyebrow">Master data</p><h1>Produk & varian</h1></div>
        <a className="button secondary" href="/admin">Kembali ke operasional</a>
      </header>
      {query.error && (
        <p className="notice error" role="alert">
          {pesanError[query.error] ?? "Perubahan produk atau varian belum berhasil."}
        </p>
      )}
      {query.tersimpan && <p className="notice success" role="status">Perubahan produk tersimpan.</p>}

      <section className="card panel" aria-labelledby="judul-produk-baru">
        <h2 id="judul-produk-baru">Tambah produk dan varian pertama</h2>
        <form action={simpanProduk} className="form-grid">
          <label className="field"><span>Nama produk</span><input name="nama_produk" required minLength={2} maxLength={160} /></label>
          <label className="field"><span>Deskripsi</span><textarea name="deskripsi" rows={2} required minLength={5} maxLength={5000} /></label>
          <label className="field"><span>Ukuran varian pertama</span><input name="ukuran" required maxLength={40} placeholder="Contoh: 500 ml" /></label>
          <label className="field"><span>Warna varian pertama</span><input name="warna" required maxLength={60} placeholder="Contoh: Sage" /></label>
          <label className="field"><span>Harga (Rupiah)</span><input name="harga" type="number" min="1" step="1" required /></label>
          <button className="button primary" type="submit">Buat produk</button>
          <MemuatForm />
        </form>
      </section>

      <FilterBar
        action="/admin/produk"
        query={query}
        placeholder="Cari nama, warna, atau ukuran"
        filters={[{ name: "aktif", label: "Status produk", options: [{ nilai: "true", label: "Aktif" }, { nilai: "false", label: "Nonaktif" }] }]}
      />
      {produk.map((item) => (
        <section className="card panel" key={item.id_produk} aria-labelledby={`produk-${item.id_produk}`}>
          <header className="page-heading">
            <div>
              <h2 id={`produk-${item.id_produk}`}>{item.nama_produk}</h2>
              <p className="muted">{item.deskripsi}</p>
            </div>
            <StatusBadge value={item.aktif ? "sah" : "dibatalkan"} />
          </header>
          <form action={simpanProduk} className="form-grid">
            <input type="hidden" name="id_produk" value={item.id_produk} />
            <label className="field"><span>Nama produk</span><input name="nama_produk" defaultValue={item.nama_produk} required maxLength={160} /></label>
            <label className="field"><span>Deskripsi</span><textarea name="deskripsi" defaultValue={item.deskripsi} rows={2} required maxLength={5000} /></label>
            <button className="button secondary" type="submit">Simpan informasi</button>
            <MemuatForm />
          </form>
          <form action={aturAktifProduk} className="inline-actions">
            <input type="hidden" name="id_produk" value={item.id_produk} />
            <input type="hidden" name="aktif" value={item.aktif ? "false" : "true"} />
            <button className={item.aktif ? "button danger" : "button secondary"} type="submit" data-konfirmasi={item.aktif ? "Nonaktifkan produk ini dari katalog?" : undefined}>
              {item.aktif ? "Nonaktifkan produk" : "Aktifkan kembali"}
            </button>
            <MemuatForm />
          </form>

          <h3>Varian</h3>
          {item.varian_produk.length ? (
            <div className="table-region" tabIndex={0} role="region" aria-label={`Varian produk ${item.nama_produk}`}>
              <table className="data-table">
                <caption>Harga, pilihan ukuran/warna, dan peringatan stok minimum</caption>
                <thead><tr><th scope="col">Ukuran</th><th scope="col">Warna</th><th scope="col">Harga</th><th scope="col">Tersedia</th><th scope="col">Minimum</th><th scope="col">Simpan</th></tr></thead>
                <tbody>
                  {item.varian_produk.map((varian) => {
                    const tersedia = varian.stok_fisik - varian.stok_dipesan;
                    return (
                      <tr key={varian.id_varian}>
                        <td data-label="Ukuran" colSpan={6}>
                          <form action={ubahVarian} className="form-grid">
                            <input type="hidden" name="id_varian" value={varian.id_varian} />
                            <label className="field"><span>Ukuran</span><input name="ukuran" defaultValue={varian.ukuran} required maxLength={40} /></label>
                            <label className="field"><span>Warna</span><input name="warna" defaultValue={varian.warna} required maxLength={60} /></label>
                            <label className="field"><span>Harga</span><input name="harga" type="number" min="1" step="1" defaultValue={varian.harga.toNumber()} required /></label>
                            <label className="field"><span>Stok minimum</span><input name="stok_minimum" type="number" min="0" step="1" defaultValue={varian.stok_minimum} required /></label>
                            <span className={tersedia <= varian.stok_minimum ? "status warning" : "status success"}>
                              Fisik {varian.stok_fisik} · Dipesan {varian.stok_dipesan} · Tersedia {tersedia}
                            </span>
                            <button className="button secondary button-small" type="submit">Simpan varian</button>
                            <MemuatForm />
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">Belum ada varian.</p>}
          <h3>Tambah varian</h3>
          <form action={simpanProduk} className="form-grid">
            <input type="hidden" name="id_produk" value={item.id_produk} />
            <input type="hidden" name="nama_produk" value={item.nama_produk} />
            <input type="hidden" name="deskripsi" value={item.deskripsi} />
            <label className="field"><span>Ukuran</span><input name="ukuran" required maxLength={40} /></label>
            <label className="field"><span>Warna</span><input name="warna" required maxLength={60} /></label>
            <label className="field"><span>Harga (Rupiah)</span><input name="harga" type="number" min="1" step="1" required /></label>
            <button className="button primary" type="submit">Tambah varian</button>
            <MemuatForm />
          </form>
        </section>
      ))}
      {produk.length === 0 && <p className="empty-state card">Tidak ada produk yang sesuai dengan filter.</p>}
    </main>
  );
}
