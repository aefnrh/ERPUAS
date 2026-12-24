import { Peran, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Akun yang dibuat lewat Google tidak punya kata sandi. Penanda ini bukan hash
// bcrypt, sehingga login manual dengan kata sandi apa pun pasti ditolak.
export const TANPA_SANDI = "!google";

export const googleAktif = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

type ProfilGoogle = { email?: string | null; email_verified?: boolean; name?: string | null };

// true = boleh masuk; string = alamat tujuan bila ditolak.
export async function masukGoogle(profil: ProfilGoogle): Promise<true | string> {
  const email = profil.email?.trim().toLowerCase();
  if (!email || email.length > 255 || profil.email_verified !== true) {
    return "/login?error=google-email";
  }

  let pengguna = await prisma.pengguna.findUnique({ where: { email } });
  if (!pengguna) {
    const nama = (profil.name?.trim() || email.split("@")[0]).slice(0, 120);
    try {
      pengguna = await prisma.pengguna.create({
        data: { nama, email, kata_sandi_hash: TANPA_SANDI, peran: Peran.pelanggan },
      });
    } catch (error) {
      // Dua permintaan bersamaan: akun sudah dibuat oleh permintaan lain.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      pengguna = await prisma.pengguna.findUniqueOrThrow({ where: { email } });
    }
  }

  if (pengguna.peran !== Peran.pelanggan) return "/login?error=google-staf";
  if (!pengguna.aktif) return "/login?error=akun-nonaktif";
  // Email pendaftaran manual belum pernah diverifikasi, jadi tidak digabung otomatis:
  // orang lain bisa saja lebih dulu mendaftar memakai email ini.
  if (pengguna.kata_sandi_hash !== TANPA_SANDI) return "/login?error=pakai-sandi";
  return true;
}
