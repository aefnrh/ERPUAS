import type { Peran } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      peran: Peran;
    } & DefaultSession["user"];
  }

  interface User {
    peran: Peran;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    peran?: Peran;
  }
}
