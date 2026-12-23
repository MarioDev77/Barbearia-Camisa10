"use client";
import { useState } from "react";
import { chave } from "@/lib/agenda";

type Props = { dias: Date[]; diasAbertos: number[]; valor?: Date; aoEscolher: (d: Date) => void };

export default function Calendario({ dias, diasAbertos, valor, aoEscolher }: Props) {
  const [aberto, setAberto] = useState(false);
  const [avanco, setAvanco] = useState(0);
  if (!dias.length) return null;

  const mes = new Date(dias[0].getFullYear(), dias[0].getMonth() + avanco, 1, 12);
  const ultimo = dias[dias.length - 1];
  const temProximo = new Date(mes.getFullYear(), mes.getMonth() + 1, 1) <= ultimo;
  const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const liberados = new Set(dias.filter((d) => diasAbertos.includes(d.getDay())).map(chave));

  return (
    <div>
      <button type="button" className="opcao campo-data" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="1" /><path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        {valor ? valor.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }) : "Selecionar data"}
      </button>

      <div className={aberto ? "gaveta aberta" : "gaveta"} inert={!aberto}>
        <div>
          <div className="calendario">
            <div className="flex items-center justify-between">
              <button type="button" className="opcao" aria-label="Mês anterior" disabled={avanco === 0} onClick={() => setAvanco(avanco - 1)}>‹</button>
              <b>{mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</b>
              <button type="button" className="opcao" aria-label="Próximo mês" disabled={!temProximo} onClick={() => setAvanco(avanco + 1)}>›</button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {["D", "S", "T", "Q", "Q", "S", "S"].map((l, i) => <small key={i}>{l}</small>)}
              {Array.from({ length: mes.getDay() }, (_, i) => <span key={"v" + i} />)}
              {Array.from({ length: total }, (_, i) => {
                const d = new Date(mes.getFullYear(), mes.getMonth(), i + 1, 12);
                return (
                  <button type="button" key={i} className="opcao dia" disabled={!liberados.has(chave(d))}
                    aria-pressed={!!valor && chave(valor) === chave(d)}
                    onClick={() => { aoEscolher(d); setAberto(false); }}>
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
