import { NextRequest, NextResponse } from "next/server";

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // chamadas fora do navegador não carregam cookies da vítima
  try { return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); }
  catch { return false; }
}

export async function proxyToBackend(
  request: NextRequest,
  route: string
): Promise<NextResponse> {
  const backendUrl = process.env.BACKEND_URL;
  if (!backendUrl) {
    return NextResponse.json(
      { error: "BACKEND_URL não está configurada no frontend." },
      { status: 503 }
    );
  }

  const secure = process.env.NODE_ENV === "production";
  // __Host- exige Secure, Path=/ e nenhum Domain
  const cookieName = secure ? "__Host-admin_session" : "admin_session";
  const cookieOptions = { httpOnly: true, secure, sameSite: "strict" as const, path: "/" };

  // pedidos que alteram dados só valem se partirem do próprio site
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method) && !sameOrigin(request)) {
    return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
  }

  const token = request.cookies.get(cookieName)?.value;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const csrfToken = request.headers.get("x-csrf-token");
  if (csrfToken && route.startsWith("admin/")) headers.set("x-csrf-token", csrfToken);
  if (token && route.startsWith("admin/")) {
    headers.set("authorization", `Bearer ${token}`);
  }

  // permite ao backend limitar tentativas por visitante, e não pelo IP da Vercel
  const clientIp = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (process.env.PROXY_SECRET && clientIp) {
    headers.set("x-proxy-secret", process.env.PROXY_SECRET);
    headers.set("x-client-ip", clientIp);
  }

  try {
    const url = `${backendUrl.replace(/\/+$/, "")}/${route}${request.nextUrl.search}`;
    const hasBody = !["GET", "HEAD"].includes(request.method);

    const backendResponse = await fetch(url, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    const responseText = await backendResponse.text();
    let data: unknown = null;
    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { error: "O backend retornou uma resposta inválida." };
    }

    if (route === "admin/login" && backendResponse.ok) {
      const tokenValue =
        typeof data === "object" && data !== null && "token" in data
          ? (data as { token?: unknown }).token
          : undefined;

      if (typeof tokenValue !== "string" || !tokenValue) {
        return NextResponse.json(
          { error: "O backend não retornou o token de acesso." },
          { status: 502 }
        );
      }

      const response = NextResponse.json({ ok: true });
      response.cookies.set(cookieName, tokenValue, {
        ...cookieOptions,
        maxAge: 90 * 24 * 60 * 60,
      });
      return response;
    }

    // sair: apaga o cookie só depois de o servidor encerrar a sessão (ou se ela já não existia)
    if (route === "admin/logout" && (backendResponse.ok || backendResponse.status === 401)) {
      const response = NextResponse.json({ ok: true });
      response.cookies.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
      return response;
    }

    return NextResponse.json(data, {
      status: backendResponse.status,
      headers: route.startsWith("admin/") ? { "cache-control": "no-store" } : undefined,
    });
  } catch (error) {
    console.error("[API proxy] Falha ao encaminhar requisição:", error);
    return NextResponse.json(
      { error: "Backend indisponível. Verifique o serviço e tente novamente." },
      { status: 503 }
    );
  }
}
