"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export const formas: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" };
export const tipos = { corte: "Corte avulso", venda: "Venda de produto", despesa: "Despesa" };
export type Lancamento = { id: string; date: string; kind: keyof typeof tipos; description: string; amount: number; payment_method: string };

export const somar = (lista: Lancamento[], kind: Lancamento["kind"]) => lista.filter(l => l.kind === kind).reduce((t, l) => t + l.amount, 0);

export function useLancamentos(mes: string, falhar: (e: unknown) => void) {
  const [lista, setLista] = useState<Lancamento[]>([]);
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
  return {
    lista, aviso, busy,
    salvar: (dados: object, depois: () => void) => rodar(async () => { await api("admin/entries", dados); depois(); }, "Lançamento salvo."),
    apagar: (l: Lancamento) => { if (confirm(`Apagar o lançamento "${l.description}"?`)) rodar(() => api("admin/entries/" + l.id, {}), "Lançamento apagado."); }
  };
}
