import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";

export async function generateMetadata(): Promise<Metadata> {
  const painel = (await headers()).get("x-painel");
  return {
    robots: { index: false, follow: false },
    manifest: painel ? `/${painel}/app.webmanifest` : undefined,
    appleWebApp: { capable: true, title: "Camisa 10" }
  };
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>
    <Script id="guardar-convite" strategy="beforeInteractive">{`addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__convite=e})`}</Script>
    {children}
  </>;
}
