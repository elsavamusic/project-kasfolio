import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ValidationPopupHost } from "@/components/validation-popup";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Kasfolio", template: "%s · Kasfolio" },
  description: "Semua kas, satu tempat. Catat keuangan pribadi dan usaha.",
  applicationName: "Kasfolio",
  appleWebApp: { capable: true, title: "Kasfolio", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#0A68F4",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="min-h-dvh antialiased">
        {children}
        <ValidationPopupHost />
      </body>
    </html>
  );
}
