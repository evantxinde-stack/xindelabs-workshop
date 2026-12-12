import type { Metadata } from "next";
import SalonDemo from "./salon-demo";

export const metadata: Metadata = {
  title: "Aurelia Beauty — Demo Website Salon Kecantikan | XindeLabs",
  description:
    "Contoh website salon kecantikan dengan katalog layanan, estimasi harga, dan reservasi WhatsApp otomatis. Demo portofolio XindeLabs.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,600&display=swap"
      />
      <SalonDemo />
    </>
  );
}
