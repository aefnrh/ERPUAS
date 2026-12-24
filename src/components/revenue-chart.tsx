"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rupiah } from "@/lib/format";

export type RevenuePoint = {
  tanggal: string;
  pendapatan: number;
};

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  return (
    <figure className="card panel">
      <figcaption className="eyebrow">Pendapatan terverifikasi per hari</figcaption>
      <div className="chart-wrap" role="img" aria-label="Grafik batang pendapatan pembayaran sah, dirinci per tanggal">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 16, right: 12, left: 8, bottom: 4 }}>
            <CartesianGrid stroke="#dce5df" strokeDasharray="3 3" />
            <XAxis dataKey="tanggal" tick={{ fill: "#48635e", fontSize: 12 }} minTickGap={18} />
            <YAxis tick={{ fill: "#48635e", fontSize: 12 }} tickFormatter={(nilai: number) => new Intl.NumberFormat("id-ID", { notation: "compact" }).format(nilai)} width={68} />
            <Tooltip formatter={(nilai) => rupiah(Number(nilai))} labelFormatter={(label) => `Tanggal ${label}`} />
            <Bar dataKey="pendapatan" name="Pendapatan" fill="#167668" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="muted">Tabel di bawah grafik memuat nilai harian yang sama.</p>
    </figure>
  );
}
