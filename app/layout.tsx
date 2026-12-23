import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moda Commerce",
  description: "Uma nova experiência de comércio para marcas de moda com lojas físicas.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
