# Cookies e consentimento (v43)

## Cookies
| Nome | Finalidade | Duração | Configuração |
|---|---|---|---|
| camisa10_consent | escolha, categorias, data e versão | 180 dias | SameSite=Lax, Secure, caminho /, legível pelo site |
| admin_session (já existia) | acesso ao painel | 90 dias | HttpOnly, Secure, SameSite=Strict, caminho /api/admin |

Não criei cookie de preferência de navegação: não há preferência de visitante que precise dele.
O registro do consentimento fica só no navegador do visitante, sem cópia no banco.

## Rastreadores
Não encontrei Google Analytics, Tag Manager, Meta Pixel nem publicidade. O único next/script é o do botão de instalar o painel.
Não há o que bloquear hoje. Ferramenta futura deve ser carregada só se lerConsentimento() autorizar, e a VERSAO deve mudar.

## Testes em Chromium (modo demonstração, build de produção)
- Primeiro acesso: aviso aparece e nenhum cookie é criado.
- Aceitar, rejeitar, personalizar, alterar e revogar: cookie gravado com os valores certos.
- Reabrir com os cookies salvos (contexto novo): aviso não volta. Não é o mesmo que fechar um navegador real.
- Nenhum pedido a outros domínios durante os testes.
- Agendamento e login do painel funcionaram.
- Larguras 375 e 768 px: sem rolagem lateral.

## Pendente
Testar em aparelhos reais, Safari, teclado completo e leitor de tela. Revisão jurídica.

## Arquivos criados
frontend/lib/consentimento.ts, frontend/app/api/consent/route.ts, frontend/components/Cookies.tsx
## Arquivos modificados
frontend/components/Catalogo.tsx, frontend/components/Documento.tsx, frontend/app/cookies/page.tsx, frontend/app/globals.css
