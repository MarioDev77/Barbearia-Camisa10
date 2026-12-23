"use client";
import { useEffect, useState } from "react";
import FotoBarbeiro from "./FotoBarbeiro";
import { api, type Barber, type Service, type Hours } from "@/lib/api";
import { diasSemana } from "@/lib/config";

type Props = { aba: "barbeiros" | "servicos" | "funcionamento"; falhar: (e: unknown) => void };
type Servico = Service & { active: boolean };
const ordem = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo

// recorta no centro e reduz a foto antes de enviar
async function reduzir(arquivo: File) {
  const imagem = await createImageBitmap(arquivo);
  const lado = Math.min(imagem.width, imagem.height);
  const tela = document.createElement("canvas");
  tela.width = tela.height = 400;
  tela.getContext("2d")!.drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, 400, 400);
  return tela.toDataURL("image/jpeg", 0.82);
}

function useSalvar(falhar: (e: unknown) => void) {
  const [estado, setEstado] = useState("");
  return [estado, async (acao: () => Promise<unknown>) => {
    setEstado("Salvando...");
    try { await acao(); setEstado("Salvo."); }
    catch (e) { setEstado(e instanceof Error ? e.message : "Não foi possível salvar."); falhar(e); }
  }] as const;
}

function CartaoBarbeiro({ inicial, falhar, depois }: { inicial: Barber; falhar: Props["falhar"]; depois: () => unknown }) {
  const [b, setB] = useState(inicial);
  const [estado, salvar] = useSalvar(falhar);
  const mudar = (parte: Partial<Barber>) => setB(v => ({ ...v, ...parte }));
  return <form className="cartao" onSubmit={e => { e.preventDefault(); salvar(async () => {
    await api("admin/barbers" + (b.id ? "/" + b.id : ""), b); await depois();
  }); }}>
    <div className="flex items-center gap-4">
      <FotoBarbeiro barbeiro={b} />
      <label className="flex-1">Foto<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => {
        const arquivo = e.target.files?.[0];
        if (arquivo) try { mudar({ photo: await reduzir(arquivo) }); } catch { falhar(new Error("Não foi possível ler essa imagem.")); }
      }} /></label>
    </div>
    <label>Nome<input required minLength={2} maxLength={80} value={b.name} onChange={e => mudar({ name: e.target.value })} /></label>
    <fieldset><p>Dias em que trabalha</p><div className="flex flex-wrap gap-3 pt-2">{ordem.map(d => <label key={d} className="marcar">
      <input type="checkbox" checked={b.work_days.includes(d)} onChange={e => mudar({ work_days: e.target.checked ? [...b.work_days, d] : b.work_days.filter(x => x !== d) })} />
      {diasSemana[d].slice(0, 3)}</label>)}</div></fieldset>
    <div className="campos">
      <label>Entrada<input type="time" value={b.work_start ?? ""} onChange={e => mudar({ work_start: e.target.value || null })} /></label>
      <label>Saída<input type="time" value={b.work_end ?? ""} onChange={e => mudar({ work_end: e.target.value || null })} /></label>
    </div>
    <small>Deixe entrada e saída em branco para seguir o horário da barbearia.</small>
    <label className="marcar"><input type="checkbox" checked={b.active} onChange={e => mudar({ active: e.target.checked })} />Aparece no site</label>
    <button className="btn">{b.id ? "Salvar barbeiro" : "Cadastrar barbeiro"}</button>
    {estado && <p role="status">{estado}</p>}
  </form>;
}

function CartaoServico({ inicial, falhar, depois }: { inicial: Servico; falhar: Props["falhar"]; depois: () => unknown }) {
  const [s, setS] = useState({ ...inicial, price: inicial.id ? String(inicial.price) : "", duration_minutes: String(inicial.duration_minutes) });
  const [estado, salvar] = useSalvar(falhar);
  return <form className="cartao" onSubmit={e => { e.preventDefault(); salvar(async () => {
    await api("admin/services" + (s.id ? "/" + s.id : ""), { ...s, price: Number(s.price), duration_minutes: Number(s.duration_minutes) }); await depois();
  }); }}>
    <label>Nome<input required minLength={2} maxLength={120} value={s.name} onChange={e => setS({ ...s, name: e.target.value })} /></label>
    <label>Descrição<input maxLength={300} value={s.description} onChange={e => setS({ ...s, description: e.target.value })} /></label>
    <div className="campos">
      <label>Valor (R$)<input required type="number" min="0" step="0.01" value={s.price} onChange={e => setS({ ...s, price: e.target.value })} /></label>
      <label>Duração (min)<input required type="number" min="5" max="720" value={s.duration_minutes} onChange={e => setS({ ...s, duration_minutes: e.target.value })} /></label>
    </div>
    <label className="marcar"><input type="checkbox" checked={s.active} onChange={e => setS({ ...s, active: e.target.checked })} />Aparece no site</label>
    <button className="btn">{s.id ? "Salvar serviço" : "Cadastrar serviço"}</button>
    {estado && <p role="status">{estado}</p>}
  </form>;
}

