import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string; acao: string }> }) {
  const { id, acao } = await context.params;
  return proxyToBackend(request, `admin/waitlist/${encodeURIComponent(id)}/${encodeURIComponent(acao)}`);
}
