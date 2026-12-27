import { NextRequest, NextResponse } from "next/server";

// O painel só abre em /<ADMIN_PATH>. Em produção, /admin responde 404.
export function middleware(request: NextRequest) {
  const secret = process.env.ADMIN_PATH?.replace(/^\/+|\/+$/g, "");
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  const headers = new Headers(request.headers);
  headers.delete("x-painel");

  // nonce novo a cada página: só os scripts do próprio site rodam
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : "";
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const secured = (response: NextResponse) => { response.headers.set("Content-Security-Policy", csp); return response; };

  if (secret && path === `/${secret}/app.webmanifest`) {
    return NextResponse.json({
      name: "Camisa 10 Painel", short_name: "Camisa 10", start_url: `/${secret}`, scope: "/", display: "standalone",
      background_color: "#000000", theme_color: "#000000",
      icons: [192, 512].map(n => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" }))
    }, { headers: { "content-type": "application/manifest+json" } });
  }
  if (secret && path === `/${secret}`) {
    headers.set("x-painel", secret);
    const response = secured(NextResponse.rewrite(new URL("/admin", request.url), { request: { headers } }));
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  const lower = path.toLowerCase();
  if ((lower === "/admin" || lower.startsWith("/admin/")) && process.env.NODE_ENV === "production") {
    return secured(NextResponse.rewrite(new URL("/_nao-existe", request.url), { request: { headers } }));
  }
  return secured(NextResponse.next({ request: { headers } }));
}

export const config = { matcher: ["/((?!api/|_next/).*)"] };
