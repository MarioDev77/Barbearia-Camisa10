import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/proxy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  return proxyToBackend(request, "appointments/lookup");
}

export async function POST(request: NextRequest) {
  return proxyToBackend(request, "appointments/lookup");
}

export async function PUT(request: NextRequest) {
  return proxyToBackend(request, "appointments/lookup");
}

export async function PATCH(request: NextRequest) {
  return proxyToBackend(request, "appointments/lookup");
}

export async function DELETE(request: NextRequest) {
  return proxyToBackend(request, "appointments/lookup");
}
