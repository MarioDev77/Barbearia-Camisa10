export const chave = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// "2026-12-25" -> "sexta-feira, 25/12"
export function diaDaSemana(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const nome = new Date(y, m - 1, d, 12).toLocaleDateString("pt-BR", { weekday: "long" });
  return `${nome}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}
