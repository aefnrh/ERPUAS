"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { LapisanMemuat } from "@/components/memuat-aksi";

export function TombolGoogle({ label }: { label: string }) {
  const [memuat, setMemuat] = useState(false);

  // Bila pengguna menekan tombol Back dari halaman Google, matikan animasi.
  useEffect(() => {
    const kembali = () => setMemuat(false);
    addEventListener("pageshow", kembali);
    return () => removeEventListener("pageshow", kembali);
  }, []);

  return (
    <>
      <button
        className="button wide tombol-google"
        type="button"
        disabled={memuat}
        onClick={() => {
          setMemuat(true);
          // Halaman ini meneruskan ke katalog bila profil sudah lengkap.
          signIn("google", { callbackUrl: "/lengkapi-profil" }).catch(() => setMemuat(false));
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.6z" />
          <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-10l-8 6.2C6.5 42.6 14.6 48 24 48z" />
        </svg>
        {label}
      </button>
      {memuat && <LapisanMemuat teks="Menghubungkan ke Google..." />}
    </>
  );
}
