# Barbearia Camisa 10

Agendamento online: frontend Next.js (`frontend`, Vercel) e API Express + PostgreSQL (`backend`, Railway).

## Rodar no computador
1. Em `backend`: `npm install` e `npm run dev`. Sem `DATABASE_URL`, usa um banco de demonstração. Defina `ADMIN_PASSWORD` (12+ caracteres) em `.env` para abrir o painel.
2. Em `frontend`: `npm install` e `npm run dev`, com `BACKEND_URL=http://127.0.0.1:4318`.

Testes: `npm test` em `backend`.

Banco de dados (usuário restrito, TLS, backups): veja `RELATORIO_BANCO.md`.

## Publicar
**Railway:** Root Directory `/backend`, arquivo de configuração `/backend/railway.json`. As migrações rodam a cada partida.
Variáveis: `DATABASE_URL`, `PHONE_KEY` (32+, nunca trocar), `ADMIN_PASSWORD`, `SESSION_SECRET`, `PROXY_SECRET`.

**Vercel:** Root Directory `frontend`. Variáveis: `BACKEND_URL`, `PROXY_SECRET` (o mesmo do Railway) e `ADMIN_PATH` (endereço secreto do painel).

## Notificações do barbeiro
Gere as chaves uma vez com `npx web-push generate-vapid-keys` e crie no Railway `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (mailto:seu e-mail).
No celular, abra o endereço do painel, adicione à tela inicial e ative as notificações (iPhone: iOS 16.4 ou mais novo).

## Dados
Telefone guardado criptografado. Nome e telefone são apagados 12 meses após o último horário. A sessão do painel fica no banco: expira após 14 dias sem uso ou 90 dias no total, em no máximo 5 aparelhos. "Sair" encerra de verdade; trocar a senha ou `SESSION_SECRET` encerra todas. Detalhes em `RELATORIO_SEGURANCA.md`.
