Correção do erro de build do Next.js

Erro observado:
app/api/[...caminho]/route.ts não é um módulo.

Causa:
O arquivo route.ts está vazio ou não exporta handlers HTTP. O Next.js exige
que um Route Handler exporte funções como GET e POST.

Como aplicar:
1. No repositório do frontend, substitua o arquivo:
   app/api/[...caminho]/route.ts
   pelo arquivo frontend/app/api/[...caminho]/route.ts deste pacote.
2. Não mantenha outro arquivo route.ts vazio nessa mesma rota.
3. Confira em Vercel > Settings > Environment Variables se BACKEND_URL
   aponta para a URL pública do backend (Railway).
4. Faça um novo deploy.

Compatibilidade:
O handler usa o nome exato da pasta dinâmica [...caminho] e o formato
params assíncrono do Next.js 15+. Encaminha GET/POST/PUT/PATCH/DELETE.

Observação:
Este pacote corrige o módulo de rota indicado pelo erro. Não substitui
o restante do projeto e não confirma que o backend esteja saudável.
