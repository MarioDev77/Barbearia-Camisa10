-- 010: apaga TODOS os agendamentos feitos até o horário abaixo. Roda uma única vez.
-- Não mexe em serviços, barbeiros, horários de funcionamento nem produtos.
delete from appointments where created_at < timestamptz '2026-12-24 11:00:00-03';
