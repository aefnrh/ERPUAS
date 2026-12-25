"use client";

import { useEffect } from "react";

export function Efek() {
  useEffect(() => {
    const toko = document.querySelector<HTMLElement>(".toko");
    if (!toko || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Muncul satu per satu saat digulir ke bawah, terulang jika digulir naik lalu turun lagi
    const sasaran = ".page-heading > div > *, .page-heading > p, .filter-form > *, .product-card, .m-kartu, .page-footer strong";
    const pengamat = new IntersectionObserver((daftar) => {
      let urutan = 0;
      for (const d of daftar) {
        const el = d.target as HTMLElement;
        if (d.isIntersecting && el.style.opacity === "0") {
          el.style.opacity = "";
          el.animate(
            [{ opacity: 0, translate: "0 110px", scale: "0.8" }, { opacity: 1, translate: "0 0", scale: "1" }],
            { duration: 800, delay: urutan++ * 220, easing: "cubic-bezier(.2,.9,.3,1.2)", fill: "backwards" },
          );
        } else if (!d.isIntersecting && d.boundingClientRect.top > 0) {
          el.style.opacity = "0";
        }
      }
    }, { threshold: 0.12 });
    const terdaftar = new WeakSet<Element>();
    const daftarkan = () => toko.querySelectorAll<HTMLElement>(sasaran).forEach((el) => {
      if (terdaftar.has(el)) return;
      terdaftar.add(el);
      el.style.opacity = "0";
      pengamat.observe(el);
    });
    daftarkan();
    // Kartu baru setelah filter diterapkan ikut dianimasikan
    const perubahan = new MutationObserver(daftarkan);
    perubahan.observe(toko, { childList: true, subtree: true });

    // Parallax dan bilah kemajuan gulir
    const gulir = () => {
      const maks = document.documentElement.scrollHeight - innerHeight;
      toko.style.setProperty("--sc", String(Math.min(scrollY, 900)));
      toko.style.setProperty("--maju", String(maks > 0 ? scrollY / maks : 0));
    };
    // Tumbler mengikuti kursor
    const arah = (e: PointerEvent) => {
      toko.style.setProperty("--mx", String(e.clientX / innerWidth - 0.5));
      toko.style.setProperty("--my", String(e.clientY / innerHeight - 0.5));
    };
    // Percikan saat diklik, tumbler berputar
    const klik = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.matches("img.tumbler")) {
        t.animate([{ rotate: "0deg", scale: "1" }, { rotate: "180deg", scale: "1.15" }, { rotate: "360deg", scale: "1" }], 700);
      }
      if (!t.closest("img.tumbler, button, .tombol") || !e.clientX) return;
      for (let i = 0; i < 14; i++) {
        const p = document.createElement("i");
        p.className = "percik";
        p.style.left = `${e.clientX}px`;
        p.style.top = `${e.clientY}px`;
        document.body.appendChild(p);
        const sudut = (i / 14) * Math.PI * 2;
        const jarak = 50 + Math.random() * 70;
        p.animate(
          [{ transform: "scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(sudut) * jarak}px, ${Math.sin(sudut) * jarak}px) scale(0)`, opacity: 0 }],
          { duration: 700, easing: "ease-out" },
        ).onfinish = () => p.remove();
      }
    };

    gulir();
    addEventListener("scroll", gulir, { passive: true });
    toko.addEventListener("pointermove", arah);
    toko.addEventListener("click", klik);
    return () => {
      pengamat.disconnect();
      perubahan.disconnect();
      toko.querySelectorAll<HTMLElement>(sasaran).forEach((el) => { el.style.opacity = ""; });
      removeEventListener("scroll", gulir);
      toko.removeEventListener("pointermove", arah);
      toko.removeEventListener("click", klik);
    };
  }, []);

  return <div className="maju" aria-hidden="true" />;
}
