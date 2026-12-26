"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import EntrarEspera from "./EntrarEspera";
import Aceite from "./Aceite";
import Calendario from "./Calendario";
import FotoBarbeiro from "./FotoBarbeiro";
import { salvarCodigo } from "./MeusAgendamentos";
import { mascararTelefone, telefoneValido } from "@/lib/telefone";
import { loja } from "@/lib/config";
import { chave, reais, diaDaSemana } from "@/lib/agenda";
import { api, type Service, type Hours, type Booking, type Barber } from "@/lib/api";

// arquivo de calendário com lembrete 1h antes (Crisópolis: UTC-3, sem horário de verão)
function evento(b: Booking) {
  const inicio = new Date(`${b.appointment_date}T${b.start_time.slice(0, 5)}:00-03:00`);
  const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Camisa 10//PT", "BEGIN:VEVENT", "UID:" + b.id, "DTSTAMP:" + utc(new Date()),
    "DTSTART:" + utc(inicio), "DTEND:" + utc(new Date(inicio.getTime() + b.duration_minutes * 60000)), "SUMMARY:Barbearia Camisa 10",
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:Seu horário na Camisa 10", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(linhas.join("\r\n"));
}

export default function Agendamento({ services, hours, barbers, telefone }: { services: Service[]; hours: Hours[]; barbers: Barber[]; telefone?: string }) {
  const [dias, setDias] = useState<Date[]>([]);
  const [servico, setServico] = useState<Service>();
  const [barbeiro, setBarbeiro] = useState<Barber | undefined>(barbers.length === 1 ? barbers[0] : undefined);
  const [dia, setDia] = useState<Date>();
  const [inicio, setInicio] = useState("");
  const [livres, setLivres] = useState<string[]>([]);
  const [carregado, setCarregado] = useState("");
  const [aceite, setAceite] = useState(false);
  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  const [revisar, setRevisar] = useState(false);
  const [booking, setBooking] = useState<Booking>();
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [saiuDoFone, setSaiuDoFone] = useState(false);
  const painel = useRef<HTMLDivElement>(null);

  // revisão e confirmação aparecem já no lugar, sem rolagem animada até o fim da página
  useLayoutEffect(() => {
    if (revisar || booking) painel.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [revisar, booking]);

  useEffect(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
    const y = part("year"), m = part("month"), d = part("day");
    setDias(Array.from({ length: 30 }, (_, i) => new Date(y, m - 1, d + i, 12)));
  }, []);

  useEffect(() => {
    setLivres([]);
    if (!servico || !dia || !barbeiro) return;
    let active = true;
    api<{ times: string[] }>("availability?serviceId=" + servico.id + "&date=" + chave(dia) + "&barberId=" + barbeiro.id)
      .then(r => { if (active) { setLivres(r.times); setCarregado(servico.id + chave(dia)); setErro(""); } })
      .catch(e => { if (active) setErro(e.message); });
    return () => { active = false; };
  }, [servico, dia, barbeiro]);

  async function confirmar() {
    if (!servico || !dia || !barbeiro || !inicio || busy) return;
    setBusy(true); setErro("");
    try {
      const result = await api<Booking>("appointments", { serviceId: servico.id, date: chave(dia), time: inicio, name: nome, phone: fone, barberId: barbeiro.id, accepted: aceite });
      setBooking(result);
      salvarCodigo(result.id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao agendar.");
      api<{ times: string[] }>("availability?serviceId=" + servico.id + "&date=" + chave(dia) + "&barberId=" + barbeiro.id)
        .then(r => setLivres(r.times)).catch(() => setLivres([]));
    } finally { setBusy(false); }
  }

  function reiniciar() {
    setServico(undefined); setBarbeiro(barbers.length === 1 ? barbers[0] : undefined); setDia(undefined); setInicio(""); setNome(""); setFone("");
    setAceite(false); setRevisar(false); setBooking(undefined); setErro(""); setSaiuDoFone(false);
  }

  if (booking) return <div className="painel" role="status" ref={painel}>
    <h3>Corte confirmado!</h3>
    <p className="aviso">Seu horário está garantido para {diaDaSemana(booking.appointment_date)}, às {booking.start_time.slice(0, 5)}.</p>
    <p>{loja.nome} · {booking.service_name}</p>
    <p>Barbeiro: <strong>{barbeiro?.name}</strong></p>
    <p>{diaDaSemana(booking.appointment_date)} às {booking.start_time.slice(0,5)}</p>
    <p>{booking.duration_minutes} min · {reais(Number(booking.total_price))}</p>
    <p>Código do agendamento <strong className="break-all">{booking.id}</strong></p>
    <div className="flex flex-wrap gap-3">
      {telefone && <a className="btn" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${telefone}?text=${encodeURIComponent(`Olá! Sou ${nome.trim()} e agendei ${booking.service_name} para ${diaDaSemana(booking.appointment_date)} às ${booking.start_time.slice(0, 5)}. Meu link para remarcar ou cancelar: ${location.origin}/#ag=${booking.id}`)}`}>Avisar pelo WhatsApp</a>}
      <a className="btn vazado" download="camisa10.ics" href={evento(booking)}>Adicionar à minha agenda</a>
    </div>
    <button className="btn vazado" onClick={reiniciar}>Fazer outro agendamento</button>
  </div>;

  if (revisar) return <div className="painel" ref={painel}>
    <h3>Confira seus dados</h3>
    {erro && <p role="alert" className="aviso">{erro}</p>}
    <dl className="resumo">
      {([["Serviço", servico?.name], ["Barbeiro", barbeiro?.name], ["Data", dia?.toLocaleDateString("pt-BR")], ["Horário", inicio],
        ["Cliente", nome], ["Telefone", fone], ["Duração", servico?.duration_minutes + " min"],
        ["Valor", reais(servico?.price ?? 0)]]).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
    <div className="flex gap-3">
      <button className="btn vazado" disabled={busy} onClick={() => { setRevisar(false); if (erro) setInicio(""); }}>Voltar</button>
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
      <div className="grid gap-2">{barbers.map(b => <button type="button" key={b.id} className="barbeiro-card" aria-pressed={barbeiro?.id === b.id}
        onClick={() => { setBarbeiro(b); setDia(undefined); setInicio(""); }}>
        <FotoBarbeiro barbeiro={b} />
        <span className="barbeiro-dados"><b>{b.name}</b><small>Barbeiro</small></span>
        {barbeiro?.id === b.id && <span className="barbeiro-check" aria-hidden="true">✓</span>}
      </button>)}</div>
      {!barbers.length && <p>Nenhum barbeiro disponível no momento.</p>}
    </fieldset>}
    {servico && barbeiro && <fieldset><legend>3. Escolha o dia</legend>
      <Calendario dias={dias} diasAbertos={hours.filter(h => h.is_open && barbeiro.work_days.includes(h.weekday)).map(h => h.weekday)} valor={dia}
        aoEscolher={d => { setDia(d); setInicio(""); }} />
    </fieldset>}
    {servico && barbeiro && dia && <fieldset><legend>4. Escolha o horário</legend>
      {livres.length ? <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{livres.map(t =>
        <button key={t} className="opcao" aria-pressed={inicio === t} onClick={() => setInicio(t)}>{t}</button>
      )}</div> : carregado === servico.id + chave(dia)
        ? <EntrarEspera key={servico.id + chave(dia)} serviceId={servico.id} data={chave(dia)} />
        : <p>Buscando horários...</p>}
    </fieldset>}
    {inicio && <fieldset className="space-y-3"><legend>5. Seus dados</legend>
      <label className="block">Nome<input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" maxLength={120} /></label>
      <label className="block">Telefone com DDD<input value={fone} onChange={e => setFone(mascararTelefone(e.target.value))} onBlur={() => setSaiuDoFone(true)} type="tel" inputMode="tel" autoComplete="tel" placeholder="(75) 99999-9999" /></label>
      {saiuDoFone && fone && !telefoneValido(fone) && <p role="alert" className="aviso">Confira o DDD e o número do telefone.</p>}
      <Aceite marcado={aceite} mudar={setAceite} />
      <button className="btn w-full" disabled={!aceite || nome.trim().length < 2 || !telefoneValido(fone)}
        onClick={() => setRevisar(true)}>Revisar agendamento</button>
      <details><summary className="cursor-pointer underline">Como usamos seus dados</summary>
        <p>Usamos seu nome e telefone só para o agendamento e o contato sobre ele. O telefone é guardado criptografado. Nome e telefone são apagados 12 meses após o último horário. Para apagar antes, fale com a barbearia.</p>
      </details>
    </fieldset>}
  </div>;
}
