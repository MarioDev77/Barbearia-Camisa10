-- DADOS DE EXEMPLO: ajuste preços, durações e horários. Rode UMA vez no SQL Editor.
insert into services(name,description,price,duration_minutes) values
  ('Corte','Máquina e tesoura, com acabamento.',35,40),
  ('Barba','Desenho e alinhamento.',25,30),
  ('Corte e barba','Atendimento completo.',55,70);

-- 0 = domingo ... 6 = sábado
insert into business_hours(weekday,opening_time,closing_time,break_start,break_end,is_open)
  select n,'09:00'::time,'19:00'::time,'12:00'::time,'13:00'::time,true from generate_series(2,5) n;
insert into business_hours(weekday,opening_time,closing_time,is_open) values
  (6,'08:00','18:00',true), (0,'09:00','19:00',false), (1,'09:00','19:00',false);
