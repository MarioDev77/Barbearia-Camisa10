"use client";
import { useEffect, useState } from "react";

type Convite = Event & { prompt: () => Promise<void> };

// Fica sempre montado para não perder o convite do navegador; o botão só aparece após o login.
export default function InstalarApp({ visivel }: { visivel: boolean }) {
  const [convite, setConvite] = useState<Convite | null>(null);
  const [instalado, setInstalado] = useState(true);
  const [ajuda, setAjuda] = useState("");

  useEffect(() => {
    setInstalado(window.matchMedia("(display-mode: standalone)").matches);
    const antes = (window as Window & { __convite?: Convite }).__convite;
    if (antes) setConvite(antes);
    const guardar = (e: Event) => { e.preventDefault(); setConvite(e as Convite); };
    const pronto = () => setInstalado(true);
    window.addEventListener("beforeinstallprompt", guardar);
    window.addEventListener("appinstalled", pronto);
    return () => {
      window.removeEventListener("beforeinstallprompt", guardar);
      window.removeEventListener("appinstalled", pronto);
    };
  }, []);

  if (!visivel || instalado) return null;

  function passos() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (/Instagram|FBAN|FBAV|WhatsApp|; wv\)/.test(ua)) return "Este link abriu dentro de outro aplicativo. Copie o endereço e abra no Chrome (Android) ou no Safari (iPhone).";
    if (ios) return "A Apple não deixa instalar direto pelo botão. 1) Toque em Compartilhar. 2) Toque em Adicionar à Tela de Início. 3) Toque em Adicionar.";
    if (/Android/.test(ua)) return "Toque no menu do navegador (três pontinhos) e em Instalar app ou Adicionar à tela inicial. Se o app já estiver instalado, procure o ícone Camisa 10.";
    return "No computador, clique no ícone de instalar na barra de endereço do Chrome ou Edge.";
  }

  async function instalar() {
    if (!convite) { setAjuda(passos()); return; }
    await convite.prompt();
    setConvite(null);
  }

  return <div className="mb-4">
    <button className="btn" onClick={instalar}>Adicionar à tela inicial</button>
    {ajuda && <p className="aviso">{ajuda}</p>}
  </div>;
}
