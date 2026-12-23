import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("esquema PostgreSQL independente cria reservas sem Supabase", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL("../railway/migrations/001_initial.sql", import.meta.url), "utf8"));
    const service = await db.query<{ id: string }>("insert into services(name,price,duration_minutes) values ('Corte',35,40) returning id");
    await db.exec("insert into business_hours(weekday,opening_time,closing_time,is_open) select n,'09:00','19:00',true from generate_series(0,6) n");
    const date = await db.query<{ day: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + 7)::text as day");
    const booking = await db.query<{ id: string }>("select * from book_appointment($1,$2::date,'09:00','Teste','11900000000')", [service.rows[0].id, date.rows[0].day]);
    assert.ok(booking.rows[0].id);
    await assert.rejects(db.query("select * from book_appointment($1,$2::date,'09:00','Teste','11900000001')", [service.rows[0].id, date.rows[0].day]));
  } finally { await db.close(); }
});
