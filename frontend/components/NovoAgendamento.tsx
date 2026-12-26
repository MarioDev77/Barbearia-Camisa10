"use client";
import { useState } from "react";
import { mascararTelefone } from "@/lib/telefone";
import { api, type Barber, type Service } from "@/lib/api";

type Props = { data: string; salvo: () => void; falhar: (e: unknown) => void };
const vazio = { serviceId: "", barberId: "", date: "", time: "", name: "", phone: "" };

export default function NovoAgendamento({ data, salvo, falhar }: Props) {
  const [opcoes, setOpcoes] = useState<{ services: (Service & { active: boolean })[]; barbers: Barber[] }>();
  const [f, setF] = useState(vazio);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const mudar = (parte: Partial<typeof vazio>) => setF(v => ({ ...v, ...parte }));

  async function abrir() {
    setErro("");
    try {
      const [s, b] = await Promise.all([api<(Service & { active: boolean })[]>("admin/services"), api<Barber[]>("admin/barbers")]);
      const services = s.filter(x => x.active), barbers = b.filter(x => x.active);
      setOpcoes({ services, barbers });
      setF({ ...vazio, date: data, barberId: barbers[0]?.id ?? "" });
    } catch (e) { falhar(e); }
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErro("");
    try { await api("admin/appointments", f); setOpcoes(undefined); salvo(); }
    catch (err) { setErro(err instanceof Error ? err.message : "Não foi possível salvar."); falhar(err); }
    finally { setBusy(false); }
  }

  if (!opcoes) return <button className="btn mb-4" onClick={abrir}>Novo agendamento</button>;
  return <form className="cartao mb-4" onSubmit={salvar}>
    <label>Cliente<input required minLength={2} maxLength={120} value={f.name} onChange={e => mudar({ name: e.target.value })} /></label>
    <label>Telefone com DDD (opcional)<input type="tel" pattern="\D*(\d\D*){10,11}" title="DDD e número" value={f.phone} placeholder="(75) 99999-9999" onChange={e => mudar({ phone: mascararTelefone(e.target.value) })} /></label>
    <label>Serviço<select required value={f.serviceId} onChange={e => mudar({ serviceId: e.target.value })}>
      <option value="">Escolha</option>{opcoes.services.map(s => <option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} min)</option>)}</select></label>
    <label>Barbeiro<select required value={f.barberId} onChange={e => mudar({ barberId: e.target.value })}>
      {opcoes.barbers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
    <div className="campos">
      <label>Data<input required type="date" value={f.date} onChange={e => mudar({ date: e.target.value })} /></label>
      <label>Horário<input required type="time" value={f.time} onChange={e => mudar({ time: e.target.value })} /></label>
    </div>
    {erro && <p role="alert" className="aviso">{erro}</p>}
    <div className="flex gap-3">
      <button type="button" className="btn vazado" onClick={() => setOpcoes(undefined)}>Fechar</button>
      <button className="btn" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</button>
    </div>
  </form>;
}
