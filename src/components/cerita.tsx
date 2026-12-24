"use client";

// Text reveal, slider horizontal, parallax, scale in, fade up, stagger, progress bar.
import { useEffect, useRef } from "react";
import { Tumbler, temaWarna } from "@/components/tumbler";
import type { Slide } from "@/components/hero-slider";

const kalimat = "Satu tumbler menemani harimu, dari pagi yang sibuk sampai malam yang tenang.";
const batas = (v: number) => Math.min(1, Math.max(0, v));

export function Cerita({ items }: { items: Slide[] }) {
  const akar = useRef<HTMLDivElement>(null);
  const relRef = useRef<HTMLDivElement>(null);
  const seret = useRef<{ x: number; kiri: number } | null>(null);
  const geser = (arah: number) => {
    const rel = relRef.current;
    const lebar = rel?.querySelector<HTMLElement>(".c-panel")?.offsetWidth ?? 0;
    rel?.scrollBy({ left: arah * (lebar + 40), behavior: "smooth" });
  };
  const lepas = () => {
    seret.current = null;
    relRef.current?.classList.remove("diseret");
  };

  useEffect(() => {
    const el = akar.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("gerak");
    const teks = el.querySelector<HTMLElement>(".c-teks")!;
    const rel = el.querySelector<HTMLElement>(".c-rel")!;
    const kata = el.querySelectorAll<HTMLElement>(".c-kata");
    const panel = el.querySelectorAll<HTMLElement>(".c-panel");

    const gulir = () => {
      const t = teks.getBoundingClientRect();
      const pt = batas((innerHeight * 0.85 - t.top) / (innerHeight * 0.6));
      kata.forEach((k, i) => k.classList.toggle("tampil", i < pt * kata.length));
    };
    const geserRel = () => {
      const maks = rel.scrollWidth - rel.clientWidth;
      el.style.setProperty("--p", String(maks > 0 ? rel.scrollLeft / maks : 1));
      panel.forEach((x) => {
        const b = x.getBoundingClientRect();
        const jarak = (b.left + b.width / 2 - innerWidth / 2) / innerWidth;
        x.style.setProperty("--jarak", String(jarak));
        x.style.setProperty("--skala", String(1 - Math.min(Math.abs(jarak), 1) * 0.2));
        x.classList.toggle("tampil", b.left < innerWidth * 0.9 && b.right > innerWidth * 0.1);
      });
    };
    const ubahUkuran = () => { gulir(); geserRel(); };
    ubahUkuran();
    addEventListener("scroll", gulir, { passive: true });
    addEventListener("resize", ubahUkuran);
    rel.addEventListener("scroll", geserRel, { passive: true });
    return () => {
      removeEventListener("scroll", gulir);
      removeEventListener("resize", ubahUkuran);
      rel.removeEventListener("scroll", geserRel);
      el.classList.remove("gerak");
    };
  }, [items]);

  return (
    <div ref={akar} className="c-akar">
      <p className="c-teks">
        {kalimat.split(" ").map((k, i) => <span key={i} className="c-kata">{k} </span>)}
      </p>
      <section className="c-lintasan" aria-label="Pilihan warna">
        <div className="c-tempel">
          <span className="c-latar" aria-hidden="true">GLUGLU GLUGLU</span>
          <div
            className="c-rel"
            ref={relRef}
            tabIndex={0}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") seret.current = { x: e.clientX, kiri: e.currentTarget.scrollLeft };
            }}
            onPointerMove={(e) => {
              if (!seret.current) return;
              e.currentTarget.classList.add("diseret");
              e.currentTarget.scrollLeft = seret.current.kiri - (e.clientX - seret.current.x);
            }}
            onPointerUp={lepas}
            onPointerLeave={lepas}
          >
            {items.map((s) => (
              <article className="c-panel" key={s.id} style={{ background: temaWarna(s.warna).bg }}>
                <div className="c-gambar"><Tumbler warna={s.warna} /></div>
                <div className="c-isi">
                  <h3>{s.warna}</h3>
                  <p>{s.nama}</p>
                  <strong>{s.harga}</strong>
                  <a href="#produk">Lihat di katalog</a>
                </div>
              </article>
            ))}
          </div>
          <div className="c-bilah" aria-hidden="true"><i /></div>
          <div className="c-nav">
            <button type="button" onClick={() => geser(-1)} aria-label="Sebelumnya">←</button>
            <button type="button" onClick={() => geser(1)} aria-label="Berikutnya">→</button>
          </div>
        </div>
      </section>
    </div>
  );
}
