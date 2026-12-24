"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

// Di HP navigasi dilipat ke dalam tombol menu; di layar lebar tampil biasa.
export function MenuHp({ children }: { children: ReactNode }) {
  const halaman = usePathname();
  const [terbukaDi, setTerbukaDi] = useState<string | null>(null);
  const buka = terbukaDi === halaman; // otomatis tertutup saat pindah halaman

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest(".site-header")) {
        setTerbukaDi(null);
      }
    };
    document.addEventListener("pointerdown", tutup);
    document.addEventListener("keydown", tutup);
    return () => {
      document.removeEventListener("pointerdown", tutup);
      document.removeEventListener("keydown", tutup);
    };
  }, [buka]);

  return (
    <>
      <button type="button" className="tombol-menu" aria-expanded={buka} aria-controls="menu-utama"
        aria-label={buka ? "Tutup menu" : "Buka menu"} onClick={() => setTerbukaDi(buka ? null : halaman)}>
        <span /><span /><span />
      </button>
      <div id="menu-utama" className="menu-hp" data-buka={buka ? "" : undefined}>{children}</div>
    </>
  );
}
