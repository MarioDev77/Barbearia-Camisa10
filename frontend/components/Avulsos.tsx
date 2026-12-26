"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";
import { formas, somar, useLancamentos } from "@/lib/lancamentos";
import ListaLancamentos from "@/components/ListaLancamentos";

type Item = { id: string; name: string; price: number; active: boolean };

// cortes sem agendamento e vendas de produtos
export default function Avulsos({ mes, hoje, falhar }: { mes: string; hoje: string; falhar: (e: unknown) => void }) {
  const novo = { date: hoje, kind: "corte", description: "", amount: "", payment_method: "pix" };
  const [f, setF] = useState(novo);
  const [catalogo, setCatalogo] = useState<{ corte: Item[]; venda: Item[] }>({ corte: [], venda: [] });
  const [escolhido, setEscolhido] = useState("");
  const { lista, aviso, busy, salvar, apagar } = useLancamentos(mes, falhar);
  // inclui os itens ocultos no site: eles também podem ser vendidos no balcão
  useEffect(() => {
    Promise.all([api<Item[]>("admin/services"), api<Item[]>("admin/products")])
      .then(([corte, venda]) => setCatalogo({ corte, venda })).catch(falhar);
  }, []);
  const itens = f.kind === "corte" ? catalogo.corte : catalogo.venda;
  const rotulo = f.kind === "corte" ? "Serviço" : "Produto";
  const avulsos = lista.filter(l => l.kind !== "despesa");

  return <section className="grid gap-3">
    <h2>Vendas e cortes avulsos</h2>
    <div className="admin-stats">
      {([["Cortes avulsos", somar(lista, "corte")], ["Vendas", somar(lista, "venda")]] as const).map(([k, v]) =>
        <div key={k}><small>{k}</small><strong>{reais(v)}</strong></div>)}
    </div>
    <form className="cartao" onSubmit={e => { e.preventDefault(); salvar({ ...f, amount: Number(f.amount) }, () => { setF({ ...novo, kind: f.kind }); setEscolhido(""); }); }}>
      <div className="campos">
        <label>Tipo<select value={f.kind} onChange={e => { setEscolhido(""); setF({ ...f, kind: e.target.value, description: "", amount: "" }); }}>
          <option value="corte">Corte sem agendamento</option><option value="venda">Venda de produto</option></select></label>
        <label>Pagamento<select value={f.payment_method} onChange={e => setF({ ...f, payment_method: e.target.value })}>{Object.entries(formas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label>{rotulo} cadastrado<select value={escolhido} onChange={e => {
        const item = itens.find(x => x.id === e.target.value);
        setEscolhido(e.target.value);
        setF({ ...f, description: item?.name ?? "", amount: item ? String(item.price) : "" });
      }}>
        <option value="">Outro (digitar)</option>
        {itens.map(i => <option key={i.id} value={i.id}>{i.name} ({reais(i.price)}){i.active ? "" : ", oculto no site"}</option>)}
      </select></label>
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
