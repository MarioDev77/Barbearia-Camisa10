# Correção do painel administrativo Camisa 10

## O que o erro mostra

A tela `/admin` consegue carregar, mas `GET /api/admin/overview` retorna HTTP 500. Isso é falha no backend ao consultar os dados do painel; não é um erro visual do navegador.

## Correção prioritária: executar as migrações no Railway

O código do painel consulta `appointments.whatsapp_confirmed_at`. Essa coluna é criada pela migração `003_telefone_criptografado.sql`. Se a migração não foi aplicada no banco de produção, a consulta `/admin/overview` falha com erro 500.

No serviço backend do Railway, confirme que `DATABASE_URL` e `PHONE_KEY` estão configuradas. Depois execute a rotina de migração já existente no projeto:

```bash
node dist/migrate.js
```

Execute isso no contexto do serviço backend, usando o mesmo `DATABASE_URL` de produção. Se o projeto ainda não gerou `dist/migrate.js`, faça o build do backend antes. Não execute apenas um pedaço da migração SQL manualmente: a rotina `migrate.js` controla a tabela `schema_migrations` e aplica as migrações em ordem.

Depois reinicie/republique o backend e teste:

- `GET https://SEU-BACKEND/health` deve retornar `{"status":"ok"}`.
- Abra `/admin` e entre com `ADMIN_PASSWORD`.
- No DevTools > Network, `GET /api/admin/overview` deve retornar HTTP 200.

## Diagnóstico adicional

O `server.ts` incluído registra o erro original no log do Railway antes de devolver a mensagem genérica ao navegador. Se ainda retornar 500 depois das migrações, abra Railway > backend > Deployments > Logs e procure `Erro na API Camisa 10:`. Essa mensagem revela a causa real (por exemplo, outra coluna ausente, tabela ausente ou conexão com o banco).

## Variáveis obrigatórias no backend

- `DATABASE_URL`: conexão PostgreSQL de produção.
- `PHONE_KEY`: segredo estável com pelo menos 32 caracteres. Não altere depois que houver telefones cifrados sem planejar a recifragem.
- `ADMIN_PASSWORD`: senha administrativa com pelo menos 12 caracteres.

Não exponha essas variáveis no frontend nem em variáveis `NEXT_PUBLIC_`.

## Observação

O ZIP recebido nesta conversa não contém o conjunto completo do projeto (faltam, por exemplo, a migração inicial e alguns módulos de autenticação/validação). Por isso, este patch não substitui o repositório completo e não foi possível executar build integral aqui. A correção de schema deve ser feita com as migrações completas já existentes no seu repositório.
