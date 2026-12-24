"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { LayarMemuat } from "@/components/loader";

// Portal ke <body>: kartu kaca memakai backdrop-filter yang "mengurung" elemen fixed.
export function LapisanMemuat({ teks }: { teks?: string }) {
  return createPortal(<LayarMemuat teks={teks} />, document.body);
}

// Taruh di dalam <form>. Muncul otomatis selama form sedang dikirim.
export function MemuatForm({ teks = "Memproses..." }: { teks?: string }) {
  const { pending } = useFormStatus(); // server action
  const [pindah, setPindah] = useState(false); // form GET (filter): halaman dimuat ulang
  const penanda = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = penanda.current?.closest("form");
    if (!form || form.method !== "get") return;
    const kirim = (e: SubmitEvent) => { if (!e.defaultPrevented) setPindah(true); };
    const kembali = () => setPindah(false); // tombol Back browser
    form.addEventListener("submit", kirim);
    addEventListener("pageshow", kembali);
    return () => {
      form.removeEventListener("submit", kirim);
      removeEventListener("pageshow", kembali);
    };
  }, []);

  return (
    <>
      <span ref={penanda} hidden />
      {(pending || pindah) && <LapisanMemuat teks={teks} />}
    </>
  );
}
