"use client";
import { useState } from "react";
import Aceite from "./Aceite";
import { api } from "@/lib/api";
import { mascararTelefone, telefoneValido } from "@/lib/telefone";

export default function EntrarEspera({ serviceId, data }: { serviceId: string; data: string }) {
  const [nome, setNome] = useState("");
  const [fone, setFone] = useState("");
  const [aceite, setAceite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState("");

  async function entrar() {
    setBusy(true); setErro("");
    try { await api("waitlist", { serviceId, date: data, name: nome, phone: fone, accepted: aceite }); setSalvo(true); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível entrar na lista."); }
    finally { setBusy(false); }
  }

  if (salvo) return <p role="status" className="aviso">Você está na lista de espera. Se surgir uma vaga, a barbearia chama pelo WhatsApp.</p>;
  return <div className="cartao">
    <p>Nenhum horário disponível nesta data. Deixe seu contato para o caso de surgir uma vaga.</p>
    {erro && <p role="alert" className="aviso">{erro}</p>}
    <label className="block">Nome<input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" maxLength={120} /></label>
    <label className="block">Telefone com DDD<input value={fone} onChange={e => setFone(mascararTelefone(e.target.value))} type="tel" autoComplete="tel" placeholder="(75) 99999-9999" /></label>
    <Aceite marcado={aceite} mudar={setAceite} />
    <button type="button" className="btn" disabled={busy || !aceite || nome.trim().length < 2 || !telefoneValido(fone)} onClick={entrar}>{busy ? "Entrando..." : "Entrar na lista de espera"}</button>
    <small>O telefone é guardado criptografado e apagado depois do dia escolhido.</small>
  </div>;
}
