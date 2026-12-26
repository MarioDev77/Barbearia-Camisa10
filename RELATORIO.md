# Auditoria, dezembro de 2026

## Problemas encontrados e corrigidos
- Não havia políticas: criadas /privacidade, /termos (inclui cancelamento e reembolso) e /cookies, com links no rodapé.
- Sem aceite: caixa desmarcada no agendamento e na lista de espera, exigida também no servidor; a versão aceita fica no agendamento.
- Fontes vinham do Google (enviava o IP do visitante): agora são servidas pelo próprio site.
- Borda dos campos com pouco contraste; adicionados link "pular", redução de movimento, HSTS e Permissions-Policy.

## Já existia
Bloqueio de horário duplicado, duração e intervalos, limite de tentativas, painel com senha e endereço oculto, telefone criptografado, exclusão após 12 meses, histórico de auditoria.

## Não se aplica hoje
- Aviso com aceitar/recusar cookies: não há cookies não essenciais, então os botões não fariam nada.
- Pagamentos e avaliações: o sistema não tem. Analytics e pixel: não vi no código.
- Fotos de serviços e produtos ficam com alt vazio porque o nome está ao lado.

## Pendente
- Um só login: não há acesso separado por barbeiro.
- Backup do banco: ativar no Railway e testar uma restauração.
- Teste em celular, tablet e computador, com teclado e leitor de tela. WCAG 2.2 AA não foi verificado por completo.

## Depende da empresa ou de profissional
- Razão social, CNPJ e e-mail (frontend/lib/config.ts).
- Tolerância de atraso e responsável por pedidos de dados (LGPD).
- Licença do logo e autorização de uso das fotos de pessoas.
- Alvará, vigilância sanitária e normas de Crisópolis e da Bahia: não verificados.
- Revisão jurídica dos textos. O sistema não pode ser declarado 100% adequado à lei.

## Testes
- 16 testes do back-end: aprovados (ajustados para enviar o aceite). Front-end compilou.
- Modo demonstração: sem aceite recusa; com aceite agenda; horário repetido recusa; painel sem senha recusa.
- npm audit antes das mudanças: nenhuma vulnerabilidade conhecida.

## Arquivos alterados desde a v40
- backend/railway/migrations/018_lista_espera.sql
- backend/railway/migrations/019_aceite_termos.sql
- backend/railway/papel_app.sql
- backend/src/push.ts
- backend/src/server.ts
- backend/src/waitlist.ts
- backend/tests/painel.test.ts
- backend/tests/security.test.ts
- frontend/app/admin/page.tsx
- frontend/app/api/admin/waitlist/[id]/[acao]/route.ts
- frontend/app/api/admin/waitlist/route.ts
- frontend/app/api/waitlist/route.ts
- frontend/app/cookies/page.tsx
- frontend/app/globals.css
- frontend/app/layout.tsx
- frontend/app/opengraph-image.alt.txt
- frontend/app/opengraph-image.png
- frontend/app/privacidade/page.tsx
- frontend/app/termos/page.tsx
- frontend/components/Aceite.tsx
- frontend/components/Agendamento.tsx
- frontend/components/Catalogo.tsx
- frontend/components/Documento.tsx
- frontend/components/EntrarEspera.tsx
- frontend/components/ListaEspera.tsx
- frontend/lib/config.ts
- frontend/next.config.mjs
- frontend/package-lock.json
- frontend/package.json
