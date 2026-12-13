import type { Metadata } from "next";
import AdminDemo from "./admin-demo";

export const metadata: Metadata = {
  title: "Admin Studio — Demo Panel | XindeLabs",
  description:
    "Contoh panel admin salon kecantikan: ringkasan, reservasi, layanan, pelanggan, dan pengaturan. Demo portofolio XindeLabs.",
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
      <AdminDemo />
    </>
  );
}
