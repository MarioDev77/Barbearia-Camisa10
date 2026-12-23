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
  const [fone, setFone] = useState("");
  const [buscado, setBuscado] = useState("");
  const [erro, setErro] = useState("");

  async function carregar(numero = buscado) {
    if (numero) return setItens(await api<Item[]>("appointments/by-phone", { phone: numero }));
    const ids = lerCodigos();
    setItens(ids.length ? await api<Item[]>("appointments/lookup", { ids }) : []);
  }
  const falhar = (e: unknown) => setErro(e instanceof Error ? e.message : "Não foi possível carregar.");
  useEffect(() => { carregar().catch(falhar); }, []);

  async function buscar() {
    setErro("");
    try {
      const numero = fone.replace(/\D/g, "");
      await carregar(numero);
      setBuscado(numero);
    } catch (e) { falhar(e); }
  }
  async function cancelar(id: string) {
    setErro("");
    try { await api("appointments/" + id + "/cancel", {}); await carregar(); }
    catch (e) { falhar(e); }
  }

  const situacao = (i: Item) => i.status === "cancelled" ? "Cancelado" : i.status === "completed" ? "Concluído"
    : i.confirmed_by_barber ? "Confirmado pelo barbeiro" : "Agendado";

  return <div className="space-y-5">
    {erro && <p role="alert" className="aviso">{erro}</p>}
    {!itens && !erro && <p>Carregando...</p>}
    {itens?.length === 0 && <p>{buscado ? "Nenhum agendamento encontrado para esse número." : "Digite seu celular para ver seus horários."}</p>}
    <ul className="lista">{itens?.map(i => <li key={i.id}>
      <span>{i.date.split("-").reverse().join("/")} às {i.time.slice(0,5)}<small className="block">{i.service}, {reais(Number(i.total_price))}</small></span>
      <span className="text-right"><b>{situacao(i)}</b>
        {i.status === "confirmed" && <button className="block ml-auto underline cursor-pointer" onClick={() => cancelar(i.id)}>Cancelar horário</button>}</span>
    </li>)}</ul>
    <label className="block">Número do celular (com DDD)
      <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="(75) 99999-9999" maxLength={16} value={fone} onChange={e => setFone(e.target.value)} />
    </label>
    <button className="btn vazado" disabled={!/^\d{10,11}$/.test(fone.replace(/\D/g, ""))} onClick={buscar}>Buscar agendamentos</button>
  </div>;
}
