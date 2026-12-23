import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return proxyToBackend(request, "admin/services");
}

export async function POST(request: NextRequest) {
  return proxyToBackend(request, "admin/services");
}
