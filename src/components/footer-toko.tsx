import Link from "next/link";
import { currentUser } from "@/lib/permissions";

export async function FooterToko() {
  const akun = await currentUser();
  if (akun && akun.peran !== "pelanggan") return null;
  const wa = process.env.TOKO_WHATSAPP?.replace(/\D/g, "");
  const email = process.env.TOKO_EMAIL;
  return (
    <footer className="footer-info">
      <strong>Tumbler Gluglu</strong>
      {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp +{wa}</a>}
      {email && <a href={`mailto:${email}`}>{email}</a>}
      {process.env.TOKO_ALAMAT && <span>{process.env.TOKO_ALAMAT}</span>}
      <Link href="/kebijakan-pengembalian">Kebijakan pengembalian</Link>
    </footer>
  );
}
