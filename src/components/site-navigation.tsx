"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Peran } from "@prisma/client";
import { SignOutButton } from "@/components/sign-out-button";

const linkPeran: Record<Peran, { href: string; label: string }[]> = {
  pelanggan: [
    { href: "/keranjang", label: "Keranjang" },
    { href: "/pesanan", label: "Pesanan saya" },
  ],
  admin: [
    { href: "/admin", label: "Operasional" },
    { href: "/admin/produk", label: "Produk" },
    { href: "/admin/pelanggan", label: "Pelanggan" },
    { href: "/admin/pesanan", label: "Pesanan" },
    { href: "/admin/pembayaran", label: "Pembayaran" },
    { href: "/admin/mutasi", label: "Mutasi stok" },
    { href: "/admin/akun", label: "Akun staf" },
  ],
  petugas: [
    { href: "/petugas", label: "Gudang" },
    { href: "/petugas/pengiriman", label: "Pengiriman" },
  ],
  pemilik: [{ href: "/pemilik/laporan", label: "Laporan" }],
};

const berandaPeran: Record<Peran, string> = {
  pelanggan: "/",
  admin: "/admin",
  petugas: "/petugas",
  pemilik: "/pemilik/laporan",
};

export function SiteNavigation({
  peran,
  nama,
}: {
  peran: Peran | null;
  nama: string | null;
}) {
  const pathname = usePathname();
  const beranda = peran ? berandaPeran[peran] : "/";

  return (
    <>
      <Link className="brand" href={beranda} aria-label="Tumbler Gluglu, beranda">
        Gluglu<span>®</span>
      </Link>
      <nav className="site-nav" aria-label="Navigasi utama">
        {(!peran || peran === Peran.pelanggan) && (
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
            Katalog
          </Link>
        )}
        {peran ? (
          <>
            {linkPeran[peran].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/akun/kata-sandi"
              aria-current={pathname === "/akun/kata-sandi" ? "page" : undefined}
            >
              Kata sandi
            </Link>
            <span className="nav-user">{nama}</span>
            <SignOutButton />
          </>
        ) : (
          <>
            <Link href="/login" aria-current={pathname === "/login" ? "page" : undefined}>
              Masuk
            </Link>
            <Link
              className="button button-small primary"
              href="/daftar"
              aria-current={pathname === "/daftar" ? "page" : undefined}
            >
              Daftar
            </Link>
          </>
        )}
      </nav>
    </>
  );
}
