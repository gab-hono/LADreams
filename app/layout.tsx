import type { Metadata } from "next";
import { Barlow, Geist_Mono, Poppins } from "next/font/google";
import "./globals.css";

// Polices du site de L.A Dream Travel : Poppins pour les titres, Barlow pour le texte.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Police à chasse fixe pour les références de réservation (RES-001…).
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "L.A Dream Travel – Réservation de vols",
  description: "Prototype de recherche et de réservation de vols, et outil de suivi des paiements.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${poppins.variable} ${barlow.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
