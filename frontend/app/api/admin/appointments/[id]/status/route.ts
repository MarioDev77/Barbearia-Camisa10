import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  const { id } = await context.params;
  return proxyToBackend(request, `admin/appointments/${encodeURIComponent(id)}/status`);
}

export async function PATCH(request: NextRequest, context: Ctx) {
  const { id } = await context.params;
  return proxyToBackend(request, `admin/appointments/${encodeURIComponent(id)}/status`);
}

export async function PUT(request: NextRequest, context: Ctx) {
  const { id } = await context.params;
  return proxyToBackend(request, `admin/appointments/${encodeURIComponent(id)}/status`);
}
