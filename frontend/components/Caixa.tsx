"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";

export const formas: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" };
type Lancamento = { id: string; date: string; kind: "venda" | "despesa"; description: string; amount: number; payment_method: string };
type Props = { mes: string; hoje: string; atendimentos: { date: string; name: string; service: string; paid_amount: string; payment_method: string | null }[]; falhar: (e: unknown) => void };

export default function Caixa({ mes, hoje, atendimentos, falhar }: Props) {
  const novo = { date: hoje, kind: "venda", description: "", amount: "", payment_method: "pix" };
  const [lista, setLista] = useState<Lancamento[]>([]);
  const [f, setF] = useState(novo);
  const [aviso, setAviso] = useState("");
  const [busy, setBusy] = useState(false);
  const carregar = async () => setLista(await api<Lancamento[]>("admin/entries?month=" + mes));
  useEffect(() => { setLista([]); carregar().catch(falhar); }, [mes]);

  async function rodar(acao: () => Promise<unknown>, ok: string) {
    setBusy(true); setAviso("");
    try { await acao(); await carregar(); setAviso(ok); }
    catch (e) { setAviso(e instanceof Error ? e.message : "Não foi possível salvar."); falhar(e); }
    finally { setBusy(false); }
  }
  const total = (kind: string) => lista.filter(l => l.kind === kind).reduce((t, l) => t + l.amount, 0);
  const cortes = atendimentos.reduce((t, a) => t + Number(a.paid_amount), 0);
  const entradas = [...atendimentos.map(a => [a.payment_method ?? "", Number(a.paid_amount)] as const),
    ...lista.filter(l => l.kind === "venda").map(l => [l.payment_method, l.amount] as const)];
  const porForma = [...Object.keys(formas), ""].map(k => [formas[k] ?? "Não informado", entradas.filter(e => e[0] === k).reduce((t, e) => t + e[1], 0)] as const).filter(x => x[1] > 0);

  // planilha para Excel/Google: separador ";" e vírgula decimal
  function exportar() {
    // o apóstrofo impede que um texto digitado por cliente vire fórmula
    const celula = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
    const linha = (data: string, tipo: string, descricao: string, forma: string | null, valor: number) =>
      [data.split("-").reverse().join("/"), tipo, descricao, formas[forma ?? ""] ?? "Não informado"].map(celula).join(";") + ";" + valor.toFixed(2).replace(".", ",");
    const linhas = [
      ...atendimentos.map(a => [a.date, linha(a.date, "Atendimento", `${a.service} - ${a.name}`, a.payment_method, Number(a.paid_amount))]),
      ...lista.map(l => [l.date, linha(l.date, l.kind === "venda" ? "Venda" : "Despesa", l.description, l.payment_method, l.kind === "venda" ? l.amount : -l.amount)])
    ].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);
    const url = URL.createObjectURL(new Blob(["\ufeffData;Tipo;Descrição;Pagamento;Valor\r\n" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `camisa10-${mes}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="grid gap-3">
    <h2>Caixa do mês</h2>
    <button type="button" className="btn vazado" onClick={exportar}>Baixar planilha do mês</button>
    <div className="admin-stats">
      {[["Vendas", total("venda")], ["Despesas", total("despesa")], ["Saldo", cortes + total("venda") - total("despesa")]].map(([k, v]) =>
        <div key={k}><small>{k}</small><strong>{reais(Number(v))}</strong></div>)}
    </div>
    {!!porForma.length && <ul className="lista">{porForma.map(([k, v]) => <li key={k}><span>{k}</span><b>{reais(v)}</b></li>)}</ul>}
    <form className="cartao" onSubmit={e => { e.preventDefault(); rodar(async () => {
      await api("admin/entries", { ...f, amount: Number(f.amount) }); setF(novo);
    }, "Lançamento salvo."); }}>
      <div className="campos">
        <label>Tipo<select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="venda">Venda de produto</option><option value="despesa">Despesa</option></select></label>
        <label>Pagamento<select value={f.payment_method} onChange={e => setF({ ...f, payment_method: e.target.value })}>{Object.entries(formas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label>Descrição<input required minLength={2} maxLength={120} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
      <div className="campos">
        <label>Valor (R$)<input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></label>
        <label>Data<input required type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <button className="btn" disabled={busy}>Lançar</button>
      {aviso && <p role="status">{aviso}</p>}
    </form>
    <ul className="lista">{lista.map(l => <li key={l.id}>
      <span>{l.description}<small className="block">{l.date.split("-").reverse().join("/")}, {l.kind === "venda" ? "venda" : "despesa"}, {formas[l.payment_method]}</small></span>
      <span className="text-right"><b>{l.kind === "despesa" ? "- " : ""}{reais(l.amount)}</b>
        <button className="block ml-auto underline cursor-pointer" disabled={busy} onClick={() => { if (confirm(`Apagar o lançamento "${l.description}"?`)) rodar(() => api("admin/entries/" + l.id, {}), "Lançamento apagado."); }}>Apagar</button></span>
    </li>)}</ul>
  </section>;
}
