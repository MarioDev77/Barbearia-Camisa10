# Barbearia Camisa 10

Sistema de agendamento com frontend Next.js e API Express em TypeScript.

## Executar localmente

Em `backend`, execute `npm install` e `npm run dev`.

Em `frontend`, execute `npm install` e `npm run dev -- --hostname 127.0.0.1 --port 4317`.

Acesse http://127.0.0.1:4317. O painel está em http://127.0.0.1:4317/admin.

Sem `DATABASE_URL`, o backend utiliza uma base local de demonstração. O painel exige a variável `ADMIN_PASSWORD`; consulte `backend/README.md`.

## Testes

Em `backend`, execute `npm test` e `npm run build`. Em `frontend`, execute `npm run build`.

## Segurança e publicação (v15)

Veja RELATORIO-AUDITORIA.md. O backend aplica as migrações ao iniciar com `npm start`.
