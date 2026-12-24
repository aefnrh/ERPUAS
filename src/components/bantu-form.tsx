"use client";

import { useEffect } from "react";

type Kolom = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function pesan(k: Kolom) {
  const v = k.validity;
  if (v.valueMissing) return k.type === "file" ? "Pilih file terlebih dahulu." : "Kolom ini wajib diisi.";
  if (v.typeMismatch) return k.type === "email" ? "Format email belum benar, contoh: nama@email.com." : "Format isian belum benar.";
  if (v.tooShort) return `Minimal ${(k as HTMLInputElement).minLength} karakter.`;
  if (v.rangeUnderflow) return `Nilai minimal ${(k as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `Nilai maksimal ${(k as HTMLInputElement).max}.`;
  return k.validationMessage;
}

// Satu pendengar untuk semua form: pesan di bawah kolom dan konfirmasi aksi berisiko.
export function BantuForm() {
  useEffect(() => {
    const wadah = (k: Kolom) => k.closest(".field") ?? k.parentElement!;
    const hapus = (k: Kolom) => {
      wadah(k).querySelector(".pesan-kolom")?.remove();
      k.removeAttribute("aria-invalid");
    };
    const tampil = (k: Kolom) => {
      hapus(k);
      const el = document.createElement("small");
      el.className = "pesan-kolom";
      el.setAttribute("role", "alert");
      el.textContent = pesan(k);
      k.setAttribute("aria-invalid", "true");
      wadah(k).appendChild(el);
    };
    const tidakValid = (e: Event) => {
      e.preventDefault();
      const k = e.target as Kolom;
      tampil(k);
      if (k.form?.querySelector(":invalid") === k) k.focus();
    };
    const periksa = (e: Event) => {
      const k = e.target as Kolom;
      if (!k.validity) return;
      if (k.validity.valid) hapus(k);
      else if (k.getAttribute("aria-invalid") || (e.type === "focusout" && k.value)) tampil(k);
    };
    const klik = (e: MouseEvent) => {
      const tombol = (e.target as Element).closest("button");
      if (!tombol) return;
      let tanya = tombol.dataset.konfirmasi;
      const status = tombol.form?.querySelector<HTMLSelectElement>('select[name="aktif"]');
      if (!tanya && tombol.type === "submit" && tombol.form?.method !== "get" && status?.value === "false") {
        tanya = "Simpan dengan status Nonaktif? Akun ini tidak akan bisa masuk.";
      }
      if (tanya && !window.confirm(tanya)) e.preventDefault();
    };
    const peta = [["invalid", tidakValid], ["input", periksa], ["focusout", periksa], ["click", klik]] as [string, EventListener][];
    peta.forEach(([n, f]) => document.addEventListener(n, f, true));
    return () => peta.forEach(([n, f]) => document.removeEventListener(n, f, true));
  }, []);
  return null;
}
