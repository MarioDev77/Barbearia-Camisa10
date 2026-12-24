import type { Metadata } from "next";

export const metadata: Metadata = { manifest: "/admin.webmanifest", appleWebApp: { capable: true, title: "Camisa 10" } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
