import { NextRequest, NextResponse } from "next/server";
import { COOKIE, DIAS, VERSAO } from "@/lib/consentimento";

// Gravado pelo servidor: o Safari encurta para 7 dias os cookies criados por JavaScript.
export async function POST(request: NextRequest) {
  const corpo = await request.json().catch(() => null);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      typeof corpo?.analiticos !== "boolean" || typeof corpo?.marketing !== "boolean") {
    return NextResponse.json({ error: "Preferências inválidas." }, { status: 400 });
  }
  const valor = { v: VERSAO, data: new Date().toISOString(), analiticos: corpo.analiticos, marketing: corpo.marketing };
  const resposta = NextResponse.json(valor);
  // sem HttpOnly de propósito: o site precisa ler a escolha; não há dado pessoal
  resposta.cookies.set(COOKIE, JSON.stringify(valor), {
    path: "/", maxAge: DIAS * 24 * 60 * 60, sameSite: "lax", secure: process.env.NODE_ENV === "production"
  });
  return resposta;
}
