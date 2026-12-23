import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const route = path.join("/");
  const allowed = /^(meta|services|business-hours|availability|appointments|appointments\/lookup|appointments\/[0-9a-f-]+\/cancel|admin\/login|admin\/logout|admin\/overview|admin\/export\.json|admin\/appointments\/[0-9a-f-]+\/(status|confirm))$/i;
  if (!allowed.test(route)) return NextResponse.json({ error: "Rota não encontrada." }, { status: 404 });
  const secure = process.env.NODE_ENV === "production";
  const options = { httpOnly: true, secure, sameSite: "strict" as const, path: "/api/admin" };
  if (route === "admin/logout") {
    const out = NextResponse.json({ ok: true });
    out.cookies.set("admin_session", "", { ...options, maxAge: 0 });
    return out;
  }
  const token = request.cookies.get("admin_session")?.value;
  try {
    const base = process.env.BACKEND_URL || "http://127.0.0.1:4318";
    const response = await fetch(base + "/" + route + request.nextUrl.search, {
      method: request.method,
      headers: { "Content-Type": "application/json", ...(token && route.startsWith("admin/") ? { Authorization: "Bearer " + token } : {}) },
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000)
    });
    const data = await response.json();
    if (route === "admin/login" && response.ok) {
      const out = NextResponse.json({ ok: true });
      out.cookies.set("admin_session", data.token, { ...options, maxAge: 8 * 60 * 60 });
      return out;
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Backend indisponível. Tente novamente." }, { status: 503 });
  }
}

export const GET = forward;
export const POST = forward;
