"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { diaDaSemana } from "@/lib/agenda";

type Bloqueio = { id: string; date: string; start: string; end: string; reason: string };

export default function Bloqueios({ falhar }: { falhar: (e: unknown) => void }) {
  const [lista, setLista] = useState<Bloqueio[]>();
  const [f, setF] = useState({ date: "", start: "", end: "", reason: "" });
  const [aviso, setAviso] = useState("");
  const [busy, setBusy] = useState(false);
  const carregar = async () => setLista(await api<Bloqueio[]>("admin/blocks"));
  useEffect(() => { carregar().catch(falhar); }, []);

  async function rodar(acao: () => Promise<string>) {
    setBusy(true); setAviso("");
    try { setAviso(await acao()); await carregar(); }
    catch (e) { setAviso(e instanceof Error ? e.message : "Não foi possível salvar."); falhar(e); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-3">
    <form className="cartao" onSubmit={e => { e.preventDefault(); rodar(async () => {
      const r = await api<{ conflicts: number }>("admin/blocks", f);
      setF({ date: "", start: "", end: "", reason: "" });
      return r.conflicts ? `Bloqueado. Atenção: ${r.conflicts} horário(s) já marcado(s) nesse período. Avise os clientes pela Agenda.` : "Bloqueado.";
    }); }}>
      <label>Data<input required type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      <div className="campos">
        <label>Das<input type="time" required={!!f.end} value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></label>
        <label>Até<input type="time" required={!!f.start} value={f.end} onChange={e => setF({ ...f, end: e.target.value })} /></label>
      </div>
      <small>Deixe os horários em branco para bloquear o dia todo.</small>
      <label>Motivo (só você vê)<input maxLength={120} value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} /></label>
      <button className="btn" disabled={busy}>Bloquear</button>
    </form>
    {aviso && <p role="status" className="aviso">{aviso}</p>}
    {lista?.length === 0 && <p>Nenhum bloqueio marcado.</p>}
    <ul className="lista">{lista?.map(b => <li key={b.id}>
      <span>{diaDaSemana(b.date)}<small className="block">{b.start === "00:00" && b.end === "24:00" ? "Dia todo" : `${b.start} às ${b.end}`}{b.reason && `, ${b.reason}`}</small></span>
      <button className="underline cursor-pointer" disabled={busy} onClick={() => {
        if (confirm("Liberar este período para agendamentos?")) rodar(async () => { await api("admin/blocks/" + b.id, {}); return "Período liberado."; });
      }}>Remover</button>
    </li>)}</ul>
  </div>;
}
