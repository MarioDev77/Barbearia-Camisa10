"use client";
import { useState } from "react";
import { reais } from "@/lib/agenda";
import { formas, somar, tipos, useLancamentos } from "@/lib/lancamentos";
import ListaLancamentos from "@/components/ListaLancamentos";

type Props = { mes: string; hoje: string; aReceber: number; cancelado: number; atendimentos: { date: string; name: string; service: string; paid_amount: string; payment_method: string | null }[]; falhar: (e: unknown) => void };

// soma todo o dinheiro do mês: atendimentos da agenda, cortes avulsos e vendas
export default function Caixa({ mes, hoje, aReceber, cancelado, atendimentos, falhar }: Props) {
  const novo = { date: hoje, kind: "despesa", description: "", amount: "", payment_method: "pix" };
  const [f, setF] = useState(novo);
  const { lista, aviso, busy, salvar, apagar } = useLancamentos(mes, falhar);
  const agendados = atendimentos.reduce((t, a) => t + Number(a.paid_amount), 0);
  const recebido = agendados + somar(lista, "corte") + somar(lista, "venda");
  const despesas = somar(lista, "despesa");
  const entradas = [...atendimentos.map(a => [a.payment_method ?? "", Number(a.paid_amount)] as const),
    ...lista.filter(l => l.kind !== "despesa").map(l => [l.payment_method, l.amount] as const)];
  const porForma = [...Object.keys(formas), ""].map(k => [formas[k] ?? "Não informado", entradas.filter(e => e[0] === k).reduce((t, e) => t + e[1], 0)] as const).filter(x => x[1] > 0);
  const byDay = Object.entries([...atendimentos.map(a => [a.date, Number(a.paid_amount)] as const),
    ...lista.filter(l => l.kind !== "despesa").map(l => [l.date, l.amount] as const)]
    .reduce<Record<string, number>>((t, [dia, valor]) => { t[dia] = (t[dia] || 0) + valor; return t; }, {})).sort().reverse();
  const quadros = (itens: (readonly [string, number])[]) => <div className="admin-stats">
    {itens.map(([k, v]) => <div key={k}><small>{k}</small><strong>{reais(v)}</strong></div>)}
  </div>;

  // planilha para Excel/Google: separador ";" e vírgula decimal
  function exportar() {
    // o apóstrofo impede que um texto digitado por cliente vire fórmula
    const celula = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
    const linha = (data: string, tipo: string, descricao: string, forma: string | null, valor: number) =>
      [data.split("-").reverse().join("/"), tipo, descricao, formas[forma ?? ""] ?? "Não informado"].map(celula).join(";") + ";" + valor.toFixed(2).replace(".", ",");
    const linhas = [
      ...atendimentos.map(a => [a.date, linha(a.date, "Atendimento", `${a.service} - ${a.name}`, a.payment_method, Number(a.paid_amount))]),
      ...lista.map(l => [l.date, linha(l.date, tipos[l.kind], l.description, l.payment_method, l.kind === "despesa" ? -l.amount : l.amount)])
    ].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);
    const url = URL.createObjectURL(new Blob(["\ufeffData;Tipo;Descrição;Pagamento;Valor\r\n" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `camisa10-${mes}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="grid gap-3">
    <h2>Caixa do mês</h2>
    {quadros([["Total recebido", recebido], ["Despesas", despesas], ["Saldo", recebido - despesas]])}
    <h3>De onde veio</h3>
    {quadros([["Agendados", agendados], ["Cortes avulsos", somar(lista, "corte")], ["Vendas", somar(lista, "venda")]])}
    {!!porForma.length && <><h3>Como foi pago</h3><ul className="lista">{porForma.map(([k, v]) => <li key={k}><span>{k}</span><b>{reais(v)}</b></li>)}</ul></>}
    <h3>Agenda</h3>
    {quadros([["A receber", aReceber], ["Ticket médio", atendimentos.length ? agendados / atendimentos.length : 0], ["Cancelado", cancelado]])}
    {!!byDay.length && <><h3>Por dia</h3><ul className="lista">{byDay.map(([dia, valor]) =>
      <li key={dia}><span>{dia.split("-").reverse().join("/")}</span><b>{reais(valor)}</b></li>)}</ul></>}
    <button type="button" className="btn vazado" onClick={exportar}>Baixar planilha do mês</button>
    <h3>Despesas</h3>
    <form className="cartao" onSubmit={e => { e.preventDefault(); salvar({ ...f, amount: Number(f.amount) }, () => setF(novo)); }}>
      <div className="campos">
        <label>Pagamento<select value={f.payment_method} onChange={e => setF({ ...f, payment_method: e.target.value })}>{Object.entries(formas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Data<input required type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <label>Descrição<input required minLength={2} maxLength={120} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
      <label>Valor (R$)<input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></label>
      <button className="btn" disabled={busy}>Lançar despesa</button>
      {aviso && <p role="status">{aviso}</p>}
    </form>
    <ListaLancamentos lista={lista.filter(l => l.kind === "despesa")} busy={busy} apagar={apagar} />
  </section>;
}
