import { timingSafeEqual } from "node:crypto";
import { batalkanPesananKedaluwarsa } from "@/lib/orders";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("CRON_SECRET wajib diatur.");

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const sah =
    expected.length === received.length &&
    timingSafeEqual(expected, received);
  if (!sah) return Response.json({ error: "Tidak terotorisasi." }, { status: 401 });

  const jumlahDibatalkan = await batalkanPesananKedaluwarsa();
  return Response.json(
    { pesananDibatalkan: jumlahDibatalkan },
    { headers: { "Cache-Control": "no-store" } },
  );
}
