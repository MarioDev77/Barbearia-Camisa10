export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function bookingInput(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const phone = typeof data.phone === "string" ? data.phone.replace(/\D/g, "") : "";
  if (name.length < 2 || name.length > 120 || !/^\d{10,11}$/.test(phone) ||
      !validId(data.serviceId) || !validDate(data.date) ||
      typeof data.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) return null;
  return { name, phone, serviceId: data.serviceId, date: data.date, time: data.time };
}
