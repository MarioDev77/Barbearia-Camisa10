import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const route = path.join("/");
  const allowed = /^(meta|services|business-hours|availability|appointments|appointments\/[0-9a-f-]+\/cancel|admin\/overview|admin\/appointments\/[0-9a-f-]+\/status)$/i;
  if (!allowed.test(route)) return NextResponse.json({ error: "Rota não encontrada." }, { status: 404 });
  try {
    const base = process.env.BACKEND_URL || "http://127.0.0.1:4318";
    const response = await fetch(base + "/" + route + request.nextUrl.search, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000)
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ error: "Backend indisponível. Tente novamente." }, { status: 503 });
  }
}

export const GET = forward;
export const POST = forward;
