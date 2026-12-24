import { tanggalInput, tanggalLokalAkhir, tanggalLokalAwal } from "@/lib/format";

export type QueryPeriode = { mulai?: string; sampai?: string };

const HARI = 86_400_000;

// Rentang laporan dalam WIB. Bawaan 30 hari terakhir, maksimal 366 hari.
export function bacaPeriode(query: QueryPeriode) {
  const sekarang = new Date();
  const mulaiBawaan = tanggalLokalAwal(tanggalInput(new Date(sekarang.getTime() - 29 * HARI)))!;
  const sampaiBawaan = tanggalLokalAwal(tanggalInput(sekarang))!;
  let mulai = tanggalLokalAwal(query.mulai ?? "") ?? mulaiBawaan;
  let sampai = tanggalLokalAwal(query.sampai ?? "") ?? sampaiBawaan;
  let dibatasi = false;
  if (sampai < mulai) {
    dibatasi = true;
    mulai = mulaiBawaan;
    sampai = sampaiBawaan;
  }
  const akhir = tanggalLokalAkhir(tanggalInput(sampai))!;
  if (Math.ceil((akhir.getTime() - mulai.getTime()) / HARI) > 366) {
    dibatasi = true;
    mulai = new Date(akhir.getTime() - 366 * HARI);
  }
  return { mulai, akhir, dariTeks: tanggalInput(mulai), sampaiTeks: tanggalInput(sampai), dibatasi };
}
