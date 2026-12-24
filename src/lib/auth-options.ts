import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const kredensialSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email dan kata sandi",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Kata sandi", type: "password" },
      },
      async authorize(credentials) {
        const hasil = kredensialSchema.safeParse(credentials);
        if (!hasil.success) return null;

        const email = hasil.data.email.trim().toLowerCase();
        const pengguna = await prisma.pengguna.findUnique({ where: { email } });
        if (!pengguna?.aktif) return null;

        const cocok = await bcrypt.compare(
          hasil.data.password,
          pengguna.kata_sandi_hash,
        );
        if (!cocok) return null;

        return {
          id: pengguna.id_pengguna,
          name: pengguna.nama,
          email: pengguna.email,
          peran: pengguna.peran,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.peran = user.peran;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub && token.peran) {
        session.user.id = token.sub;
        session.user.peran = token.peran;
      }
      return session;
    },
  },
};
