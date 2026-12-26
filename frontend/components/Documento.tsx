import Cookies, { BotaoCookies } from "./Cookies";
import { loja } from "@/lib/config";

export default function Documento({ titulo, secoes }: { titulo: string; secoes: [string, string][] }) {
  return <main className="documento">
    <p><a href="/">Voltar ao agendamento</a></p>
    <h1>{titulo}</h1>
    <p>Barbearia Camisa 10, {loja.endereco}. Atualizado em dezembro de 2026.</p>
    {secoes.map(([t, p]) => <section key={t}><h2>{t}</h2><p>{p}</p></section>)}
    <p><BotaoCookies /></p>
    <Cookies />
  </main>;
}
