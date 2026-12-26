import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Camisa 10 Barbearia", description: "Agende seu horário online.",
  openGraph: { title: "Barbearia Camisa 10", description: "Agende seu horário online. Crisópolis, BA.", locale: "pt_BR", type: "website", siteName: "Camisa 10" },
  twitter: { card: "summary_large_image" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Marcellus&family=Barlow:wght@400;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
