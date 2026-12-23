# Correção v3 — rotas API explícitas

## Problema
1. Catch-all `[...caminho]` / `[...path]` quebrava o typecheck ou não entrava no deploy (404 em `/api/*`).
2. Pastas com `[...]` às vezes não sobem certo no Git/Windows.

## Solução
Rotas **explícitas**, sem catch-all:

```
app/api/meta/route.ts
app/api/services/route.ts
app/api/business-hours/route.ts
app/api/availability/route.ts
app/api/appointments/route.ts
app/api/appointments/lookup/route.ts
app/api/appointments/[id]/cancel/route.ts
app/api/admin/login/route.ts
app/api/admin/logout/route.ts
app/api/admin/overview/route.ts
app/api/admin/appointments/[id]/status/route.ts
app/api/admin/appointments/[id]/confirm/route.ts
```

Lógica compartilhada em `lib/proxy.ts`.

## Como aplicar (obrigatório)

**Apague a pasta api antiga por completo** antes de copiar:

```bash
rm -rf frontend/app/api
```

Windows PowerShell:
```powershell
Remove-Item -Recurse -Force "frontend\app\api"
```

Depois descompacte este zip (ou copie `frontend/app/api` + `frontend/lib/proxy.ts`).

Confira:
```bash
ls frontend/app/api/services/
# route.ts
```

**NÃO** pode existir pasta `[...caminho]` nem `[...path]`.

## Vercel
- Root Directory: `frontend`
- Environment Variable: `BACKEND_URL` = URL pública do backend (Railway etc.)
  Exemplo: `https://barbearia-camisa10-backend.up.railway.app`

Sem `BACKEND_URL`, as rotas respondem 503 (JSON), não 404.
