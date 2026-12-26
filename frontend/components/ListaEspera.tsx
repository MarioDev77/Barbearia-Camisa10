"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { diaDaSemana } from "@/lib/agenda";

type Item = { id: string; name: string; phone: string | null; service: string; date: string; warned: boolean };

export default function ListaEspera({ falhar }: { falhar: (e: unknown) => void }) {
  const [lista, setLista] = useState<Item[]>();
  const carregar = async () => setLista(await api<Item[]>("admin/waitlist"));
  useEffect(() => { carregar().catch(falhar); }, []);
  const marcar = (id: string, acao: "warned" | "remove") => { api(`admin/waitlist/${id}/${acao}`, {}).then(carregar).catch(falhar); };
  const link = (i: Item) => `https://wa.me/55${i.phone}?text=` + encodeURIComponent(
    `Olá, ${i.name}! Aqui é da Barbearia Camisa 10. Surgiu uma vaga ${diaDaSemana(i.date)}. Para marcar: ${location.origin}`);

  if (!lista) return <p>Carregando...</p>;
  if (!lista.length) return <p>Ninguém na lista de espera. Quando um dia lotar, os clientes aparecem aqui.</p>;
  return <ul className="lista">{lista.map(i => <li key={i.id} className="items-center flex-wrap gap-2">
    <span>{diaDaSemana(i.date)} · {i.name}<small className="block">{i.service}{i.warned && " · já avisado"}</small></span>
    <span className="flex items-center gap-3">
      {i.phone && <a className="btn compacto" target="_blank" rel="noopener noreferrer" href={link(i)} onClick={() => marcar(i.id, "warned")}>Avisar</a>}
      <button type="button" className="underline cursor-pointer" onClick={() => { if (confirm(`Tirar ${i.name} da lista?`)) marcar(i.id, "remove"); }}>Tirar</button>
    </span>
  </li>)}</ul>;
}
