import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kasfolio", template: "%s · Kasfolio" },
  description: "Semua kas, satu tempat. Catat keuangan pribadi dan usaha.",
  applicationName: "Kasfolio",
  appleWebApp: { capable: true, title: "Kasfolio", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
