"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { LapisanMemuat } from "@/components/memuat-aksi";

export function SignOutButton() {
  const [keluar, setKeluar] = useState(false);
  return (
    <>
      <button
        className="button button-quiet"
        type="button"
        disabled={keluar}
        onClick={() => {
          setKeluar(true);
          signOut({ callbackUrl: "/" }).catch(() => setKeluar(false));
        }}
      >
        Keluar
      </button>
      {keluar && <LapisanMemuat teks="Keluar..." />}
    </>
  );
}
