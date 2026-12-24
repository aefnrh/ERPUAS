import Link from "next/link";
import { Peran } from "@prisma/client";
import { currentUser } from "@/lib/permissions";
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

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href={pengguna && pengguna.peran !== "pelanggan" ? "/dashboard" : "/"} aria-label="Tumbler Gluglu, beranda">
          Gluglu<span>®</span>
        </Link>
        <MenuHp>
        <nav className="site-nav" aria-label="Navigasi utama">
          {(!pengguna || pengguna.peran === "pelanggan") && <NavLink href="/" label="Katalog" />}
          {pengguna ? (
            <>
              {linkPeran[pengguna.peran].map((link) => (
                <NavLink key={link.href} {...link} />
              ))}
              {pengguna.peran === "admin" && <MenuLainnya tautan={menuLainAdmin} />}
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
