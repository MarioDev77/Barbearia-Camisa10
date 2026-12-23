# Camisa 10 — atualização de agendamentos

## O que foi implementado

- O PostgreSQL permanece como armazenamento oficial dos agendamentos.
- O painel administrativo consulta a agenda automaticamente a cada 15 segundos enquanto a página está visível.
- Foi adicionado o botão **Atualizar** para buscar os dados imediatamente.
- Foi adicionado o botão **Exportar JSON**, que baixa todos os agendamentos registrados no banco, incluindo status, data, horário, serviço, valores e telefone descriptografado. A rota exige autenticação administrativa.
- Erros inesperados do backend passam a ser registrados no log do servidor para facilitar o diagnóstico, sem expor detalhes internos ao cliente.

## Arquivos alterados

- `backend/src/server.ts`
- `frontend/app/admin/page.tsx`
- `frontend/app/api/[...path]/route.ts`

## Configuração obrigatória antes do deploy

No serviço do backend, configure:

- `DATABASE_URL`: URL do PostgreSQL persistente.
- `PHONE_KEY`: chave aleatória com pelo menos 32 caracteres (recomendado gerar 32 bytes com `openssl rand -hex 32`, resultando em 64 caracteres hexadecimais).
- `ADMIN_PASSWORD`: senha administrativa forte, com pelo menos 12 caracteres.

Mantenha a mesma `PHONE_KEY` depois que os telefones forem criptografados. Trocar a chave sem migração pode impedir a descriptografia dos telefones já salvos.

No frontend/Vercel, configure `BACKEND_URL` com a URL pública do serviço backend.

## Importante sobre agendamentos antigos

O JSON exporta os registros que realmente existem no PostgreSQL. Se um agendamento foi tentado enquanto a API estava retornando 502 e não foi gravado, ele não pode ser recuperado automaticamente pelo backup. Será necessário verificar se houve resposta de sucesso/código do agendamento no navegador ou no banco.

## Deploy e validação

1. Publique o backend com as variáveis acima e confirme que `/health` retorna `{"status":"ok"}`.
2. Publique o frontend atualizado.
3. Faça um agendamento de teste e confirme que ele aparece no painel.
4. Aguarde até 15 segundos ou use **Atualizar**.
5. Use **Exportar JSON** e confirme que o arquivo contém o agendamento de teste.

O ZIP original fornecido não continha manifests (`package.json`, lockfile) nem todas as dependências/arquivos importados do projeto; portanto, esta entrega atualiza os arquivos presentes, mas não permite executar um build completo ou validar o deploy daqui.
