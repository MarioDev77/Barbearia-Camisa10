const painel = new URL(self.location).searchParams.get("painel") || "/";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", event => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || "Camisa 10", {
    body: data.body, icon: "/icon-192.png", data,
    tag: data.id ? data.kind + data.id : undefined,
    requireInteraction: true, vibrate: [200, 100, 200],
    actions: data.kind === "novo" || data.kind === "remarcado" ? [{ action: "confirmar", title: "Confirmar" }] : []
  }));
});

async function abrir(data) {
  const url = new URL(painel, self.location.origin);
  if (data.id) { url.searchParams.set("ag", data.id); url.searchParams.set("data", data.date); }
  const [janela] = (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))
    .filter(c => new URL(c.url).pathname === painel);
  if (janela) {
    try { await janela.navigate(url.href); return janela.focus(); } catch {}
  }
  return self.clients.openWindow(url.href);
}

async function confirmar(data) {
  try {
    const response = await fetch(`/api/admin/appointments/${data.id}/confirm`, {
      method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}"
    });
    if (!response.ok) return abrir(data);
    return self.registration.showNotification("Horário confirmado", { body: data.body, icon: "/icon-192.png" });
  } catch {
    return abrir(data);
  }
}

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const data = event.notification.data || {};
  event.waitUntil(event.action === "confirmar" ? confirmar(data) : abrir(data));
});
