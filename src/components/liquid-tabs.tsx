"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import "./liquid.css";

// Gelembung yang mengalir ke menu aktif atau yang sedang disorot.
export function LiquidTabs() {
  const ref = useRef<HTMLSpanElement>(null);
  const halaman = usePathname();

  useEffect(() => {
    const gelembung = ref.current;
    const nav = gelembung?.parentElement;
    if (!gelembung || !nav) return;
    const ke = (el: HTMLElement | null) => {
      gelembung.style.opacity = el && el.offsetWidth ? "1" : "0";
      if (!el) return;
      const a = el.getBoundingClientRect();
      const b = nav.getBoundingClientRect();
      gelembung.style.width = `${a.width}px`;
      gelembung.style.height = `${a.height}px`;
      gelembung.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top + nav.scrollTop}px)`;
    };
    const aktif = () => ke(nav.querySelector<HTMLElement>('[aria-current="page"], summary[data-aktif]'));
    const sorot = (e: Event) => {
      const el = (e.target as Element).closest<HTMLElement>(":scope a, :scope summary, :scope button");
      if (el && !el.closest(".menu-isi")) ke(el);
    };
    const ukur = new ResizeObserver(aktif); // juga saat menu HP dibuka
    ukur.observe(nav);
    nav.addEventListener("pointerover", sorot);
    nav.addEventListener("pointerleave", aktif);
    aktif();
    return () => {
      ukur.disconnect();
      nav.removeEventListener("pointerover", sorot);
      nav.removeEventListener("pointerleave", aktif);
    };
  }, [halaman]);

  return <span ref={ref} className="gelembung" aria-hidden="true" />;
}
