# Camisa 10 — seleção de barbeiro

## Alterações
- Adicionada uma etapa "Escolha o barbeiro" após a escolha do serviço.
- Disponibilizado somente Arthur Mendes, como solicitado.
- Criado espaço visual reservado para a foto do barbeiro (placeholder, aguardando foto real).
- A seleção é apresentada no resumo antes da confirmação.
- O painel administrativo passa a mostrar o barbeiro em cada agendamento.
- A migração `backend/railway/migrations/004_barbeiro_agendamento.sql` cria `appointments.barber_name` com default `Arthur Mendes`; os agendamentos antigos também ficam associados a ele.

## Deploy
1. Aplique a migração 004 no PostgreSQL do Railway, usando o mecanismo de migrações já adotado pelo projeto.
2. Publique o backend atualizado.
3. Publique o frontend atualizado.
4. Faça um agendamento de teste e confirme que o painel mostra Arthur Mendes.

## Foto
O espaço da foto está como placeholder visual porque nenhuma fotografia de Arthur Mendes foi fornecida. Quando a foto estiver disponível, substitua o conteúdo `.barbeiro-foto` por uma imagem real, por exemplo `/barbeiros/arthur-mendes.jpg`, e coloque o arquivo em `frontend/public/barbeiros/`.

## Limitação do pacote de origem
O ZIP recebido contém somente um subconjunto dos arquivos do projeto (13 arquivos); não inclui, por exemplo, `frontend/lib/*`, `Calendario.tsx`, manifests e configuração de build. Este pacote contém somente os arquivos alterados e a migração, não é um projeto completo pronto para substituir o repositório.
