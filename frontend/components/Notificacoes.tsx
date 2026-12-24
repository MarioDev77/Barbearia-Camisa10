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
      const sub = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key!) });
      await api("admin/push", sub.toJSON());
      setActive(true);
    } catch {
      setStatus("Não foi possível ativar. Tente novamente.");
    }
  }

  return <div className="mb-4">
    {key && <button className="btn vazado" onClick={ativar}>{active ? "Notificações ativas (testar)" : "Ativar notificações"}</button>}
    {status && <p className="aviso">{status}</p>}
  </div>;
}
