"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

export default function Notificacoes() {
  const [status, setStatus] = useState("");
  const [active, setActive] = useState(false);
  const [key, setKey] = useState<string | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("Para receber avisos no iPhone, adicione o painel à Tela de Início e abra por lá.");
      return;
    }
    (async () => {
      await navigator.serviceWorker.register("/sw.js?painel=" + encodeURIComponent(location.pathname));
      const { key } = await api<{ key: string | null }>("admin/push");
      setKey(key);
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      setActive(!!sub && Notification.permission === "granted");
    })().catch(() => setStatus("Não foi possível preparar as notificações."));
  }, []);

  async function ativar() {
    setStatus("");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setStatus("Permissão negada. Libere as notificações nas configurações do celular.");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      // inscrição feita com uma chave antiga não recebe mais: refaz
      let atual = await registration.pushManager.getSubscription();
      const usada = atual?.options.applicationServerKey;
      if (atual && usada && new Uint8Array(usada).join() !== bytes(key!).join()) {
        await atual.unsubscribe();
        atual = null;
      }
      const sub = atual ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key!) });
      const envio = await api<{ sent?: number; errors?: string[] }>("admin/push", sub.toJSON());
      setActive(true);
      setStatus(envio.errors?.length ? "O servidor não conseguiu enviar (erro " + envio.errors.join(", ") + ")."
        : envio.sent ? "Aviso enviado. Se não aparecer, libere as notificações do navegador nas configurações do aparelho."
        : "Nenhum aviso enviado. Atualize o back-end.");
    } catch {
      setStatus("Não foi possível ativar. Tente novamente.");
    }
  }

  return <div className="mb-4">
    {key && <button className="btn vazado" onClick={ativar}>{active ? "Notificações ativas (testar)" : "Ativar notificações"}</button>}
    {status && <p className="aviso">{status}</p>}
  </div>;
}
