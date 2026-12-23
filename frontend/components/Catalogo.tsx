"use client";
import { useEffect, useState } from "react";
import Agendamento from "./Agendamento";
import MeusAgendamentos from "./MeusAgendamentos";
import { api, type Service, type Hours } from "@/lib/api";
import { diasSemana, loja } from "@/lib/config";
import { reais } from "@/lib/agenda";

export default function Catalogo() {
  const [data, setData] = useState<{ services: Service[]; hours: Hours[]; demo: boolean }>();
  const [error, setError] = useState("");
  const [aba, setAba] = useState<"agendar" | "meus">("agendar");
  useEffect(() => {
    Promise.all([api<Service[]>("services"), api<Hours[]>("business-hours"), api<{demo: boolean}>("meta")])
      .then(([services, hours, meta]) => setData({ services, hours, demo: meta.demo }))
      .catch(e => setError(e.message));
  }, []);
  return <main className="wrap">
    {error && <p className="aviso" role="alert">{error}</p>}
    {!data && !error && <p>Carregando serviços...</p>}
    {data && <>
      {data.demo && <p className="aviso mt-4">Demonstração local · serviços e preços de exemplo.</p>}
      <section><h2>Serviços</h2><ul className="lista">
        {data.services.map(s => <li key={s.id}><span>{s.name} <small>{s.duration_minutes} min</small></span><b>{reais(s.price)}</b></li>)}
      </ul>{!data.services.length && <p>Nenhum serviço cadastrado.</p>}</section>
      <section id="agendar">
        <div className="abas">
          <button className="opcao" aria-pressed={aba === "agendar"} onClick={() => setAba("agendar")}>Agendar</button>
          <button className="opcao" aria-pressed={aba === "meus"} onClick={() => setAba("meus")}>Meus agendamentos</button>
        </div>
        {/* o formulário fica montado para não perder o que foi preenchido */}
        <div hidden={aba !== "agendar"}><Agendamento services={data.services} hours={data.hours} /></div>
        {aba === "meus" && <MeusAgendamentos />}
      </section>
      <section><h2>Funcionamento</h2><ul className="lista">
        {data.hours.map(h => <li key={h.weekday}><span>{diasSemana[h.weekday]}</span><span>
          {h.is_open ? h.opening_time.slice(0,5) + " às " + h.closing_time.slice(0,5) +
            (h.break_start && h.break_end ? " · pausa " + h.break_start.slice(0,5) + " às " + h.break_end.slice(0,5) : "") : "Fechado"}
        </span></li>)}
      </ul></section>
    </>}
    <footer><p>{loja.endereco}</p><p>{loja.telefone}</p>
      {data?.demo && <a className="underline" href="/admin">Painel administrativo de demonstração</a>}
    </footer>
  </main>;
}
