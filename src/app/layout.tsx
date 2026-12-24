import type { Metadata } from "next";
import { Suspense } from "react";
import { HeaderSembunyi } from "@/components/header-sembunyi";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";
import { BantuForm } from "@/components/bantu-form";
import { FooterToko } from "@/components/footer-toko";

export const metadata: Metadata = {
  // Cegah browser HP mengubah nomor telepon menjadi tautan (penyebab error hydration).
  formatDetection: { telephone: false },
  title: {
    default: "Tumbler Gluglu",
    template: "%s | Tumbler Gluglu",
  },
  description: "Toko tumbler dan sistem ERP UMKM Tumbler Gluglu.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body className="min-h-dvh bg-stone-50 text-stone-900 antialiased">
        <a className="skip-link" href="#konten">Lewati ke konten utama</a>
        <Suspense fallback={<header className="site-header" />}>
          <SiteHeader />
        </Suspense>
        <Suspense fallback={null}>
          <HeaderSembunyi />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <FooterToko />
        </Suspense>
        <BantuForm />
      </body>
    </html>
  );
}
