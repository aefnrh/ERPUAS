"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { LapisanMemuat } from "@/components/memuat-aksi";
import { PasswordInput } from "@/components/password-input";

export function LoginForm({ pesan }: { pesan?: string }) {
  const [error, setError] = useState("");
  const [pindah, mulaiPindah] = useTransition();
  const router = useRouter();

  async function masuk(formData: FormData) {
    setError("");
    const hasil = await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    }).catch(() => null);

    if (!hasil) {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
      return;
    }
    if (hasil.error) {
      setError("Email atau kata sandi tidak cocok, atau akun sedang nonaktif.");
      return;
    }
    // Animasi tetap tampil sampai halaman tujuan benar-benar siap.
    mulaiPindah(() => {
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <form action={masuk} className="form-stack">
      {pesan && <p className="notice success" role="status">{pesan}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="username" required maxLength={255} />
      </label>
      <div className="field">
        <label htmlFor="login-password">Kata sandi</label>
        <PasswordInput id="login-password" name="password" autoComplete="current-password" required maxLength={128} />
      </div>
      <p><a href="/lupa-sandi">Lupa kata sandi?</a></p>
      <TombolMasuk pindah={pindah} />
    </form>
  );
}

// useFormStatus harus dipanggil dari komponen di dalam <form>.
function TombolMasuk({ pindah }: { pindah: boolean }) {
  const { pending } = useFormStatus();
  const memuat = pending || pindah;
  return (
    <>
      <button className="button primary wide" type="submit" disabled={memuat}>
        {memuat ? "Memeriksa..." : "Masuk"}
      </button>
      {memuat && <LapisanMemuat teks={pindah ? "Menyiapkan akun..." : "Memeriksa akun..."} />}
    </>
  );
}
