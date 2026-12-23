import Catalogo from "@/components/Catalogo";
import { loja } from "@/lib/config";

export default function Home() {
  return <>
    <header className="campo"><div className="wrap">
      <img className="logo" src="/logo.png" alt={"Barbearia " + loja.nome} />
      <h1 className="sr-only">Barbearia {loja.nome}: agende seu horário</h1>
      <a href="#agendar" className="btn">Agendar horário</a>
    </div></header>
    <Catalogo />
  </>;
}