function Funcionamento({ falhar }: { falhar: Props["falhar"] }) {
  const [dias, setDias] = useState<Hours[]>();
  const [estado, salvar] = useSalvar(falhar);
  useEffect(() => {
    api<Hours[]>("business-hours").then(lista => setDias(ordem.map(weekday => {
      const h = lista.find(x => x.weekday === weekday);
      return { weekday, is_open: h?.is_open ?? false, opening_time: h?.opening_time.slice(0, 5) ?? "09:00", closing_time: h?.closing_time.slice(0, 5) ?? "19:00",
        break_start: h?.break_start?.slice(0, 5) ?? null, break_end: h?.break_end?.slice(0, 5) ?? null };
    }))).catch(falhar);
  }, []);
  if (!dias) return <p>Carregando...</p>;
  const mudar = (weekday: number, parte: Partial<Hours>) => setDias(dias.map(d => d.weekday === weekday ? { ...d, ...parte } : d));
  return <form className="grid gap-3" onSubmit={e => { e.preventDefault(); salvar(() => api("admin/hours", { days: dias })); }}>
    {dias.map(d => <div key={d.weekday} className="cartao">
      <label className="marcar"><input type="checkbox" checked={d.is_open} onChange={e => mudar(d.weekday, { is_open: e.target.checked })} />
        <b>{diasSemana[d.weekday]}</b><small>{d.is_open ? "Aberto" : "Fechado"}</small></label>
      {d.is_open && <div className="campos">
        <label>Abre<input required type="time" value={d.opening_time} onChange={e => mudar(d.weekday, { opening_time: e.target.value })} /></label>
        <label>Início da pausa<input type="time" value={d.break_start ?? ""} onChange={e => mudar(d.weekday, { break_start: e.target.value || null })} /></label>
        <label>Fim da pausa<input type="time" value={d.break_end ?? ""} onChange={e => mudar(d.weekday, { break_end: e.target.value || null })} /></label>
        <label>Fecha<input required type="time" value={d.closing_time} onChange={e => mudar(d.weekday, { closing_time: e.target.value })} /></label>
      </div>}
    </div>)}
    <button className="btn">Salvar funcionamento</button>
    {estado && <p role="status">{estado}</p>}
  </form>;
}

export default function Ajustes({ aba, falhar }: Props) {
  const [lista, setLista] = useState<any[]>();
  const [versao, setVersao] = useState(0);
  const rota = aba === "barbeiros" ? "admin/barbers" : "admin/services";
  const carregar = async () => { setLista(await api<any[]>(rota)); };
  useEffect(() => { if (aba !== "funcionamento") carregar().catch(falhar); }, []);

  if (aba === "funcionamento") return <Funcionamento falhar={falhar} />;
  if (!lista) return <p>Carregando...</p>;
  const depoisDeCriar = async () => { await carregar(); setVersao(v => v + 1); }; // limpa o formulário

  return <div className="grid gap-3">
    {aba === "barbeiros" ? <>
      {lista.map(b => <CartaoBarbeiro key={b.id} inicial={b} falhar={falhar} depois={carregar} />)}
      <h2>Novo barbeiro</h2>
      <CartaoBarbeiro key={"novo" + versao} falhar={falhar} depois={depoisDeCriar}
        inicial={{ id: "", name: "", photo: null, active: true, work_days: [0, 1, 2, 3, 4, 5, 6], work_start: null, work_end: null }} />
    </> : <>
      {lista.map(s => <CartaoServico key={s.id} inicial={s} falhar={falhar} depois={carregar} />)}
      <h2>Novo serviço</h2>
      <CartaoServico key={"novo" + versao} falhar={falhar} depois={depoisDeCriar}
        inicial={{ id: "", name: "", description: "", price: 0, duration_minutes: 30, active: true }} />
    </>}
  </div>;
}
