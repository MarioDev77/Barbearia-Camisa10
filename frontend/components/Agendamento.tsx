"use client";
import { useEffect, useState } from "react";
import Calendario from "./Calendario";
import { salvarCodigo } from "./MeusAgendamentos";
import { loja } from "@/lib/config";
import { chave, reais } from "@/lib/agenda";
import { api, type Service, type Hours, type Booking } from "@/lib/api";

export default function Agendamento({ services, hours }: { services: Service[]; hours: Hours[] }) {
  const [dias, setDias] = useState<Date[]>([]);
  const [servico, setServico] = useState<Service>();
  const [barbeiro, setBarbeiro] = useState("Arthur Mendes");
  const [dia, setDia] = useState<Date>();
  const [inicio, setInicio] = useState("");
  const [livres, setLivres] = useState<string[]>([]);
  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  const [revisar, setRevisar] = useState(false);
  const [booking, setBooking] = useState<Booking>();
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
    const y = part("year"), m = part("month"), d = part("day");
    setDias(Array.from({ length: 30 }, (_, i) => new Date(y, m - 1, d + i, 12)));
  }, []);

  useEffect(() => {
    setLivres([]);
    if (!servico || !dia) return;
    let active = true;
    api<{ times: string[] }>("availability?serviceId=" + servico.id + "&date=" + chave(dia))
      .then(r => { if (active) { setLivres(r.times); setErro(""); } })
      .catch(e => { if (active) setErro(e.message); });
    return () => { active = false; };
  }, [servico, dia]);

  async function confirmar() {
    if (!servico || !dia || !inicio || busy) return;
    setBusy(true); setErro("");
    try {
      const result = await api<Booking>("appointments", { serviceId: servico.id, date: chave(dia), time: inicio, name: nome, phone: fone, barberName: barbeiro });
      setBooking(result);
      salvarCodigo(result.id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao agendar.");
      setRevisar(false); setInicio("");
      api<{ times: string[] }>("availability?serviceId=" + servico.id + "&date=" + chave(dia))
        .then(r => setLivres(r.times)).catch(() => setLivres([]));
    } finally { setBusy(false); }
  }

  function reiniciar() {
    setServico(undefined); setBarbeiro("Arthur Mendes"); setDia(undefined); setInicio(""); setNome(""); setFone("");
    setRevisar(false); setBooking(undefined); setErro("");
  }

  if (booking) return <div className="painel" role="status">
    <h3>Horário confirmado</h3>
    <p>{loja.nome} · {booking.service_name}</p>
    <p>Barbeiro: <strong>Arthur Mendes</strong></p>
    <p>{booking.appointment_date.split("-").reverse().join("/")} às {booking.start_time.slice(0,5)}</p>
    <p>{booking.duration_minutes} min · {reais(Number(booking.total_price))}</p>
    <p>Código do agendamento <strong className="break-all">{booking.id}</strong></p>
    <button className="btn" onClick={reiniciar}>Fazer outro agendamento</button>
  </div>;

  if (revisar) return <div className="painel">
    <h3>Confira seus dados</h3>
    <dl className="resumo">
      {([["Serviço", servico?.name], ["Data", dia?.toLocaleDateString("pt-BR")], ["Horário", inicio],
        ["Cliente", nome], ["Telefone", fone], ["Duração", servico?.duration_minutes + " min"],
        ["Valor", reais(servico?.price ?? 0)]]).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
    <div className="flex gap-3">
      <button className="btn vazado" disabled={busy} onClick={() => setRevisar(false)}>Voltar</button>
      <button className="btn" disabled={busy} onClick={confirmar}>{busy ? "Confirmando..." : "Confirmar agendamento"}</button>
    </div>
  </div>;

  return <div className="space-y-8">
    {erro && <p role="alert" className="aviso">{erro}</p>}
    <fieldset><legend>1. Escolha o serviço</legend>
      <div className="grid gap-2">{services.map(s => <button key={s.id} className="opcao flex justify-between gap-4 text-left"
        aria-pressed={servico?.id === s.id} onClick={() => { setServico(s); setInicio(""); }}>
        <span><b className="block">{s.name}</b><small>{s.description} {s.duration_minutes} min</small></span><b>{reais(s.price)}</b>
      </button>)}</div>
    </fieldset>
    {servico && <fieldset><legend>2. Escolha o barbeiro</legend>
      <button type="button" className="barbeiro-card" aria-pressed={barbeiro === "Arthur Mendes"}
        onClick={() => setBarbeiro("Arthur Mendes")}>
        <div className="barbeiro-foto" aria-label="Espaço reservado para foto de Arthur Mendes">
          <svg viewBox="0 0 64 64" role="img" aria-hidden="true"><circle cx="32" cy="21" r="12"/><path d="M10 58c1-13 9-21 22-21s21 8 22 21"/></svg>
          <span>Foto do barbeiro</span>
        </div>
        <span className="barbeiro-dados"><b>Arthur Mendes</b><small>Barbeiro disponível</small></span>
        <span className="barbeiro-check" aria-hidden="true">✓</span>
      </button>
    </fieldset>}
    {servico && barbeiro && <fieldset><legend>3. Escolha o dia</legend>
      <Calendario dias={dias} diasAbertos={hours.filter(h => h.is_open).map(h => h.weekday)} valor={dia}
        aoEscolher={d => { setDia(d); setInicio(""); }} />
    </fieldset>}
    {servico && barbeiro && dia && <fieldset><legend>4. Escolha o horário</legend>
      {livres.length ? <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{livres.map(t =>
        <button key={t} className="opcao" aria-pressed={inicio === t} onClick={() => setInicio(t)}>{t}</button>
      )}</div> : <p>Nenhum horário disponível nesta data.</p>}
    </fieldset>}
    {inicio && <fieldset className="space-y-3"><legend>5. Seus dados</legend>
      <label className="block">Nome<input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" maxLength={120} /></label>
      <label className="block">Telefone com DDD<input value={fone} onChange={e => setFone(e.target.value)} type="tel" autoComplete="tel" /></label>
      <button className="btn w-full" disabled={nome.trim().length < 2 || !/^\d{10,11}$/.test(fone.replace(/\D/g,""))}
        onClick={() => setRevisar(true)}>Revisar agendamento</button>
    </fieldset>}
  </div>;
}
