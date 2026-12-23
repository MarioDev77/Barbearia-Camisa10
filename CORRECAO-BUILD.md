# Correção do build na Vercel

## O que quebrava
Existiam DUAS rotas catch-all em `frontend/app/api/`:

- `[...caminho]/route.ts` → proxy válido (bom)
- `[...path]/route.ts` → **arquivo VAZIO (0 bytes)**

Arquivo `.ts` vazio não é um módulo → TypeScript falha com:
`O arquivo '.../route.ts' não é um módulo`

## O que foi feito neste zip
A pasta `frontend/app/api/[...path]/` foi **removida**.

## IMPORTANTE ao descompactar
Descompactar “por cima” de um projeto antigo **NÃO apaga** a pasta `[...path]` que já existe no disco.

Faça uma destas opções:

### Opção A (recomendada)
Apague a pasta local do projeto e use só este zip limpo.

### Opção B
Depois de descompactar, rode no terminal:

```bash
rm -rf frontend/app/api/[...path]
```

No Windows (PowerShell):

```powershell
Remove-Item -Recurse -Force "frontend\app\api\[...path]"
```

### Conferir
Só pode existir isto:

```
frontend/app/api/[...caminho]/route.ts
```

Se ainda existir `frontend/app/api/[...path]/`, o build continua falhando.

## Deploy
1. Root Directory na Vercel: `frontend`
2. Variável de ambiente: `BACKEND_URL` = URL do backend
3. Commit + push (ou upload deste zip limpo)
