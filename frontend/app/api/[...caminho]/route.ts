/** FIX-BUILD-VERCEL: catch-all vazio [...path] removido — não recriar essa pasta */
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ caminho: string[] }>;
};

const ALLOWED_ROUTES =
  /^(meta|services|business-hours|availability|appointments|appointments\/lookup|appointments\/[0-9a-f-]+\/cancel|admin\/login|admin\/logout|admin\/overview|admin\/appointments\/[0-9a-f-]+\/(status|confirm))$/i;

async function forward(request: NextRequest, context: RouteContext) {
  const { caminho } = await context.params;
  const route = caminho.join("/");

  if (!ALLOWED_ROUTES.test(route)) {
    return NextResponse.json(
      { error: "Rota não encontrada." },
      { status: 404 }
    );
  }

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
    response.cookies.set("admin_session", "", {
      ...cookieOptions,
      maxAge: 0,
    });
    return response;
  }

  const token = request.cookies.get("admin_session")?.value;
  const headers = new Headers();

  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  if (token && route.startsWith("admin/")) {
    headers.set("authorization", `Bearer ${token}`);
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
        maxAge: 8 * 60 * 60,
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

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
