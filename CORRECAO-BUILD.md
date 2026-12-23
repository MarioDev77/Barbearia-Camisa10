# Correção do build na Vercel (v2)

## Causas do erro
1. Pasta `app/api/[...path]/route.ts` **vazia** (0 bytes) → "não é um módulo"
2. Catch-all com nome `[...caminho]` + exports via `export const GET = forward` gerando falha na checagem de tipos do Next 15

## O que este zip corrige
- Remove qualquer `[...caminho]` e `[...path]` antigo
- Cria **uma** rota válida: `frontend/app/api/[...path]/route.ts`
- Handlers explícitos: `export async function GET/POST/PUT/PATCH/DELETE`
- `tsconfig.json` com `moduleDetection: "force"`

## ATENÇÃO: não descompacte por cima
Zip **não apaga** pastas antigas. Se a pasta `[...caminho]` ou um `[...path]` vazio ainda existir no disco, o build continua quebrando.

### Faça assim
1. Apague a pasta `frontend/app/api` inteira no projeto local
2. Descompacte este zip (ou copie só a pasta api nova)
3. Confirme:

```bash
ls frontend/app/api/
# deve mostrar SOMENTE: [...path]
ls frontend/app/api/[...path]/
# deve mostrar: route.ts (com conteúdo, ~4KB)
```

### Windows PowerShell
```powershell
Remove-Item -Recurse -Force "frontend\app\api"
# depois descompacte de novo ou copie a pasta api deste zip
```

## Vercel
- Root Directory: `frontend`
- Env var: `BACKEND_URL` = URL do backend (ex: https://seu-backend.railway.app)
