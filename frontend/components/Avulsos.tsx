"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";
import { formas, somar, useLancamentos } from "@/lib/lancamentos";
import ListaLancamentos from "@/components/ListaLancamentos";

type Servico = { id: string; name: string; price: number; active: boolean };

// cortes sem agendamento e vendas de produtos
export default function Avulsos({ mes, hoje, falhar }: { mes: string; hoje: string; falhar: (e: unknown) => void }) {
  const novo = { date: hoje, kind: "corte", description: "", amount: "", payment_method: "pix" };
  const [f, setF] = useState(novo);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const { lista, aviso, busy, salvar, apagar } = useLancamentos(mes, falhar);
  useEffect(() => { api<Servico[]>("admin/services").then(s => setServicos(s.filter(x => x.active))).catch(falhar); }, []);
  const avulsos = lista.filter(l => l.kind !== "despesa");

  return <section className="grid gap-3">
    <h2>Vendas e cortes avulsos</h2>
    <div className="admin-stats">
      {([["Cortes avulsos", somar(lista, "corte")], ["Vendas", somar(lista, "venda")]] as const).map(([k, v]) =>
        <div key={k}><small>{k}</small><strong>{reais(v)}</strong></div>)}
    </div>
    <form className="cartao" onSubmit={e => { e.preventDefault(); salvar({ ...f, amount: Number(f.amount) }, () => setF({ ...novo, kind: f.kind })); }}>
      <div className="campos">
        <label>Tipo<select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value, description: "", amount: "" })}>
          <option value="corte">Corte sem agendamento</option><option value="venda">Venda de produto</option></select></label>
        <label>Pagamento<select value={f.payment_method} onChange={e => setF({ ...f, payment_method: e.target.value })}>{Object.entries(formas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {f.kind === "corte" && !!servicos.length && <label>Serviço<select value={servicos.some(s => s.name === f.description) ? f.description : ""}
        onChange={e => { const s = servicos.find(x => x.name === e.target.value); setF({ ...f, description: s?.name ?? "", amount: s ? String(s.price) : "" }); }}>
        <option value="">Outro</option>{servicos.map(s => <option key={s.id} value={s.name}>{s.name} ({reais(s.price)})</option>)}</select></label>}
      <label>Descrição<input required minLength={2} maxLength={120} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
      <div className="campos">
        <label>Valor (R$)<input required type="number" min="0.01" step="0.01" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></label>
        <label>Data<input required type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <button className="btn" disabled={busy}>Lançar</button>
      {aviso && <p role="status">{aviso}</p>}
    </form>
    {!avulsos.length && <p>Nenhum lançamento neste mês.</p>}
    <ListaLancamentos lista={avulsos} busy={busy} apagar={apagar} />
  </section>;
}
