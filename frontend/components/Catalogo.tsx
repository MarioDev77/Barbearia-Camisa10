"use client";
import { useEffect, useState } from "react";
import Cookies, { BotaoCookies } from "./Cookies";
import Agendamento from "./Agendamento";
import MeusAgendamentos, { salvarCodigo } from "./MeusAgendamentos";
import FotoBarbeiro from "./FotoBarbeiro";
import { api, type Service, type Hours, type Barber, type Product, type Shop } from "@/lib/api";
import { diasSemana, loja } from "@/lib/config";
import { reais } from "@/lib/agenda";

const abas = [["agendar", "Agendar"], ["servicos", "Serviços"], ["produtos", "Produtos"], ["profissionais", "Profissionais"], ["meus", "Meus agendamentos"]] as const;
type Aba = (typeof abas)[number][0];
const curto = (h: string) => h.slice(0, 5);

export default function Catalogo() {
  const [data, setData] = useState<{ services: Service[]; hours: Hours[]; barbers: Barber[]; products: Product[]; shop: Shop | null; demo: boolean }>();
  const [error, setError] = useState("");
  const [aba, setAba] = useState<Aba>("agendar");
  const [hoje, setHoje] = useState<number>();

  useEffect(() => {
    const dia = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short" }).format(new Date());
    setHoje(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(dia));
    Promise.all([api<Service[]>("services"), api<Hours[]>("business-hours"), api<{ demo: boolean }>("meta"), api<Barber[]>("barbers"), api<Product[]>("products").catch(() => [] as Product[]), api<Shop>("shop").catch(() => null)])
      .then(([services, hours, meta, barbers, products, shop]) => setData({ services, hours, barbers, products, shop, demo: meta.demo }))
      .catch(e => setError(e.message));
  }, []);

  // link recebido no WhatsApp (/#ag=código): guarda o agendamento neste aparelho
  useEffect(() => {
    const achado = location.hash.match(/^#ag=([0-9a-f-]{36}(?:,[0-9a-f-]{36})*)$/i);
    if (!achado) return;
    achado[1].split(",").slice(0, 20).forEach(salvarCodigo);
    history.replaceState(null, "", location.pathname);
    setAba("meus");
  }, []);

  function abrir(nova: Aba) {
    setAba(nova);
    document.getElementById("conteudo")?.scrollIntoView({ block: "start" });
  }

  // enquanto carrega (ou se falhar), mostra o que está em lib/config
  const shop = data?.shop;
  const endereco = shop?.address ?? loja.endereco;
  const mapa = shop ? shop.map_url : loja.mapa;
  const telefone = shop?.phone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");

  return <>
    <a className="pular" href="#conteudo">Pular para o agendamento</a>
    <header className="topo"><div className="pagina topo-linha">
      <span className="marca">Camisa 10</span>
      <nav aria-label="Principal">
        <button onClick={() => abrir("servicos")}>Serviços</button>
        <button onClick={() => abrir("produtos")}>Produtos</button>
        <button onClick={() => abrir("profissionais")}>Profissionais</button>
        <button onClick={() => abrir("meus")}>Meus agendamentos</button>
      </nav>
      <button className="btn compacto" onClick={() => abrir("agendar")}>Agendar</button>
    </div></header>

    <main className="pagina grade">
      <div className="heroi">
        <span className="numero" aria-hidden="true">10</span>
        <img src={shop?.logo ?? "/logo.png"} alt="" />
        <h1>Barbearia Camisa&nbsp;10</h1>
        <p>{endereco}</p>
        <button className="btn" onClick={() => abrir("agendar")}>Agendar horário</button>
        <div className="flex flex-wrap justify-center gap-3 mt-3">
          {shop?.phone && <a className="btn vazado compacto" href={`https://wa.me/55${shop.phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          <a className="btn vazado compacto" href={loja.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
        </div>
      </div>

      <div className="principal" id="conteudo">
        <div className="navegacao" role="group" aria-label="Seções">
          {abas.map(([id, nome]) => <button key={id} aria-pressed={aba === id} onClick={() => setAba(id)}>{nome}</button>)}
        </div>
        {error && <p className="aviso" role="alert">{error}</p>}
        {!data && !error && <p>Carregando...</p>}
        {data && <>
          {data.demo && <p className="aviso mb-4">Demonstração local: serviços e preços de exemplo.</p>}
          {/* o formulário fica montado para não perder o que foi preenchido */}
          <div className="conteudo-aba" hidden={aba !== "agendar"}><Agendamento services={data.services} hours={data.hours} barbers={data.barbers} telefone={data.shop?.phone} /></div>
          {aba === "servicos" && <div className="conteudo-aba">
            <ul className="lista">{data.services.map(s => <li key={s.id}>
              <span className="flex items-center gap-4">{s.photo && <img className="foto-item" src={s.photo} alt="" />}
                <span>{s.name}<small className="block">{s.description} {s.duration_minutes} min</small></span></span><b>{reais(s.price)}</b>
            </li>)}</ul>
            {!data.services.length && <p>Nenhum serviço cadastrado.</p>}
          </div>}
          {aba === "produtos" && <div className="conteudo-aba">
            <ul className="lista">{data.products.map(p => <li key={p.id} className="items-center">
              <span className="flex items-center gap-4">{p.photo && <img className="foto-item" src={p.photo} alt="" />}
                <span>{p.name}<small className="block">{p.type}</small></span></span><b>{reais(p.price)}</b>
            </li>)}</ul>
            {!data.products.length && <p>Nenhum produto cadastrado.</p>}
          </div>}
          {aba === "profissionais" && <div className="conteudo-aba">
            <ul className="lista">{data.barbers.map(b => <li key={b.id} className="items-center">
              <span className="flex items-center gap-4"><FotoBarbeiro barbeiro={b} />{b.name}</span>
              <button className="btn compacto" onClick={() => abrir("agendar")}>Agendar</button>
            </li>)}</ul>
          </div>}
          {aba === "meus" && <div className="conteudo-aba"><MeusAgendamentos /></div>}
        </>}
      </div>

      <aside className="lateral">
        {shop?.about && <section>
          <h2>Quem somos</h2>
          <p className="whitespace-pre-line">{shop.about}</p>
        </section>}
        <section>
          <h2>Localização</h2>
          <p>{endereco}</p>
          {telefone && <p><a className="underline" href={"tel:+55" + shop!.phone}>{telefone}</a></p>}
          {mapa && <a className="btn vazado compacto mt-3" href={mapa} target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a>}
        </section>
        {data && <section>
          <h2>Horário de funcionamento</h2>
          <ul className="horarios">{data.hours.map(h => <li key={h.weekday} aria-current={h.weekday === hoje ? "date" : undefined}>
            <span>{diasSemana[h.weekday]}</span>
            <span>{!h.is_open ? "Fechado" : h.break_start && h.break_end
              ? <>{curto(h.opening_time)} - {curto(h.break_start)}<br />{curto(h.break_end)} - {curto(h.closing_time)}</>
              : `${curto(h.opening_time)} - ${curto(h.closing_time)}`}</span>
          </li>)}</ul>
        </section>}
        {data?.demo && <a className="underline" href="/admin">Painel administrativo de demonstração</a>}
      </aside>
    </main>
    <footer className="pagina rodape">
      <a href="/privacidade">Privacidade</a><a href="/termos">Termos, cancelamento e reembolso</a><a href="/cookies">Cookies</a>
      <BotaoCookies />
      {[loja.razaoSocial, loja.cnpj && "CNPJ " + loja.cnpj, loja.email].filter(Boolean).map(t => <span key={String(t)}>{t}</span>)}
    </footer>
    <Cookies />
  </>;
}
