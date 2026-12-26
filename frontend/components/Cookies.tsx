"use client";
import { useEffect, useRef, useState } from "react";
import { lerConsentimento } from "@/lib/consentimento";

const abrirCentral = "camisa10:cookies";

export function BotaoCookies() {
  return <button type="button" className="underline cursor-pointer" onClick={() => dispatchEvent(new Event(abrirCentral))}>Configurações de Cookies</button>;
}

export default function Cookies() {
  const [banner, setBanner] = useState(false);
  const [analiticos, setAnaliticos] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [erro, setErro] = useState("");
  const central = useRef<HTMLDialogElement>(null);

  function abrir() {
    const c = lerConsentimento();
    setAnaliticos(!!c?.analiticos); setMarketing(!!c?.marketing); setErro("");
    central.current?.showModal();
  }
  useEffect(() => {
    setBanner(!lerConsentimento());
    addEventListener(abrirCentral, abrir);
    return () => removeEventListener(abrirCentral, abrir);
  }, []);

  async function salvar(a: boolean, m: boolean) {
    setErro("");
    try {
      const r = await fetch("/api/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ analiticos: a, marketing: m }) });
      if (!r.ok) throw new Error();
      setBanner(false); central.current?.close();
    } catch { setErro("Não foi possível salvar sua escolha. Tente de novo."); }
  }

  const botoes = (extra: React.ReactNode) => <div className="cookies-botoes">
    <button type="button" className="btn vazado compacto" onClick={() => salvar(true, true)}>Aceitar todos</button>
    <button type="button" className="btn vazado compacto" onClick={() => salvar(false, false)}>Rejeitar opcionais</button>
    {extra}
  </div>;

  return <>
    {banner && <>
      <div className="cookies-espaco" aria-hidden="true" />
      <section className="cookies-banner" aria-label="Aviso de cookies">
        <p>Utilizamos cookies para garantir o funcionamento do nosso site, melhorar sua experiência e, quando autorizado, analisar a navegação. Você pode aceitar, rejeitar ou personalizar suas preferências. <a className="underline" href="/cookies">Política de Cookies</a></p>
        {erro && <p role="alert" className="aviso">{erro}</p>}
        {botoes(<button type="button" className="btn vazado compacto" onClick={abrir}>Personalizar preferências</button>)}
      </section>
    </>}
    <dialog ref={central} className="cookies-central" aria-labelledby="cookies-titulo">
      <h2 id="cookies-titulo">Preferências de cookies</h2>
      <label className="aceite"><input type="checkbox" checked disabled /><span><b>Necessários (sempre ativos)</b><small className="block">Acesso ao painel, segurança e registro desta escolha.</small></span></label>
      <label className="aceite"><input type="checkbox" checked={analiticos} onChange={e => setAnaliticos(e.target.checked)} /><span><b>Analíticos</b><small className="block">Entender a navegação. Nenhuma ferramenta instalada hoje.</small></span></label>
      <label className="aceite"><input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} /><span><b>Marketing</b><small className="block">Campanhas e publicidade. Nenhuma ferramenta instalada hoje.</small></span></label>
      {erro && <p role="alert" className="aviso">{erro}</p>}
      <button type="button" className="btn" onClick={() => salvar(analiticos, marketing)}>Salvar preferências</button>
      {botoes(<button type="button" className="btn vazado compacto" onClick={() => central.current?.close()}>Fechar sem salvar</button>)}
    </dialog>
  </>;
}
