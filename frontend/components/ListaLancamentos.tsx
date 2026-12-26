"use client";
import { reais } from "@/lib/agenda";
import { formas, tipos, type Lancamento } from "@/lib/lancamentos";

export default function ListaLancamentos({ lista, busy, apagar }: { lista: Lancamento[]; busy: boolean; apagar: (l: Lancamento) => void }) {
  return <ul className="lista">{lista.map(l => <li key={l.id}>
    <span>{l.description}<small className="block">{l.date.split("-").reverse().join("/")}, {tipos[l.kind].toLowerCase()}, {formas[l.payment_method]}</small></span>
    <span className="text-right"><b>{l.kind === "despesa" ? "- " : ""}{reais(l.amount)}</b>
      <button className="block ml-auto underline cursor-pointer" disabled={busy} onClick={() => apagar(l)}>Apagar</button></span>
  </li>)}</ul>;
}
