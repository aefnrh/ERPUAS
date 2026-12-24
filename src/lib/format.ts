export function rupiah(nilai: number | string | { toNumber(): number }) {
  const angka = typeof nilai === "object" ? nilai.toNumber() : Number(nilai);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);
}

export function tanggal(nilai: Date | string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(nilai));
}

export function tanggalLokalAwal(input: string) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (!cocok) return undefined;
  const [, tahun, bulan, hari] = cocok;
  const hasil = new Date(`${tahun}-${bulan}-${hari}T00:00:00+07:00`);
  if (Number.isNaN(hasil.getTime())) return undefined;
  const normal = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(hasil);
  return normal === input ? hasil : undefined;
}

export function tanggalLokalAkhir(input: string) {
  const awal = tanggalLokalAwal(input);
  return awal ? new Date(awal.getTime() + 24 * 60 * 60 * 1000) : undefined;
}

export function tanggalInput(nilai: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(nilai);
}
