"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { daftarPelanggan } from "@/app/actions/auth";
import { LapisanMemuat } from "@/components/memuat-aksi";
import { PasswordInput } from "@/components/password-input";

const pesanError: Record<string, string> = {
  data: "Periksa kembali data yang dimasukkan.",
  "email-terdaftar": "Email sudah terdaftar. Silakan masuk, atau pakai tombol Google bila dulu mendaftar dengan Google.",
  jaringan: "Pendaftaran belum berhasil. Periksa koneksi lalu coba lagi.",
};

export function FormDaftar() {
  const [error, setError] = useState("");
  const [memuat, mulai] = useTransition();
  const router = useRouter();

  // onSubmit (bukan action) agar isian tidak dikosongkan saat ada kesalahan.
  function kirim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError("");
    mulai(async () => {
      try {
        const hasil = await daftarPelanggan(data);
        if (hasil.error) return setError(hasil.error);
        const masuk = await signIn("credentials", { email: data.get("email"), password: data.get("password"), redirect: false });
        router.push(masuk?.ok ? "/#produk" : "/login?terdaftar=1");
        router.refresh();
      } catch {
        setError("jaringan");
      }
    });
  }

  return (
    <form onSubmit={kirim} className="form-stack">
      {error && <p className="notice error" role="alert">{pesanError[error]}</p>}
      <label className="field"><span>Nama lengkap</span><input name="nama" autoComplete="name" required minLength={2} maxLength={120} /></label>
      <label className="field"><span>Email</span><input name="email" type="email" autoComplete="username" required maxLength={255} /></label>
      <label className="field"><span>Nomor telepon</span><input name="no_telepon" type="tel" autoComplete="tel" required minLength={6} maxLength={30} /></label>
      <label className="field"><span>Alamat</span><textarea name="alamat" autoComplete="street-address" rows={3} required minLength={8} maxLength={2000} /></label>
      <div className="field">
        <label htmlFor="new-password">Kata sandi <small>Minimal 8 karakter</small></label>
        <PasswordInput id="new-password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </div>
      <button className="button primary wide" type="submit" disabled={memuat}>Buat akun pelanggan</button>
      {memuat && <LapisanMemuat teks="Membuat akun..." />}
    </form>
  );
}
