# Auditoria de segurança: Barbearia Camisa 10 (v14 → v15)

## Antes de tudo: como o sistema é montado

- Navegador → Next.js (Vercel, só repassa) → Express (Railway) → PostgreSQL.
- O navegador **não** acessa o banco. Não há Supabase SDK, `service_role` nem chave de API no código.
- **Não existem contas de cliente.** Há um único login de administrador (senha). Por isso `user_id = auth.uid()` não se aplica: o RLS por usuário não teria quem identificar. A autorização é feita no backend.
- Não há nenhum `DELETE` na aplicação. Cancelar muda o status e desativar usa `active = false`. Não foi preciso adicionar `deleted_at`.
- Não encontrei segredos no zip. **Não consegui verificar o histórico do Git** (o zip não o inclui).

## 🔴 Crítico

### C1. Consulta de agendamentos só com o número do celular (mitigado em parte)
- **Problema / Local:** `POST /appointments/by-phone` em `server.ts`.
- **Risco e impacto:** quem sabe o celular de alguém vê dia, hora, serviço e valor dos próximos horários.
- **Como explorar:** digitar o número na aba "Consultar pelo celular". Reproduzido.
- **Como corrigir:** confirmar a posse do número (código por SMS ou WhatsApp). Exige um provedor e muda a experiência, então **não apliquei**. Alternativa sem custo: remover essa aba e manter só "Cancelar e histórico".
- **Código atual → corrigido:** o limite era por telefone, com um teto global que um só atacante esgotava. Agora é por visitante: `searches.blocked(clientIp(req))`, 15 buscas a cada 15 minutos.

### C2. Tabelas expostas, somente se o banco estiver no Supabase (corrigido)
- **Local:** `railway/migrations/*.sql`, sem RLS.
- **Risco e impacto:** o Supabase publica o schema `public` numa API. Sem RLS, quem tiver a chave `anon` do projeto pode ler e alterar as tabelas.
- **Como explorar:** chamar `/rest/v1/appointments` com a chave `anon`.
- **Correção:** a migração 005 liga o RLS **sem políticas** e revoga o acesso de `anon` e `authenticated`. O backend, dono das tabelas, continua funcionando. No Postgres do Railway esse trecho não faz nada.
- **Ação sua:** se você rodou o SQL em algum projeto Supabase que não vai usar, apague o projeto ou rode a migração nele.

## 🟠 Alto

### A1. Banco novo ficava sem tabelas (corrigido)
- **Local:** `database.ts`.
- **Problema:** num banco vazio, o ajuste automático falhava, o erro era engolido e o servidor subia assim mesmo. `/health` respondia `ok` e `/services` dava erro 500. Reproduzido em PostgreSQL 16.
- **Atual:** `try { await pool.query(repairSql) ... } catch { console.error(...) }`
- **Corrigido:** `"start": "node dist/migrate.js && node dist/server.js"`. Se a migração falhar, o servidor não sobe. `/health` agora consulta uma tabela.

### A2. Qualquer pessoa trancava o painel (corrigido)
- **Local:** `/admin/login`.
- **Como explorar:** 10 senhas erradas bloqueavam **todos**, inclusive o dono, por 15 minutos, repetidamente. Reproduzido.
- **Atual:** `if (failures >= 10)` (contador global)
- **Corrigido:** `if (failures.blocked(clientIp(req)))`. Precisa de `PROXY_SECRET` nos dois serviços.

### A3. Agenda podia ser lotada com reservas falsas (mitigado)
- **Local:** `POST /appointments`.
- **Como explorar:** um script reservando todos os horários, inclusive 400 dias à frente. Reproduzido.
- **Corrigido:** datas só nos próximos 30 dias (o mesmo que o calendário mostra), 10 tentativas por hora por visitante e **no máximo 3 horários em aberto por celular**. Essa última é uma regra de negócio nova: ajuste o `3` na migração se quiser.
- **Resta:** quem trocar de IP e de número ainda consegue. Se acontecer, adicione um CAPTCHA.

### A4. Nome errado no painel (corrigido)
- **Local:** `book_appointment`, `on conflict (phone_hash) do nothing`.
- **Como explorar:** agendar primeiro com o celular de outra pessoa e um nome falso. Os agendamentos seguintes dela apareciam com esse nome. Reproduzido.
- **Atual:** o painel lia `c.name`.
- **Corrigido:** coluna `appointments.client_name` e `coalesce(a.client_name, c.name)`. Agendamentos antigos recebem o nome que já aparecia.

## 🟡 Médio

