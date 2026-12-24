export type Product = { id: string; name: string; type: string; price: number; photo: string | null; active?: boolean };
export type Shop = { phone: string; address: string; map_url: string; about: string; logo: string | null };
export type Service = { id: string; name: string; description: string; price: number; photo?: string | null; duration_minutes: number };
export type Hours = { weekday: number; opening_time: string; closing_time: string; break_start: string | null; break_end: string | null; is_open: boolean };
export type Barber = { id: string; name: string; photo: string | null; active: boolean; work_days: number[]; work_start: string | null; work_end: string | null };
export type Booking = { id: string; service_name: string; appointment_date: string; start_time: string; total_price: string; duration_minutes: number };

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store"
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data as T;
}
