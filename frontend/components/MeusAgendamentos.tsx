"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais } from "@/lib/agenda";

type Item = { id: string; service: string; date: string; time: string; status: string; total_price: string; confirmed_by_barber: boolean };
const CHAVE = "camisa10:agendamentos";

function lerCodigos(): string[] {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || "[]");
    return Array.isArray(salvo) ? salvo : [];
  } catch { return []; }
}
export function salvarCodigo(id: string) {
  try { localStorage.setItem(CHAVE, JSON.stringify([id, ...lerCodigos().filter(c => c !== id)].slice(0, 20))); } catch {}
}

export default function MeusAgendamentos() {
  const [itens, setItens] = useState<Item[]>();
  const [aba, setAba] = useState<"consulta" | "aparelho">("consulta");
  const [fone, setFone] = useState("");
  const [achados, setAchados] = useState<Omit<Item, "id" | "status">[]>();
  const [erro, setErro] = useState("");

  async function carregar() {
    const ids = lerCodigos();
    setItens(ids.length ? await api<Item[]>("appointments/lookup", { ids }) : []);
  }
  const falhar = (e: unknown) => setErro(e instanceof Error ? e.message : "Não foi possível carregar.");
  useEffect(() => { carregar().catch(falhar); }, []);

  async function buscar() {
    setErro(""); setAchados(undefined);
    try { setAchados(await api<Omit<Item, "id" | "status">[]>("appointments/by-phone", { phone: fone.replace(/\D/g, "") })); }
    catch (e) { falhar(e); }
  }
  async function cancelar(id: string) {
    setErro("");
    try { await api("appointments/" + id + "/cancel", {}); await carregar(); }
    catch (e) { falhar(e); }
  }

  const situacao = (i: Item) => i.status === "cancelled" ? "Cancelado" : i.status === "completed" ? "Concluído"
    : i.confirmed_by_barber ? "Confirmado pelo barbeiro" : "Agendado";

  const quando = (i: { date: string; time: string; service: string; total_price: string }) =>
    <span>{i.date.split("-").reverse().join("/")} às {i.time.slice(0,5)}<small className="block">{i.service}, {reais(Number(i.total_price))}</small></span>;

  return <div className="space-y-5">
    <div className="flex gap-3 flex-wrap">
      <button className={aba === "consulta" ? "btn" : "btn vazado"} aria-pressed={aba === "consulta"} onClick={() => { setAba("consulta"); setErro(""); }}>Consultar pelo celular</button>
      <button className={aba === "aparelho" ? "btn" : "btn vazado"} aria-pressed={aba === "aparelho"} onClick={() => { setAba("aparelho"); setErro(""); }}>Cancelar e histórico</button>
    </div>
    {erro && <p role="alert" className="aviso">{erro}</p>}

    {aba === "consulta" ? <>
      <label className="block">Número do celular (com DDD)
        <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="(75) 99999-9999" maxLength={16} value={fone} onChange={e => { setFone(e.target.value); setAchados(undefined); }} />
      </label>
      <button className="btn" disabled={!/^\d{10,11}$/.test(fone.replace(/\D/g, ""))} onClick={buscar}>Buscar agendamentos</button>
      {achados?.length === 0 && <p>Nenhum horário marcado para esse número.</p>}
      <ul className="lista">{achados?.map(i => <li key={i.date + i.time}>
        {quando(i)}<b className="text-right">{i.confirmed_by_barber ? "Confirmado pelo barbeiro" : "Agendado"}</b>
      </li>)}</ul>
    </> : <>
      {!itens && !erro && <p>Carregando...</p>}
      {itens?.length === 0 && <p>Os horários que você marcar neste aparelho aparecem aqui.</p>}
      <ul className="lista">{itens?.map(i => <li key={i.id}>
        {quando(i)}
        <span className="text-right"><b>{situacao(i)}</b>
          {i.status === "confirmed" && <button className="block ml-auto underline cursor-pointer" onClick={() => cancelar(i.id)}>Cancelar horário</button>}</span>
      </li>)}</ul>
    </>}
  </div>;
}
