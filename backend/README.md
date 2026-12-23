# Backend Camisa 10

API Express/TypeScript com PostgreSQL. Sem DATABASE_URL, inicia uma base local de demonstração persistida em .data/demo, com serviços e horários fictícios identificados no frontend.

## Demonstração local

    npm install
    npm run dev

A API escuta em http://127.0.0.1:4318. Em outro terminal, na pasta frontend, execute npm install e npm run dev -- --hostname 127.0.0.1 --port 4317. Acesse http://127.0.0.1:4317 e /admin.

Para repetir a simulação com a API e o frontend em execução, rode node scripts/simulate.mjs. O script cria três reservas fictícias, verifica duplicidade e datas passadas, cancela uma reserva e conclui outra. Cada execução adiciona dados à base local.

## Supabase

Execute supabase/migrations/001_initial.sql em um projeto Supabase novo. Cadastre os serviços e horários reais nas tabelas services e business_hours. Copie .env.example para .env e preencha DATABASE_URL com a conexão PostgreSQL. O fuso usado nas reservas é America/Sao_Paulo.

Com DATABASE_URL, a API utiliza o banco configurado. O painel administrativo atual é exclusivo da demonstração local e não está disponível nesse modo. A administração em produção ainda precisa ser implementada.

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
