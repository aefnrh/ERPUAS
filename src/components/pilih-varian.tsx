"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { tambahKeranjang } from "@/app/actions/erp";
import { Tumbler, temaWarna } from "@/components/tumbler";

export type Varian = { id: string; nama: string; warna: string; ukuran: string; harga: string; tersedia: number; diKeranjang: number };

export function PilihVarian({ varian, pelanggan }: { varian: Varian[]; pelanggan: boolean }) {
  const [id, setId] = useState((varian.find((v) => v.tersedia > 0) ?? varian[0]).id);
  const [hasil, setHasil] = useState<{ ok: boolean; pesan: string } | null>(null);
  const [memuat, mulai] = useTransition();
  const v = varian.find((x) => x.id === id) ?? varian[0];
  const sisa = Math.max(0, Math.min(v.tersedia, 100) - v.diKeranjang);
  const unik = (k: "warna" | "ukuran") => [...new Set(varian.map((x) => x[k]))];

  function pilih(k: "warna" | "ukuran", nilai: string) {
    const lain = k === "warna" ? "ukuran" : "warna";
    const cocok = varian.find((x) => x[k] === nilai && x[lain] === v[lain]) ?? varian.find((x) => x[k] === nilai);
    if (cocok) setId(cocok.id);
    setHasil(null);
  }

  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    mulai(async () => {
      try {
        setHasil(await tambahKeranjang(data));
      } catch {
        setHasil({ ok: false, pesan: "Gagal menambahkan. Coba lagi." });
      }
      setTimeout(() => setHasil(null), 4000);
    });
  }

  return (
    <div className="detail-produk">
      <div className="detail-foto" style={{ background: temaWarna(v.warna).bg }}><Tumbler warna={v.warna} nama={v.nama} /></div>
      <div className="card panel form-stack">
        {(["warna", "ukuran"] as const).map((k) => (
          <fieldset key={k} className="pilihan">
            <legend>{k === "warna" ? "Warna" : "Ukuran"}</legend>
            {unik(k).map((nilai) => (
              <button type="button" key={nilai} className="button secondary button-small" aria-pressed={v[k] === nilai} onClick={() => pilih(k, nilai)}>{nilai}</button>
            ))}
          </fieldset>
        ))}
        <p className="product-price">{v.harga}</p>
        <p className="muted">
          {v.nama} · {v.warna} · {v.ukuran} · {v.tersedia > 0 ? `stok ${v.tersedia}` : "stok habis"}
          {v.diKeranjang > 0 && ` · ${v.diKeranjang} di keranjang`}
        </p>
        {!pelanggan ? (
          <Link className="button primary wide" href="/daftar">Daftar untuk membeli</Link>
        ) : sisa > 0 ? (
          <form onSubmit={kirim} className="form-stack" key={v.id}>
            <input type="hidden" name="id_varian" value={v.id} />
            <label className="field"><span>Jumlah</span><input type="number" name="jumlah" min={1} max={sisa} defaultValue={1} required /></label>
            <button className="button primary wide" type="submit" disabled={memuat}>{memuat ? "Menambahkan..." : "Tambah ke keranjang"}</button>
          </form>
        ) : (
          <p className="status warning">Tidak bisa ditambah lagi.</p>
        )}
      </div>
      <div role="status">
        {hasil && (
          <p className={`toast ${hasil.ok ? "" : "gagal"}`}>{hasil.pesan} {hasil.ok && <Link href="/keranjang">Lihat keranjang</Link>}</p>
        )}
      </div>
    </div>
  );
}
