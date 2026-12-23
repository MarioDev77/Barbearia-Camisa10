import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("migração, disponibilidade, reserva e cancelamento", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema auth; create table auth.users(id uuid primary key);");
    await db.exec(await readFile(new URL("../supabase/migrations/001_initial.sql", import.meta.url), "utf8"));
    const service = await db.query<{ id: string }>("insert into services(name,price,duration_minutes) values ('Teste',35,40) returning id");
    const id = service.rows[0].id;
    const day = await db.query<{ date: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + 7)::text as date");
    const date = day.rows[0].date;
    await db.exec("insert into business_hours(weekday,opening_time,closing_time,break_start,break_end,is_open) select n,'09:00','19:00','12:00','13:00',true from generate_series(0,6) n");
    const slots = async () => (await db.query<{ slot: string }>("select slot::text from available_slots($1,$2::date)", [id, date])).rows.map(r => r.slot);
    assert.ok((await slots()).includes("09:00:00"));
    assert.ok(!(await slots()).includes("12:00:00"));
    const booking = await db.query<{ id: string; total_price: string }>("select * from book_appointment($1,$2::date,'09:00','Teste','11999999999')", [id, date]);
    assert.equal(Number(booking.rows[0].total_price), 35);
    assert.ok(!(await slots()).includes("09:30:00"));
    await assert.rejects(db.query("select * from book_appointment($1,$2::date,'09:30','Teste','11999999999')", [id, date]));
    const cancelled = await db.query<{ cancelled: boolean }>("select cancel_appointment($1) as cancelled", [booking.rows[0].id]);
    assert.equal(cancelled.rows[0].cancelled, true);
    assert.ok((await slots()).includes("09:00:00"));
    await db.query("insert into blocked_times(blocked_date,start_time,end_time) values ($1::date,'09:00','10:00')", [date]);
    assert.ok(!(await slots()).includes("09:00:00"));
  } finally {
    await db.close();
  }
});
