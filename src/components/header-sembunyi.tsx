"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Navbar bersembunyi saat digulir turun, muncul lagi saat digulir naik.
export function HeaderSembunyi() {
  const halaman = usePathname();

  useEffect(() => {
    let terakhir = scrollY;
    const atur = (sembunyi: boolean) => {
      const header = document.querySelector(".site-header");
      // Tetap tampil saat dinavigasi dengan keyboard atau menu sedang terbuka.
      const dipakai = header?.querySelector(":focus-visible, details[open], .menu-hp[data-buka]");
      header?.toggleAttribute("data-sembunyi", sembunyi && !dipakai);
    };
    const gulir = () => {
      if (Math.abs(scrollY - terakhir) <= 4) return;
      atur(scrollY > terakhir && scrollY > 80);
      terakhir = scrollY;
    };
    atur(false);
    addEventListener("scroll", gulir, { passive: true });
    return () => removeEventListener("scroll", gulir);
  }, [halaman]);

  return null;
}
