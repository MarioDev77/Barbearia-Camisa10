"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";
import Notificacoes from "@/components/Notificacoes";
import InstalarApp from "@/components/InstalarApp";
import Ajustes from "@/components/Ajustes";
import Remarcar from "@/components/Remarcar";
import Caixa, { formas } from "@/components/Caixa";
import Lembretes from "@/components/Lembretes";
import Bloqueios from "@/components/Bloqueios";
import NovoAgendamento from "@/components/NovoAgendamento";

type Appointment = { id: string; name: string; phone: string | null; service: string; barber_name: string; date: string; time: string;
  end_time: string; status: string; total_price: string; paid_amount: string; confirmed_by_barber: boolean;
  payment_method: string | null; no_shows: number };
type Overview = { demo: boolean; today: string; month: string; appointments: Appointment[] };

const br = (date: string) => date.split("-").reverse().join("/");
const situacao = (a: Appointment) => a.status === "cancelled" ? "Cancelado" : a.status === "completed" ? "Concluído" : a.status === "no_show" ? "Não compareceu"
  : a.confirmed_by_barber ? "Confirmado" : "A confirmar";
const soma = (lista: Appointment[], campo: "total_price" | "paid_amount") => lista.reduce((t, a) => t + Number(a[campo]), 0);
function dayOffset(date: string, offset: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function whatsapp(a: Appointment) {
  const quando = `${a.service} em ${br(a.date)} às ${a.time.slice(0, 5)}`;
  const texto = `Olá, ${a.name}! Aqui é da Barbearia Camisa 10. ` + (a.status !== "confirmed" ? "Tudo bem?"
    : a.confirmed_by_barber ? `Passando para lembrar do seu horário de ${quando}. Até lá!` : `Podemos confirmar seu horário de ${quando}?`);
  const link = a.status === "confirmed" ? ` Para ver, remarcar ou cancelar: ${location.origin}/#ag=${a.id}` : "";
  return `https://wa.me/55${a.phone}?text=${encodeURIComponent(texto + link)}`;
}

export default function Admin() {
  const [data, setData] = useState<Overview>();
  const [date, setDate] = useState("");
  const [tab, setTab] = useState<"agenda" | "financeiro" | "barbeiros" | "servicos" | "produtos" | "barbearia" | "funcionamento" | "bloqueios" | "lembretes">("agenda");
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [error, setError] = useState("");
  const [open, setOpen] = useState("");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("pix");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [locked, setLocked] = useState(false);
  const [reload, setReload] = useState(0);
  const month = date.slice(0, 7);

  // abre direto no agendamento tocado na notificação
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const day = params.get("data"), id = params.get("ag");
    if (day && /^\d{4}-\d\d-\d\d$/.test(day)) setDate(day);
    if (id) setOpen(id);
  }, []);

  function fail(e: unknown) {
    const message = e instanceof Error ? e.message : "Falha ao acessar o painel.";
    if (message === "Entre com a senha para continuar.") {
      setData(undefined); setLocked(true); setError("");
    } else setError(message);
  }
  useEffect(() => {
    let active = true;
    api<Overview>("admin/overview" + (month ? "?month=" + month : ""))
      .then(r => { if (active) { setData(r); setDate(d => d || r.today); setError(""); } })
      .catch(e => { if (active) fail(e); });
    return () => { active = false; };
  }, [month, reload]);

  // mostra novos horários sem recarregar: a cada 30s e ao voltar para o app
  useEffect(() => {
    if (locked) return;
    const atualizar = () => { if (!document.hidden) setReload(n => n + 1); };
    const timer = setInterval(atualizar, 30000);
    document.addEventListener("visibilitychange", atualizar);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", atualizar); };
  }, [locked]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); setReload(n => n + 1); }
    catch (e) { fail(e); }
    finally { setBusy(false); }
  }
  const login = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => { await api("admin/login", { password }); setPassword(""); setLocked(false); });
  };
  async function logout() {
    try { await api("admin/logout", {}); setData(undefined); setLocked(true); setError(""); }
    catch (e) { fail(e); }
  }
  const update = (a: Appointment, status: string) => run(async () => {
    await api("admin/appointments/" + a.id + "/status", { status, paidAmount: status === "completed" ? Number(paid) : Number(a.paid_amount), paymentMethod: method });
    setOpen("");
  });

  const loaded = !!data && data.month === month;
  const all = loaded ? data.appointments : [];
  const weekday = date ? new Date(date + "T12:00:00Z").getUTCDay() : 0;
  const start = period === "week" && date ? dayOffset(date, -weekday) : date;
  const end = period === "week" && date ? dayOffset(start, 7) : "";
  const rows = all.filter(a => period === "month" ? a.date.startsWith(month)
    : period === "week" ? a.date >= start && a.date < end : a.date === date);

  const monthRows = all.filter(a => a.date.startsWith(month));
  const done = monthRows.filter(a => a.status === "completed");
  const received = soma(monthRows, "paid_amount");
  const byService = Object.entries(done.reduce<Record<string, number>>((t, a) => {
    t[a.service] = (t[a.service] || 0) + Number(a.paid_amount); return t;
  }, {})).sort((a, b) => b[1] - a[1]);
  const byDay = Object.entries(done.reduce<Record<string, number>>((t, a) => {
    t[a.date] = (t[a.date] || 0) + Number(a.paid_amount); return t;
  }, {})).sort().reverse();

  const stats = (items: [string, string][]) => <div className="admin-stats">
    {items.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}
  </div>;

  return <main className="admin-wrap">
    <div className="admin-top"><h1>Camisa 10</h1>
      {data && <button className="btn vazado" onClick={logout}>Sair</button>}</div>
    {data?.demo && <p className="aviso">Modo demonstração. Os dados exibidos são da base de testes.</p>}
    {error && <p role="alert" className="aviso">{error}</p>}
    {!data && !error && !locked && <p>Carregando agenda...</p>}
    {locked && <form className="painel w-full max-w-sm" onSubmit={login}>
      <label>Senha do painel<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button className="btn" disabled={busy}>{busy ? "Entrando..." : "Entrar"}</button>
    </form>}
    <InstalarApp visivel={!!data} />
    {data && <>
      <Notificacoes />
      <nav className="admin-tabs">
        <button aria-pressed={tab === "agenda"} onClick={() => setTab("agenda")}>Agenda</button>
        <button aria-pressed={tab === "financeiro"} onClick={() => setTab("financeiro")}>Financeiro</button>
        <button aria-pressed={tab === "lembretes"} onClick={() => setTab("lembretes")}>Lembretes</button>
        <button aria-pressed={tab === "barbeiros"} onClick={() => setTab("barbeiros")}>Barbeiros</button>
        <button aria-pressed={tab === "servicos"} onClick={() => setTab("servicos")}>Serviços e preços</button>
        <button aria-pressed={tab === "produtos"} onClick={() => setTab("produtos")}>Produtos</button>
        <button aria-pressed={tab === "barbearia"} onClick={() => setTab("barbearia")}>Barbearia</button>
        <button aria-pressed={tab === "funcionamento"} onClick={() => setTab("funcionamento")}>Funcionamento</button>
        <button aria-pressed={tab === "bloqueios"} onClick={() => setTab("bloqueios")}>Bloqueios</button>
      </nav>
      {tab === "lembretes" ? <Lembretes falhar={fail} /> : tab === "bloqueios" ? <Bloqueios falhar={fail} /> : tab !== "agenda" && tab !== "financeiro" ? <Ajustes key={tab} aba={tab} falhar={fail} /> : <>
      <div className="admin-controls">
        {tab === "agenda" ? <div className="flex gap-2">{([["day", "Dia"], ["week", "Semana"], ["month", "Mês"]] as const).map(([v, l]) =>
          <button key={v} className="opcao" aria-pressed={period === v} onClick={() => setPeriod(v)}>{l}</button>)}</div> : <b>Resumo do mês</b>}
        {tab === "agenda"
          ? <input aria-label="Data da agenda" type="date" value={date} onChange={e => { if (e.target.value) setDate(e.target.value); }} />
          : <input aria-label="Mês" type="month" value={month} onChange={e => { if (e.target.value) setDate(e.target.value + "-01"); }} />}
      </div>
      {tab === "agenda" && <NovoAgendamento data={date} salvo={() => setReload(n => n + 1)} falhar={fail} />}
      {!loaded ? <p>Carregando...</p> : tab === "agenda" ? <>
        {stats([["Previsto", reais(soma(rows.filter(a => !["cancelled", "no_show"].includes(a.status)), "total_price"))],
          ["Atendimentos", String(rows.filter(a => !["cancelled", "no_show"].includes(a.status)).length)],
          ["Concluídos", String(rows.filter(a => a.status === "completed").length)]])}
        {!rows.length && <p>Nenhum agendamento neste período.</p>}
        {!!rows.length && <ul className="agenda">{rows.map(a => <li key={a.id}>
          <div className="agenda-linha">
            <button className="agenda-info" aria-expanded={open === a.id} onClick={() => { setOpen(open === a.id ? "" : a.id); setPaid(a.status === "completed" ? a.paid_amount : a.total_price); setMethod(a.payment_method ?? "pix"); }}>
              <time>{a.time.slice(0, 5)}</time>
              <span><b>{a.name}</b><small>{a.service} · {a.barber_name || "Arthur Mendes"}{period !== "day" && ", " + br(a.date)}{a.no_shows > 0 && ` · ${a.no_shows} falta(s)`}</small></span>
              <span><b>{reais(Number(a.total_price))}</b><small>{situacao(a)}</small></span>
            </button>
            {a.phone && <a className="zap" href={whatsapp(a)} target="_blank" rel="noopener noreferrer" aria-label={"Chamar " + a.name + " no WhatsApp"}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3.5 20.5l1.3-4.3a8.7 8.7 0 1 1 3.2 3.1z" />
                <path d="M8.7 8.2c.3-.6 1-.6 1.3 0l.7 1.6-.8 1c.8 1.6 1.9 2.6 3.5 3.3l.9-1 1.7.8c.2 1.2-.9 2-2 1.9-3.2-.4-6.1-3.4-6.2-5.9 0-.7.4-1.3.9-1.7z" />
              </svg>
            </a>}
          </div>
          {open === a.id && <div className="detalhe">
            <p>Barbeiro: {a.barber_name || "Arthur Mendes"}. {br(a.date)}, das {a.time.slice(0, 5)} às {a.end_time.slice(0, 5)}. Telefone: {a.phone === null ? "indisponível (confira a PHONE_KEY)" : a.phone || "não informado"}</p>
            {!["cancelled", "no_show"].includes(a.status) && <label>Valor recebido (R$)<input type="number" min="0" step="0.01" value={paid} onChange={e => setPaid(e.target.value)} /></label>}
            {!["cancelled", "no_show"].includes(a.status) && <label>Forma de pagamento<select value={method} onChange={e => setMethod(e.target.value)}>{Object.entries(formas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
            <div className="flex flex-wrap gap-2">
              {!["cancelled", "no_show"].includes(a.status) && <button className="btn vazado" disabled={busy || paid === "" || Number(paid) < 0 || a.date > data.today} onClick={() => update(a, "completed")}>Concluir e registrar valor</button>}
              {a.status === "confirmed" && a.date <= data.today && <button className="btn vazado" disabled={busy}
                onClick={() => { if (confirm(`Marcar que ${a.name} não compareceu? Não dá para desfazer.`)) run(async () => { await api("admin/appointments/" + a.id + "/status", { status: "no_show", paidAmount: 0 }); setOpen(""); }); }}>Não compareceu</button>}
              {a.name !== "Removido" && a.status !== "confirmed" && <button className="underline cursor-pointer" disabled={busy}
                onClick={() => { if (confirm(`Apagar nome e telefone de ${a.name} em todo o histórico? Não dá para desfazer.`)) run(() => api("admin/appointments/" + a.id + "/erase", {})); }}>Apagar dados do cliente</button>}
              {a.status === "confirmed" && <button className="btn vazado" disabled={busy} onClick={() => { if (confirm(`Cancelar o horário de ${a.name}, ${br(a.date)} às ${a.time.slice(0, 5)}?`)) update(a, "cancelled"); }}>Cancelar horário</button>}
              {a.status === "confirmed" && <Remarcar id={a.id} salvo={() => { setOpen(""); setReload(n => n + 1); }} />}
            </div>
          </div>}
        </li>)}</ul>}
      </> : <>
        {stats([["Recebido", reais(received)],
          ["A receber", reais(soma(monthRows.filter(a => a.status === "confirmed"), "total_price"))],
          ["Ticket médio", reais(done.length ? soma(done, "paid_amount") / done.length : 0)],
          ["Cancelado", reais(soma(monthRows.filter(a => a.status === "cancelled"), "total_price"))]])}
        <Caixa mes={month} hoje={data.today} atendimentos={done} falhar={fail} />
        {!done.length && <p>O financeiro é preenchido quando você conclui um atendimento na agenda.</p>}
        {!!byService.length && <section><h2>Por serviço</h2>{byService.map(([name, value]) => <div key={name} className="mb-3">
          <div className="flex justify-between"><span>{name}</span><b>{reais(value)}</b></div>
          <div className="barra" style={{ width: (byService[0][1] ? value / byService[0][1] * 100 : 0) + "%" }} />
        </div>)}</section>}
        {!!byDay.length && <section><h2>Por dia</h2><ul className="lista">{byDay.map(([day, value]) =>
          <li key={day}><span>{br(day)}</span><b>{reais(value)}</b></li>)}</ul></section>}
      </>}
      </>}
    </>}
  </main>;
}
