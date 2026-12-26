"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { chave } from "@/lib/agenda";

type Props = { id: string; serviceId?: string; barberId?: string; salvo: () => void };

// com serviceId: cliente escolhe entre os horários livres; sem: barbeiro digita o horário
export default function Remarcar({ id, serviceId, barberId, salvo }: Props) {
  const [aberto, setAberto] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [livres, setLivres] = useState<string[]>();
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const cliente = !!serviceId;

  useEffect(() => {
    setLivres(undefined);
    if (!cliente || !date) return;
    let ativo = true;
    setTime("");
    api<{ times: string[] }>(`availability?serviceId=${serviceId}&date=${date}&barberId=${barberId}`)
      .then(r => { if (ativo) setLivres(r.times); }).catch(e => { if (ativo) setErro(e.message); });
    return () => { ativo = false; };
  }, [date]);

  async function salvar() {
    setBusy(true); setErro("");
    try {
      await api((cliente ? "" : "admin/") + `appointments/${id}/reschedule`, { date, time });
      setAberto(false); salvo();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível remarcar."); }
    finally { setBusy(false); }
  }

  if (!aberto) return <button type="button" className="underline cursor-pointer" onClick={() => setAberto(true)}>Remarcar</button>;
  const fim = new Date(); fim.setDate(fim.getDate() + 29);
  return <div className="cartao w-full text-left">
    <label>Novo dia<input type="date" value={date} min={cliente ? chave(new Date()) : undefined} max={cliente ? chave(fim) : undefined} onChange={e => setDate(e.target.value)} /></label>
    {!cliente && <label>Novo horário<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>}
    {livres && (livres.length ? <div className="grid grid-cols-4 gap-2">{livres.map(t =>
      <button type="button" key={t} className="opcao" aria-pressed={time === t} onClick={() => setTime(t)}>{t}</button>)}</div> : <p>Nenhum horário livre neste dia.</p>)}
    {erro && <p role="alert" className="aviso">{erro}</p>}
    <div className="flex gap-3">
      <button type="button" className="btn vazado" onClick={() => setAberto(false)}>Fechar</button>
      <button type="button" className="btn" disabled={busy || !date || !time} onClick={salvar}>{busy ? "Salvando..." : "Confirmar"}</button>
    </div>
  </div>;
}
