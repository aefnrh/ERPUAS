const labelStatus: Record<string, string> = {
  menunggu_pembayaran: "Menunggu pembayaran",
  menunggu_verifikasi: "Menunggu verifikasi",
  diproses: "Diproses",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  menunggu: "Menunggu",
  sah: "Sah",
  ditolak: "Ditolak",
  dikirim: "Dikirim",
  dalam_perjalanan: "Dalam perjalanan",
  diterima: "Diterima",
};

const kelasStatus: Record<string, string> = {
  sah: "success",
  selesai: "success",
  diterima: "success",
  ditolak: "error",
  dibatalkan: "error",
  menunggu: "warning",
  menunggu_pembayaran: "warning",
  menunggu_verifikasi: "warning",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`status ${kelasStatus[value] ?? ""}`}>
      {labelStatus[value] ?? value.replaceAll("_", " ")}
    </span>
  );
}
