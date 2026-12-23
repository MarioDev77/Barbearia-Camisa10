"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";

type Appointment = { id: string; name: string; phone: string; service: string; date: string; time: string;
  end_time: string; status: string; total_price: string; paid_amount: string };
type Overview = { demo: boolean; today: string; appointments: Appointment[] };
const labels: Record<string, string> = { confirmed: "Confirmado", completed: "Concluído", cancelled: "Cancelado" };

function dayOffset(date: string, offset: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0,10);
}

export default function Admin() {
  const [data, setData] = useState<Overview>();
  const [date, setDate] = useState("");
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Appointment>();
  const [paid, setPaid] = useState("0");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [locked, setLocked] = useState(false);

  async function load() {
    const result = await api<Overview>("admin/overview");
    setData(result);
    setDate(d => d || (result.appointments.filter(a => a.date >= result.today && a.status !== "cancelled")
      .map(a => a.date).sort()[0] ?? result.today));
  }
  function fail(e: unknown) {
    const message = e instanceof Error ? e.message : "Falha ao acessar o painel.";
    if (message === "Entre com a senha para continuar.") {
      setData(undefined); setSelected(undefined); setLocked(true); setError("");
    } else setError(message);
  }
  useEffect(() => { load().catch(fail); }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await api("admin/login", { password });
      setPassword(""); setLocked(false); await load();
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  }

  async function logout() {
    try {
      await api("admin/logout", {});
      setData(undefined); setSelected(undefined); setLocked(true); setError("");
    } catch (e) { fail(e); }
  }

  const weekday = date ? new Date(date + "T12:00:00Z").getUTCDay() : 0;
  const start = !date ? "" : period === "week" ? dayOffset(date, -weekday) : period === "month" ? date.slice(0,7) + "-01" : date;
  const end = !date ? "" : period === "week" ? dayOffset(start, 7) : period === "month" ?
    (() => { const d = new Date(start + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth()+1); return d.toISOString().slice(0,10); })() : dayOffset(date, 1);
  const rows = (data?.appointments ?? []).filter(a => a.date >= start && a.date < end)
    .sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));
  const confirmed = rows.filter(a => a.status === "confirmed");
  const next = confirmed.find(a => a.date > (data?.today ?? "") || (a.date === (data?.today ?? "") && a.time.slice(0,5) >= new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })));
  const forecast = rows.filter(a => a.status !== "cancelled").reduce((sum,a) => sum + Number(a.total_price), 0);
  const received = rows.reduce((sum,a) => sum + Number(a.paid_amount), 0);

  async function update(status: string) {
    if (!selected || busy) return;
    setBusy(true); setError("");
    try {
      await api("admin/appointments/" + selected.id + "/status", { status, paidAmount: Number(paid) });
      setSelected(undefined); await load();
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  }

  return <main className="admin-wrap">
    <div className="admin-top"><div><p className="admin-kicker">CAMISA 10 · GESTÃO</p><h1>Agenda da barbearia</h1></div>
      <div className="flex flex-wrap gap-2"><a href="/" className="btn vazado">Página do cliente</a>
        {data && <button className="btn vazado" onClick={logout}>Sair</button>}</div></div>
    {data?.demo && <p className="aviso">Modo demonstração. Os dados exibidos são da base de testes.</p>}
    {error && <p role="alert" className="aviso">{error}</p>}
    {!data && !error && !locked && <p>Carregando agenda...</p>}
    {locked && <form className="painel w-full max-w-sm" onSubmit={login}>
      <label>Senha do painel<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button className="btn" disabled={busy}>{busy ? "Entrando..." : "Entrar"}</button>
    </form>}
    {data && <>
      <div className="admin-controls">
        <div className="flex gap-2">{([["day","Dia"],["week","Semana"],["month","Mês"]] as const).map(([v,l]) =>
          <button key={v} className="opcao" aria-pressed={period === v} onClick={() => setPeriod(v)}>{l}</button>)}</div>
        <input aria-label="Data da agenda" type="date" value={date} onChange={e => { if (e.target.value) setDate(e.target.value); }} />
      </div>
      <div className="admin-stats">
        {([["Agendamentos", String(rows.length)], ["Confirmados", String(confirmed.length)],
          ["Cancelamentos", String(rows.filter(a => a.status === "cancelled").length)],
          ["Previsto", reais(forecast)], ["Recebido", reais(received)]]).map(([label,value]) =>
          <div className="admin-card" key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div>
      <div className="admin-card"><small>Próximo no período selecionado</small>
        <p>{next ? next.name + " · " + next.service + " · " + next.date.split("-").reverse().join("/") + " " + next.time.slice(0,5) : "Nenhum atendimento futuro neste período."}</p></div>
      <h2>Agendamentos</h2>
      <div className="grid gap-3">{rows.map(a => <button key={a.id} className="admin-card admin-row text-left"
        onClick={() => { setSelected(a); setPaid(a.paid_amount); }}>
        <span><b>{a.time.slice(0,5)} · {a.name}</b><small>{a.service} · {a.date.split("-").reverse().join("/")}</small></span>
        <span><b>{reais(Number(a.total_price))}</b><small>{labels[a.status] || a.status}</small></span>
      </button>)}</div>
      {!rows.length && <p>Nenhum agendamento neste período.</p>}
      {selected && <div className="painel mt-5" role="region" aria-label="Detalhes do agendamento">
        <h3>Detalhes · {selected.name}</h3><p>Telefone {selected.phone}</p><p className="break-all">ID {selected.id}</p>
        <p>{selected.service} · {selected.time.slice(0,5)} às {selected.end_time.slice(0,5)}</p>
        <label>Valor recebido (R$)<input type="number" min="0" step="0.01" value={paid} onChange={e => setPaid(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy || Number(paid) < 0} onClick={() => update("completed")}>Concluir e registrar valor</button>
          <button className="btn vazado" disabled={busy} onClick={() => update("cancelled")}>Cancelar</button>
          <button className="btn vazado" onClick={() => setSelected(undefined)}>Fechar</button>
        </div>
      </div>}
    </>}
  </main>;
}
