"use client";
import { useEffect, useLayoutEffect, useRef } from "react";

type Props<T extends string> = { abas: readonly (readonly [T, string])[]; ativa: T; mudar: (aba: T) => void };

const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Menu sem barra de rolagem: no celular usa a rolagem nativa do dedo;
   no mouse dá para arrastar (com inércia e elástico nas pontas) ou usar a rodinha. */
export default function AbasAdmin<T extends string>({ abas, ativa, mudar }: Props<T>) {
  const caixa = useRef<HTMLElement>(null);
  const trilho = useRef<HTMLDivElement>(null);
  const risco = useRef<HTMLSpanElement>(null);
  const arraste = useRef({ preso: false, moveu: false, x: 0, inicio: 0, ultimoX: 0, ultimoT: 0, v: 0, quadro: 0 });
  const anterior = useRef<number | null>(null);

  const botao = () => trilho.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
  const parar = () => cancelAnimationFrame(arraste.current.quadro);

  // leva o risco dourado até a aba; a borda da frente sai primeiro, por isso ele "estica"
  function marcar(animar: boolean) {
    const b = botao(), r = risco.current, t = trilho.current;
    if (!b || !r || !t) return;
    const praDireita = anterior.current === null || b.offsetLeft >= anterior.current;
    anterior.current = b.offsetLeft;
    const rapido = ".32s cubic-bezier(.3,.7,.2,1)", lento = ".55s cubic-bezier(.55,0,.15,1.15) .05s";
    r.style.transition = animar && !calmo() ? `left ${praDireita ? lento : rapido}, right ${praDireita ? rapido : lento}` : "none";
    r.style.left = b.offsetLeft + "px";
    r.style.right = t.offsetWidth - b.offsetLeft - b.offsetWidth + "px";
  }

  // esmaece só o lado onde ainda há abas escondidas
  function bordas() {
    const c = caixa.current;
    if (!c) return;
    c.classList.toggle("tem-antes", c.scrollLeft > 2);
    c.classList.toggle("tem-depois", c.scrollLeft + c.clientWidth < c.scrollWidth - 2);
  }

  useLayoutEffect(() => {
    const primeira = anterior.current === null;
    marcar(!primeira);
    const c = caixa.current, b = botao();
    if (c && b) {
      parar();
      c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: primeira || calmo() ? "auto" : "smooth" });
    }
    bordas();
  }, [ativa]);

  useEffect(() => {
    const c = caixa.current!, t = trilho.current!;
    let largura = "";
    const observar = new ResizeObserver(() => {
      const nova = c.clientWidth + "/" + t.offsetWidth;
      if (nova !== largura) { largura = nova; marcar(false); bordas(); }
    });
    observar.observe(c);
    observar.observe(t);
    const rodinha = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = c.scrollWidth - c.clientWidth;
      // nas pontas, devolve a rodinha para a página
      if (e.deltaY < 0 ? c.scrollLeft <= 0 : c.scrollLeft >= max - 1) return;
      e.preventDefault();
      parar();
      c.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    };
    c.addEventListener("wheel", rodinha, { passive: false });
    return () => { observar.disconnect(); c.removeEventListener("wheel", rodinha); parar(); };
  }, []);

  function pegar(e: React.PointerEvent) {
    parar();
    const a = arraste.current;
    a.moveu = false;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    Object.assign(a, { preso: true, x: e.clientX, ultimoX: e.clientX, inicio: caixa.current!.scrollLeft, ultimoT: e.timeStamp, v: 0 });
  }

  function arrastar(e: React.PointerEvent) {
    const a = arraste.current, c = caixa.current!, t = trilho.current!;
    if (!a.preso) return;
    if (!(e.buttons & 1)) return soltar(e);
    const andou = e.clientX - a.x;
    if (!a.moveu) {
      if (Math.abs(andou) < 5) return; // até aqui ainda é um clique
      a.moveu = true;
      c.setPointerCapture(e.pointerId);
      c.classList.add("arrastando");
    }
    const alvo = a.inicio - andou, max = c.scrollWidth - c.clientWidth;
    c.scrollLeft = alvo;
    const sobra = alvo < 0 ? -alvo : alvo > max ? max - alvo : 0;
    t.style.transform = sobra && !calmo() ? `translateX(${Math.sign(sobra) * Math.min(48, Math.abs(sobra) * .3)}px)` : "";
    a.v = (a.ultimoX - e.clientX) / Math.max(1, e.timeStamp - a.ultimoT);
    a.ultimoX = e.clientX;
    a.ultimoT = e.timeStamp;
  }

  function soltar(e: React.PointerEvent) {
    const a = arraste.current, c = caixa.current!;
    if (!a.preso) return;
    a.preso = false;
    c.classList.remove("arrastando");
    trilho.current!.style.transform = "";
    // inércia, só se o mouse ainda estava em movimento ao soltar
    if (!a.moveu || calmo() || e.timeStamp - a.ultimoT > 80) return;
    let v = Math.max(-3, Math.min(3, a.v)), pos = c.scrollLeft, antes = performance.now();
    const deslizar = (agora: number) => {
      const dt = Math.min(32, agora - antes);
      antes = agora;
      pos += v * dt;
      c.scrollLeft = pos;
      v *= Math.pow(.95, dt / 16);
      if (Math.abs(v) > .02 && pos > 0 && pos < c.scrollWidth - c.clientWidth) a.quadro = requestAnimationFrame(deslizar);
    };
    a.quadro = requestAnimationFrame(deslizar);
  }

  return <div className="admin-tabs">
    <nav ref={caixa} className="admin-tabs-caixa" aria-label="Seções do painel" onScroll={bordas}
      onPointerDown={pegar} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}
      onClickCapture={e => { if (arraste.current.moveu && e.detail) { e.preventDefault(); e.stopPropagation(); } }}
      onDragStart={e => e.preventDefault()}>
      <div ref={trilho} className="admin-tabs-trilho">
        {abas.map(([id, nome]) => <button key={id} type="button" aria-pressed={ativa === id} onClick={() => mudar(id)}>{nome}</button>)}
        <span ref={risco} className="admin-tabs-risco" aria-hidden="true" />
      </div>
    </nav>
  </div>;
}
