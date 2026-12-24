import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL wajib diatur.");
}

const prismaGlobal = globalThis as typeof globalThis & {
  tumblerPrisma?: PrismaClient;
};

export const prisma =
  prismaGlobal.tumblerPrisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Database yang lambat atau baru bangun butuh waktu lebih dari bawaan (2 dan 5 detik).
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });

if (process.env.NODE_ENV !== "production") {
  prismaGlobal.tumblerPrisma = prisma;
}
