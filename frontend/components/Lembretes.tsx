"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { diaDaSemana } from "@/lib/agenda";

type Item = { id: string; name: string; phone: string | null; service: string; date: string; time: string; status: string; reminded: boolean };

export default function Lembretes({ falhar }: { falhar: (e: unknown) => void }) {
  const [dados, setDados] = useState<{ today: string; appointments: Item[] }>();
  const [dia, setDia] = useState(1);
  const carregar = async () => setDados(await api<{ today: string; appointments: Item[] }>("admin/overview"));
  useEffect(() => { carregar().catch(falhar); }, []);
  if (!dados) return <p>Carregando...</p>;

  const alvo = new Date(dados.today + "T12:00:00Z");
  alvo.setUTCDate(alvo.getUTCDate() + dia);
  const data = alvo.toISOString().slice(0, 10);
  const lista = dados.appointments.filter(a => a.date === data && a.status === "confirmed");
  const link = (a: Item) => `https://wa.me/55${a.phone}?text=` + encodeURIComponent(
    `Olá, ${a.name}! Aqui é da Barbearia Camisa 10. Lembrando do seu horário de ${a.service} ${diaDaSemana(a.date)} às ${a.time.slice(0, 5)}. Para ver, remarcar ou cancelar: ${location.origin}/#ag=${a.id}`);

  return <div className="grid gap-3">
    <div className="flex gap-2">{["Hoje", "Amanhã"].map((l, i) => <button key={l} className="opcao" aria-pressed={dia === i} onClick={() => setDia(i)}>{l}</button>)}</div>
    <p>{diaDaSemana(data)}: {lista.filter(a => !a.reminded).length} sem lembrete.</p>
    <ul className="lista">{lista.map(a => <li key={a.id} className="items-center">
      <span>{a.time.slice(0, 5)} · {a.name}<small className="block">{a.service}{a.reminded && " · lembrete enviado"}</small></span>
      {a.phone ? <a className="btn compacto" target="_blank" rel="noopener noreferrer" href={link(a)}
        onClick={() => { api(`admin/appointments/${a.id}/reminded`, {}).then(carregar).catch(falhar); }}>{a.reminded ? "Reenviar" : "Lembrar"}</a> : <small>Sem telefone</small>}
    </li>)}</ul>
  </div>;
}
