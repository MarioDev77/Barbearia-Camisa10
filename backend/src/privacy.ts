import { pool, phones } from "./database.js";

const apagar = "update clients set name='Removido', phone=$1, phone_hash='removido:' || id::text";

// Apaga nome e telefone; valores e datas continuam para o financeiro. Recusa quem tem horário em aberto.
export async function eraseClients(appointmentId?: string) {
  const filtro = appointmentId
    ? "c.id = (select client_id from appointments where id=$2) and not exists (select 1 from appointments a where a.client_id=c.id and a.status='confirmed' and a.appointment_date >= (now() at time zone 'America/Sao_Paulo')::date)"
    : "c.created_at < now() - interval '12 months' and not exists (select 1 from appointments a where a.client_id=c.id and a.appointment_date >= current_date - interval '12 months')";
  const { rows } = await pool.query(`${apagar} from (select c.id as alvo from clients c where ${filtro} and c.phone_hash not like 'removido:%') x where clients.id = x.alvo returning clients.id`,
    appointmentId ? [phones.encrypt(""), appointmentId] : [phones.encrypt("")]);
  for (const row of rows) await pool.query("update appointments set client_name='Removido' where client_id=$1", [row.id]);
  return rows.length;
}
