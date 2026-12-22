import { Archivo } from "next/font/google";
import "./globals.css";
import Toaster from "@/components/Toaster";
import SWRegister from "@/components/SWRegister";
import ReturnNote from "@/components/ReturnNote";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata = {
  title: "Mileage",
  description: "Button Up Media's mileage tracker.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
  referrer: "same-origin",
  icons: { icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Mileage", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0c0d",
  colorScheme: "dark",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        {children}
        <Toaster />
        <ReturnNote />
        <SWRegister />
      </body>
    </html>
  );
}
