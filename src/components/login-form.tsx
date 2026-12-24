"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PasswordInput } from "@/components/password-input";

export function LoginForm({ pesan }: { pesan?: string }) {
  const [error, setError] = useState("");
  const [memuat, setMemuat] = useState(false);
  const router = useRouter();

  async function masuk(formData: FormData) {
    setError("");
    setMemuat(true);
    const hasil = await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });
    setMemuat(false);

    if (hasil?.error) {
      setError("Email atau kata sandi tidak cocok, atau akun sedang nonaktif.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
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
      <button className="button primary wide" type="submit" disabled={memuat}>
        {memuat ? "Memeriksa..." : "Masuk"}
      </button>
    </form>
  );
}
