-- Registra o barbeiro responsável por cada agendamento.
-- Os agendamentos já existentes recebem Arthur Mendes como responsável.
alter table appointments
  add column if not exists barber_name text not null default 'Arthur Mendes';

-- Mantém apenas o barbeiro atualmente disponível no fluxo público.
update appointments
set barber_name = 'Arthur Mendes'
where barber_name is null or btrim(barber_name) = '';
