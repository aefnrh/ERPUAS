import Link from "next/link";
import { Peran } from "@prisma/client";
import { currentUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { LiquidTabs } from "@/components/liquid-tabs";
import { MenuHp } from "@/components/menu-hp";
import { MenuLainnya, NavLink } from "@/components/nav-link";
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
  ],
  petugas: [
    { href: "/petugas", label: "Gudang" },
    { href: "/petugas/pengiriman", label: "Pengiriman" },
  ],
  pemilik: [
    { href: "/pemilik/laporan", label: "Laporan" },
  ],
};

const menuLainAdmin = [
  { href: "/admin/pembayaran", label: "Pembayaran" },
  { href: "/admin/akun", label: "Akun staf" },
  { href: "/admin/mutasi", label: "Mutasi stok" },
];

export async function SiteHeader() {
  const pengguna = await currentUser();

  let jumlah = 0;
  if (pengguna?.peran === "pelanggan") {
    const p = await prisma.pelanggan.findUnique({ where: { id_pengguna: pengguna.id_pengguna }, select: { id_pelanggan: true } });
    if (p) {
      const total = await prisma.item_keranjang.aggregate({ where: { id_pelanggan: p.id_pelanggan }, _sum: { jumlah: true } });
      jumlah = total._sum.jumlah ?? 0;
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href={pengguna && pengguna.peran !== "pelanggan" ? "/dashboard" : "/"} aria-label="Tumbler Gluglu, beranda">
          Gluglu<span>®</span>
        </Link>
        <MenuHp>
        <nav className="site-nav" aria-label="Navigasi utama">
          <LiquidTabs />
          {(!pengguna || pengguna.peran === "pelanggan") && <NavLink href="/" label="Katalog" />}
          {pengguna ? (
            <>
              {linkPeran[pengguna.peran].map((link) => (
                <NavLink key={link.href} {...link} jumlah={link.href === "/keranjang" ? jumlah : 0} />
              ))}
              {pengguna.peran === "admin" && <MenuLainnya tautan={menuLainAdmin} />}
              {pengguna.peran === "pelanggan" && <NavLink href="/akun/profil" label="Profil" />}
              <NavLink href="/akun/kata-sandi" label="Kata sandi" />
              <span className="nav-user">{pengguna.nama}</span>
              <SignOutButton />
            </>
          ) : (
            <>
              <NavLink href="/login" label="Masuk" />
              <Link className="button button-small primary" href="/daftar">Daftar</Link>
            </>
          )}
        </nav>
        </MenuHp>
      </div>
    </header>
  );
}
