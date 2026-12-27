export type Product = { id: string; name: string; type: string; price: number; photo: string | null; active?: boolean };
export type Shop = { phone: string; address: string; map_url: string; about: string; logo: string | null };
export type Service = { id: string; name: string; description: string; price: number; photo?: string | null; duration_minutes: number };
export type Hours = { weekday: number; opening_time: string; closing_time: string; break_start: string | null; break_end: string | null; is_open: boolean };
export type Barber = { id: string; name: string; photo: string | null; active: boolean; work_days: number[]; work_start: string | null; work_end: string | null };
export type Booking = { id: string; service_name: string; appointment_date: string; start_time: string; total_price: string; duration_minutes: number };

// Token CSRF fica só na memória da página. Uma única busca por vez.
let csrf: Promise<string> | null = null;

async function request(path: string, body?: unknown, headers: Record<string, string> = {}) {
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "include",
    cache: "no-store"
  });
  return { response, data: await response.json() };
}

function csrfToken() {
  return csrf ??= request("admin/csrf").then(({ response, data }) => {
    if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
    return data.csrfToken as string;
  }).catch(error => { csrf = null; throw error; });
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const protegido = body !== undefined && path.startsWith("admin/") && path !== "admin/login";
  const send = async () => {
    if (!protegido) return request(path, body);
    const atual = csrfToken();
    const result = await request(path, body, { "X-CSRF-Token": await atual });
    return { ...result, atual };
  };
  let result: Awaited<ReturnType<typeof send>> = await send();
  // token antigo (ex.: entrou de novo em outra aba): busca outro e repete uma vez
  if (result.response.status === 403 && result.data.code === "csrf") {
    if ("atual" in result && csrf === result.atual) csrf = null;
    result = await send();
  }
  if (path === "admin/login" || path === "admin/logout" || result.response.status === 401) csrf = null;
  if (!result.response.ok) throw new Error(result.data.error || "Não foi possível concluir a operação.");
  return result.data as T;
}
