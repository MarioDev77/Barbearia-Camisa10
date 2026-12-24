# Backend Camisa 10

API Express/TypeScript com PostgreSQL. Sem DATABASE_URL, inicia uma base local de demonstração persistida em .data/demo, com serviços e horários fictícios identificados no frontend.

## Demonstração local

    npm install
    npm run dev

A API escuta em http://127.0.0.1:4318. Em outro terminal, na pasta frontend, execute npm install e npm run dev -- --hostname 127.0.0.1 --port 4317. Acesse http://127.0.0.1:4317 e /admin.

Para repetir a simulação com a API e o frontend em execução, rode node scripts/simulate.mjs. O script cria três reservas fictícias, verifica duplicidade e datas passadas, cancela uma reserva e conclui outra. Cada execução adiciona dados à base local.

## Railway

Configure DATABASE_URL e ADMIN_PASSWORD (mínimo de 12 caracteres) nas variáveis do serviço backend. As migrações ficam em railway/migrations (npm run db:migrate, após npm run build). O fuso das reservas é America/Sao_Paulo.

## Painel administrativo

Acesse /admin no site e entre com ADMIN_PASSWORD. A sessão dura 90 dias no aparelho. Trocar a senha encerra as sessões abertas. Localmente, defina ADMIN_PASSWORD em .env.

## API

- GET /meta informa o modo de execução.
- GET /services lista serviços ativos.
- GET /business-hours lista horários.
- GET /availability?serviceId=UUID&date=AAAA-MM-DD lista horários livres.
- POST /appointments recebe serviceId, date, time, name e phone.
- POST /appointments/:id/cancel cancela conforme o prazo configurado.

O banco calcula preço e duração e impede sobreposições. O prazo inicial de cancelamento é de 24 horas em booking_settings.

## Verificação

    npm test
    npm run build

## Variáveis (v15)

Além das anteriores: PHONE_KEY, SESSION_SECRET, PROXY_SECRET (o mesmo no frontend) e, opcional, MIGRATE_DATABASE_URL.
