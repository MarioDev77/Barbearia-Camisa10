import { funcionamento } from "./config";

export type Reserva = { data: string; inicio: number; fim: number };

const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
export const hora = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const chave = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Só para a interface. O servidor precisa repetir essa validação.
export function horariosLivres(dia: Date, duracao: number, reservas: Reserva[], agora = new Date()) {
  const f = funcionamento[dia.getDay()];
  if (!f) return [];
  const data = chave(dia);
  const ocupados = reservas.filter((r) => r.data === data).map((r) => [r.inicio, r.fim]);
  if (f.pausa) ocupados.push([min(f.pausa[0]), min(f.pausa[1])]);
  const limite = data === chave(agora) ? agora.getHours() * 60 + agora.getMinutes() : -1;
  const livres: number[] = [];
  for (let t = min(f.abre); t + duracao <= min(f.fecha); t += 30) {
    if (t > limite && !ocupados.some(([i, fim]) => t < fim && t + duracao > i)) livres.push(t);
  }
  return livres;
}

// "2026-12-25" -> "sexta-feira, 25/12"
export function diaDaSemana(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const nome = new Date(y, m - 1, d, 12).toLocaleDateString("pt-BR", { weekday: "long" });
  return `${nome}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}
