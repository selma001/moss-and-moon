import type { Metadata, Viewport } from "next";
import { Averia_Serif_Libre, Nunito_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const averia = Averia_Serif_Libre({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-averia" });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: "Moss & Moon",
  description: "Tend a small floating island that keeps growing while you are away.",
};

export const viewport: Viewport = { themeColor: "#293c39" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${averia.variable} ${nunito.variable}`}>
      <body>{children}</body>
    </html>
  );
}
