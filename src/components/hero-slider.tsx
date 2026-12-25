"use client";

// Satu etalase gabungan: kata raksasa (smoothie), lantai dan pantulan (runway), bingkai perbesar (galeri).
import { useEffect, useRef, useState } from "react";
import { Tumbler, temaWarna } from "@/components/tumbler";

export type Slide = { id: string; label?: string; unggulan?: boolean; nama: string; warna: string; deskripsi: string; harga: string };

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [jeda, setJeda] = useState(false);
  const [diarahkan, setDiarahkan] = useState(false);
  const [fokusDalam, setFokusDalam] = useState(false);
  const [besar, setBesar] = useState(false);
  const awalX = useRef<number | null>(null);
  const geserX = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const n = slides.length;
  const aktif = i % n;
  const s = slides[aktif];
  const berhenti = jeda || diarahkan || fokusDalam || besar;
  const geser = (d: number) => setI((aktif + d + n) % n);

  useEffect(() => {
    if (berhenti || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((aktif + 1) % n), 4000);
    return () => clearTimeout(t);
  }, [aktif, berhenti, n]);

  useEffect(() => {
    const elemen = dialog.current;
    if (besar && elemen && !elemen.open) elemen.showModal();
    if (!besar && elemen?.open) elemen.close();
  }, [besar]);

  return (
    <section
      className="lg-hero"
      style={{ backgroundColor: temaWarna(s.warna).bg }}
      aria-roledescription="carousel"
      aria-label="Etalase produk"
      onPointerEnter={() => setDiarahkan(true)}
      onPointerLeave={(e) => { setDiarahkan(false); awalX.current = null; e.currentTarget.style.setProperty("--tarik", "0px"); delete e.currentTarget.dataset.seret; }}
      onFocusCapture={() => setFokusDalam(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFokusDalam(false);
        }
      }}
      onPointerMove={(e) => {
        if (awalX.current === null) return;
        const d = e.clientX - awalX.current;
        e.currentTarget.style.setProperty("--tarik", `${d}px`);
        e.currentTarget.style.setProperty("--miring", `${d / 25}deg`);
        if (Math.abs(d) > 8) e.currentTarget.dataset.seret = "ya";
      }}
      onPointerCancel={(e) => { awalX.current = null; e.currentTarget.style.setProperty("--tarik", "0px"); delete e.currentTarget.dataset.seret; }}
      onPointerDown={(e) => { awalX.current = e.clientX; geserX.current = false; }}
      onPointerUp={(e) => {
        e.currentTarget.style.setProperty("--tarik", "0px");
        delete e.currentTarget.dataset.seret;
        const d = awalX.current === null ? 0 : e.clientX - awalX.current;
        awalX.current = null;
        if (Math.abs(d) > 50) { geserX.current = true; geser(d < 0 ? 1 : -1); }
      }}
    >
      {[1, 2, 3].map((k) => <i key={k} className={`lg-cair lg-cair${k}`} style={{ background: temaWarna(s.warna).isi }} aria-hidden="true" />)}
      <span className="lg-kata" key={`kata-${s.id}`} style={{ fontSize: `min(23rem, ${170 / Math.max((s.label ?? s.warna).length, 7)}vw)` }} aria-hidden="true">{s.label ?? s.warna}</span>

      <nav className="kaca lg-tab" aria-label="Pilih warna">
        {slides.map((x, k) => (
          <button type="button" key={x.id} aria-current={k === aktif} onClick={() => setI(k)}>{x.label ?? x.warna}</button>
        ))}
      </nav>
      {n > 1 && (
        <button
          type="button"
          className="kaca lg-jeda"
          aria-pressed={jeda}
          onClick={() => setJeda(!jeda)}
        >
          {jeda ? "Lanjutkan otomatis" : "Jeda otomatis"}
        </button>
      )}
      <p className="sr-only" role="status" aria-live={berhenti ? "polite" : "off"}>
        Slide {aktif + 1} dari {n}: {s.nama}, warna {s.warna}
      </p>

      {slides.map((p, k) => {
        // Jarak melingkar dari produk aktif, agar selalu ada tetangga kiri dan kanan.
        let j = (k - aktif + n) % n;
        if (j > n / 2) j -= n;
        const jauh = Math.abs(j);
        return (
          <button
            type="button"
            key={p.id}
            className={j ? "lg-model" : "lg-model depan"}
            aria-label={j ? `Pilih ${p.warna}` : `Perbesar ${p.warna}`}
            onClick={() => { if (geserX.current) return; if (j) setI(k); else setBesar(true); }}
            style={{ transform: `translateX(calc(-50% + ${j} * min(22vw, 290px) + var(--tarik, 0px) * ${j ? 0.35 : 0.7})) scale(${j ? 0.5 : 1})`, opacity: jauh > 1 ? 0 : j ? 0.55 : 1, pointerEvents: jauh > 1 ? "none" : "auto", zIndex: 4 - jauh }}
          >
            <Tumbler warna={p.warna} nama={p.nama} />
            <span className="lg-pantul" aria-hidden="true"><Tumbler warna={p.warna} nama={p.nama} /></span>
          </button>
        );
      })}

      <div className="kaca lg-info" key={`info-${s.id}`}>
        {s.unggulan && <span className="best">★ Best Seller</span>}
        <h1>{s.nama}</h1>
        <p>{s.deskripsi}</p>
        <strong>{s.harga}</strong>
        <a className="kaca lg-tombol" href="#produk">{s.harga === "Segera hadir" ? "Lihat katalog" : "Beli sekarang"}</a>
      </div>

      <button type="button" className="kaca lg-panah kiri" onClick={() => geser(-1)} aria-label="Sebelumnya">←</button>
      <button type="button" className="kaca lg-panah kanan" onClick={() => geser(1)} aria-label="Berikutnya">→</button>

      <dialog
        className="lg-detail"
        ref={dialog}
        aria-labelledby="judul-detail-tumbler"
        onClose={() => setBesar(false)}
      >
          <div className="kaca lg-kartu">
            <Tumbler warna={s.warna} nama={s.nama} />
            <h2 id="judul-detail-tumbler">{s.nama} · {s.warna}</h2>
            <strong>{s.harga}</strong>
            <a className="kaca lg-tombol" href="#produk" onClick={() => setBesar(false)}>{s.harga === "Segera hadir" ? "Lihat katalog" : "Beli di katalog"}</a>
            <form method="dialog">
              <button type="submit" className="kaca lg-tombol" autoFocus>Tutup</button>
            </form>
          </div>
      </dialog>
    </section>
  );
}
