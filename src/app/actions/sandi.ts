"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { TANPA_SANDI } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { supabaseAuth } from "@/lib/supabase-auth";

async function cariPelanggan(email: string) {
  const p = await prisma.pengguna.findUnique({ where: { email } });
  return p?.aktif && p.peran === "pelanggan" && p.kata_sandi_hash !== TANPA_SANDI ? p : null;
}

async function kirimTautan(email: string) {
  if (!(await cariPelanggan(email))) return;
  // Akun bayangan di Supabase Auth, dibuat saat pertama kali dibutuhkan.
  const { error: gagalBuat } = await supabaseAuth("admin").admin.createUser({ email, email_confirm: true });
  if (gagalBuat && gagalBuat.code !== "email_exists") {
    console.error("[reset sandi] Gagal menyiapkan akun Supabase:", gagalBuat.message);
    return;
  }
  const { error } = await supabaseAuth("publik").resetPasswordForEmail(email);
  if (error) console.error("[reset sandi] Email gagal dikirim:", error.message);
}

export async function mintaResetSandi(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 255);
  // Dikirim setelah respons, jawabannya sama untuk email terdaftar maupun tidak.
  after(() => kirimTautan(email));
  redirect("/lupa-sandi?terkirim=1");
}

export async function aturSandiBaru(formData: FormData) {
  const token_hash = String(formData.get("token_hash") ?? "");
  const sandi = String(formData.get("password") ?? "");
  // Periksa sandi dulu: token Supabase hanya bisa dipakai sekali.
  if (sandi.length < 8 || sandi.length > 128) redirect(`/atur-sandi?token_hash=${encodeURIComponent(token_hash)}`);

  const { data, error } = await supabaseAuth("publik").verifyOtp({ type: "recovery", token_hash });
  const email = data.user?.email?.toLowerCase();
  const p = !error && email ? await cariPelanggan(email) : null;
  if (!p) redirect("/lupa-sandi?kedaluwarsa=1");

  await prisma.pengguna.update({
    where: { id_pengguna: p.id_pengguna },
    data: { kata_sandi_hash: await bcrypt.hash(sandi, 12) },
  });
  redirect("/login?sandi=1");
}
