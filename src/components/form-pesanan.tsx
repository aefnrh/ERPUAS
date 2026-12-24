"use client";

import { useState, useTransition } from "react";
import { buatPesanan } from "@/app/actions/erp";
import { cekOngkir } from "@/app/actions/ongkir";
import { MemuatForm } from "@/components/memuat-aksi";
import { rupiah } from "@/lib/format";
import type { Tarif } from "@/lib/ongkir";

export function FormPesanan({ alamat, subtotal }: { alamat: string; subtotal: number }) {
  const [kodePos, setKodePos] = useState(alamat.match(/\b\d{5}\b/)?.[0] ?? "");
  const [tarif, setTarif] = useState<Tarif[]>([]);
  const [kurir, setKurir] = useState("");
  const [pesan, setPesan] = useState("");
  const [memuat, mulai] = useTransition();
  const dipilih = tarif.find((t) => t.kode === kurir);

  function cek() {
    setPesan("");
    mulai(async () => {
      const hasil = await cekOngkir(kodePos);
      setTarif(hasil.tarif ?? []);
      setKurir("");
      setPesan(hasil.pesan ?? "");
    });
  }

  return (
    <form action={buatPesanan} className="form-stack">
      <label className="field"><span>Alamat pengiriman</span><textarea name="alamat_kirim" autoComplete="street-address" rows={4} minLength={8} maxLength={1900} defaultValue={alamat} required /></label>
      <label className="field"><span>Kode pos</span><input name="kode_pos" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}" maxLength={5} required value={kodePos} onChange={(e) => { setKodePos(e.target.value); setTarif([]); setKurir(""); }} /></label>
      <button className="button secondary" type="button" onClick={cek} disabled={memuat}>{memuat ? "Menghitung..." : "Cek ongkir"}</button>
      {pesan && <p className="notice error" role="alert">{pesan}</p>}
      {tarif.length > 0 && (
        <label className="field">
          <span>Kurir</span>
          <select name="kurir" value={kurir} onChange={(e) => setKurir(e.target.value)} required>
            <option value="">Pilih kurir</option>
            {tarif.map((t) => <option key={t.kode} value={t.kode}>{t.nama} · {rupiah(t.harga)} · {t.estimasi}</option>)}
          </select>
        </label>
      )}
      <div className="total-line"><span>Subtotal</span><span>{rupiah(subtotal)}</span></div>
      <div className="total-line"><span>Ongkos kirim</span><span>{dipilih ? rupiah(dipilih.harga) : "Pilih kurir"}</span></div>
      <div className="total-line"><span>Total bayar</span><strong>{rupiah(subtotal + (dipilih?.harga ?? 0))}</strong></div>
      <button className="button primary wide" type="submit" disabled={!dipilih}>Buat pesanan</button>
      <MemuatForm />
    </form>
  );
}
