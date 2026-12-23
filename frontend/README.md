# Frontend Camisa 10

A interface Next.js consome a API do backend por /api. Serviços, funcionamento, disponibilidade e reservas vêm do banco conectado.

## Executar

Inicie o backend primeiro. Nesta pasta execute:

    npm install
    npm run dev -- --hostname 127.0.0.1 --port 4317

Acesse http://127.0.0.1:4317. O painel de demonstração fica em /admin. O endereço padrão da API é http://127.0.0.1:4318. Se necessário, configure BACKEND_URL no ambiente do servidor Next.js.

O endereço e telefone da loja permanecem em lib/config.ts até serem definidos os dados reais.
