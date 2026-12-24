import { NextRequest, NextResponse } from "next/server";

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
  const cookieOptions = {
    httpOnly: true,
    secure,
    sameSite: "strict" as const,
    path: "/api/admin",
  };

  if (route === "admin/logout" && request.method === "POST") {
    const response = NextResponse.json({ ok: true });
    response.cookies.set("admin_session", "", { ...cookieOptions, maxAge: 0 });
    return response;
  }

  const token = request.cookies.get("admin_session")?.value;
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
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
      response.cookies.set("admin_session", tokenValue, {
        ...cookieOptions,
        maxAge: 90 * 24 * 60 * 60,
      });
      return response;
    }

    return NextResponse.json(data, { status: backendResponse.status });
  } catch (error) {
    console.error("[API proxy] Falha ao encaminhar requisição:", error);
    return NextResponse.json(
      { error: "Backend indisponível. Verifique o serviço e tente novamente." },
      { status: 503 }
    );
  }
}