| # | Problema e local | Impacto / como explorar | Correção |
|---|---|---|---|
| M1 | Status sem regra (`/status`) | Pela API, um horário cancelado voltava a "confirmado" (reproduzido) | Cancelado não volta; concluído só corrige o valor |
| M2 | Valor sem teto | `1e12` virava a mensagem "Conflito de horário" | Limite de 100.000 na API e no banco |
| M3 | Token assinado só com a senha (`auth.ts`) | Um token vazado permitia testar senhas fora do site | `SESSION_SECRET` entra na chave |
| M4 | Sem registro de alterações | Não dava para saber o que mudou | `audit_log` somente inclusão, sem telefone, nome ou foto |
| M5 | A API alterava o esquema a cada início | O usuário do banco precisava poder mudar tabelas | Só as migrações alteram; `papel_app.sql` cria um usuário restrito (opcional) |
| M6 | **Pendente:** senha única de administrador | A auditoria não identifica a pessoa; sem 2FA | Contas individuais, se houver mais de um operador |
| M7 | **Pendente:** barbeiro ligado pelo nome (`barber_name`) | Sem chave estrangeira; frágil | Migrar para `barber_id` numa etapa própria |
| M8 | **Pendente:** "Sair" só apaga o cookie | Um token copiado vale até 8 h | Trocar `SESSION_SECRET` encerra todas as sessões |

## 🟢 Baixo

- **Corrigido:** IDs sem codificação em três rotas do proxy (`encodeURIComponent`).
- **Corrigido:** foto de até 300 KB era lida antes do login.
- **Corrigido:** faltavam cabeçalhos contra o site ser embutido em outra página (`next.config.mjs`).
- **Corrigido:** aviso do `npm audit` no `postcss` usado pelo Next.
- **Pendente:** não há política de privacidade nem prazo para apagar dados de clientes (LGPD).
- **Pendente:** limites ficam em memória (zeram ao reiniciar e valem para uma instância).

## O que já estava certo

SQL sempre parametrizado, telefone cifrado com AES-256-GCM, cookie `HttpOnly`/`Secure`/`SameSite=Strict`, rotas administrativas protegidas no backend, dinheiro em `numeric`, preço calculado no servidor, foto validada e índices adequados para o volume atual.

## Quem pode acessar cada rota

| Rota | Quem | Faz / devolve |
|---|---|---|
| GET meta, health, services, business-hours, barbers, availability | Público | Só leitura de dados do site |
| POST appointments | Público, com limite | Cria reserva; devolve código, serviço, data, valor |
| POST appointments/lookup | Quem tem o código | Status sem dados pessoais |
| POST appointments/:id/cancel | Quem tem o código | Cancela dentro do prazo |
| POST appointments/by-phone | Público, com limite | Ver C1 |
| POST admin/login | Público, com limite | Cria a sessão |
| admin/overview, barbers, services, hours, appointments | Só administrador | Lê e altera; o painel recebe nomes e telefones |

O código do agendamento é um UUID aleatório: funciona como uma chave, e adivinhá-lo é inviável.

## Como publicar

1. Faça **backup** do banco.
2. Railway (pasta raiz `backend`): `DATABASE_URL`, `PHONE_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `PROXY_SECRET`. Se o banco já tem dados, **mantenha a mesma `PHONE_KEY`**. Se houver um comando de início personalizado, use `npm start`.
3. Vercel: `BACKEND_URL` e o mesmo `PROXY_SECRET`.
4. Publique o backend e depois o frontend. Abra `/health`.

Gerar segredos: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Migração 005

| O quê | Por quê | Impacto | Desfazer |
|---|---|---|---|
| Tabela `barbers`, funções e trigger (antes criados ao iniciar) | A1, M5 | Mesmo comportamento | Mantidos |
| `appointments.client_name` | A4 | Preenche os antigos | Mantida |
| Limite de 3 por celular | A3 | Recusa o 4º | Editar a função |
| `audit_log` e triggers | M4 | Uma linha extra por alteração | `rollback/005_desfazer.sql` |
| Teto de `paid_amount` | M2 | Vale para novas gravações | `rollback/005_desfazer.sql` |
| RLS no Supabase | C2 | Bloqueia a API automática | Não recomendado |

Arquivos removidos: `repair.ts`, `barbers-sql.ts` e `corrigir-banco.sql`, substituídos pelas migrações.

## Testes

`cd backend && npm test`: 15 testes passam (acesso sem login, token falso, valores inválidos, limites, status, auditoria e RLS). Backend e frontend compilam. Em PostgreSQL 16 testei banco vazio, banco antigo com agendamento e o usuário restrito.

Não testei o deploy real no Railway e na Vercel. Depois de publicar, confira no log do Railway se o IP que aparece em `[login] senha incorreta` é o seu.
