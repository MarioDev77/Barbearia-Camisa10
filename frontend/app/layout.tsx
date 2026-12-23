import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Camisa 10 Barbearia", description: "Agende seu horário online." };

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
