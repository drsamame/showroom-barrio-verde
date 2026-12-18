import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

const titulo = Fraunces({ subsets: ["latin"], variable: "--f-titulo", style: ["normal", "italic"], axes: ["opsz"] });
const texto = Manrope({ subsets: ["latin"], variable: "--f-texto" });

export const metadata: Metadata = { title: "Barrio Verde 2 · Mendiburu Tovar, Miraflores", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${titulo.variable} ${texto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
