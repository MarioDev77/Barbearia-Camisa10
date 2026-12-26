"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { reais, diaDaSemana } from "@/lib/agenda";
import Remarcar from "./Remarcar";

type Item = { id: string; service: string; date: string; time: string; status: string; total_price: string; confirmed_by_barber: boolean;
  service_id: string; barber_id: string; cancel_hours: number; can_change: boolean };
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
  const [erro, setErro] = useState("");

  async function carregar() {
    const ids = lerCodigos();
    setItens(ids.length ? await api<Item[]>("appointments/lookup", { ids }) : []);
  }
  const falhar = (e: unknown) => setErro(e instanceof Error ? e.message : "Não foi possível carregar.");
  useEffect(() => { carregar().catch(falhar); }, []);

  async function cancelar(id: string) {
    setErro("");
    try { await api("appointments/" + id + "/cancel", {}); await carregar(); }
    catch (e) { falhar(e); }
  }

  const situacao = (i: Item) => i.status === "cancelled" ? "Cancelado" : i.status === "completed" ? "Concluído" : i.status === "no_show" ? "Não compareceu"
    : i.confirmed_by_barber ? "Confirmado" : "Agendado";

  const quando = (i: { date: string; time: string; service: string; total_price: string }) =>
    <span>{diaDaSemana(i.date)} às {i.time.slice(0,5)}<small className="block">{i.service}, {reais(Number(i.total_price))}</small></span>;

  return <div className="space-y-5">
    {erro && <p role="alert" className="aviso">{erro}</p>}

      {!itens && !erro && <p>Carregando...</p>}
      {itens?.length === 0 && <p>Os horários que você marcar neste aparelho aparecem aqui.</p>}
      <ul className="lista">{itens?.map(i => <li key={i.id} className="flex-wrap">
        {quando(i)}
        <span className="text-right"><b>{situacao(i)}</b>
          {i.can_change && <button className="block ml-auto underline cursor-pointer" onClick={() => { if (confirm(`Cancelar o horário de ${diaDaSemana(i.date)} às ${i.time.slice(0, 5)}?`)) cancelar(i.id); }}>Cancelar horário</button>}</span>
        {i.can_change && <Remarcar id={i.id} serviceId={i.service_id} barberId={i.barber_id} salvo={() => { carregar().catch(falhar); }} />}
        {i.status === "confirmed" && <small className="block w-full">{i.can_change
          ? `Remarque ou cancele até ${i.cancel_hours}h antes.`
          : `Faltam menos de ${i.cancel_hours}h: fale com a barbearia.`}</small>}
      </li>)}</ul>
  </div>;
}
