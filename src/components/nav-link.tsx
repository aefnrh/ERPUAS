"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Tautan = { href: string; label: string };

// "/" dan "/admin" harus sama persis; lainnya ikut aktif di halaman turunannya.
function aktif(halaman: string, href: string) {
  if (href === "/" || href === "/admin") return halaman === href;
  return halaman === href || halaman.startsWith(`${href}/`);
}

export function NavLink({ href, label, jumlah = 0 }: Tautan & { jumlah?: number }) {
  const halaman = usePathname();
  return (
    <Link href={href} aria-current={aktif(halaman, href) ? "page" : undefined}>
      {label}
      {jumlah > 0 && <span className="badge-jumlah" aria-label={`${jumlah} barang`}>{jumlah}</span>}
    </Link>
  );
}

export function MenuLainnya({ tautan }: { tautan: Tautan[] }) {
  const halaman = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const terpilih = tautan.find((t) => aktif(halaman, t.href));

  // Tutup menu saat pindah halaman, klik di luar, atau tekan Escape.
  useEffect(() => {
    const tutup = () => menu.current?.removeAttribute("open");
    const klik = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) tutup();
    };
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
    };
    tutup();
    document.addEventListener("pointerdown", klik);
    document.addEventListener("keydown", tombol);
    return () => {
      document.removeEventListener("pointerdown", klik);
      document.removeEventListener("keydown", tombol);
    };
  }, [halaman]);

  return (
    <details className="menu-lain" ref={menu}>
      <summary data-aktif={terpilih ? "" : undefined}>
        {terpilih?.label ?? "Lainnya"} <span aria-hidden="true">▾</span>
      </summary>
      <div className="menu-isi">
        {tautan.map((t) => (
          <NavLink key={t.href} {...t} />
        ))}
      </div>
    </details>
  );
}
