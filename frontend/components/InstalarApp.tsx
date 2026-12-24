"use client";
import { useEffect, useState } from "react";

type Convite = Event & { prompt: () => Promise<void> };

// Fica sempre montado para não perder o convite do navegador; o botão só aparece após o login.
export default function InstalarApp({ visivel }: { visivel: boolean }) {
  const [convite, setConvite] = useState<Convite | null>(null);
  const [instalado, setInstalado] = useState(true);
  const [ajuda, setAjuda] = useState(false);

  useEffect(() => {
    setInstalado(window.matchMedia("(display-mode: standalone)").matches);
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

  async function instalar() {
    if (!convite) { setAjuda(true); return; }
    await convite.prompt();
    setConvite(null);
  }

  return <div className="mb-4">
    <button className="btn" onClick={instalar}>Baixar app do painel</button>
    {ajuda && <p className="aviso">iPhone: no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Android: no menu do Chrome, toque em "Instalar app" ou "Adicionar à tela inicial".</p>}
  </div>;
}
