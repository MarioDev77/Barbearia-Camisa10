import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { phoneCrypto, encryptOldPhones } from "../src/phone.js";

test("cifra telefones antigos e reconhece o mesmo cliente", async () => {
  const db = new PGlite();
  const sql = (file: string) => readFile(new URL("../railway/migrations/" + file, import.meta.url), "utf8");
  const crypto = phoneCrypto("x".repeat(32));
  try {
    await db.exec(await sql("001_initial.sql"));
    await db.exec("insert into clients(name,phone) values ('Antigo','11999999999')");
    await db.exec(await sql("003_telefone_criptografado.sql"));
    await encryptOldPhones((s, v) => db.query(s, v), crypto);
    await db.exec("insert into services(name,price,duration_minutes) values ('Corte',35,40); insert into business_hours(weekday,opening_time,closing_time,is_open) select n,'09:00','19:00',true from generate_series(0,6) n");
    await db.query("select * from book_appointment((select id from services limit 1), current_date + 7, '09:00', 'Antigo', $1, $2)", [crypto.encrypt("11999999999"), crypto.hash("11999999999")]);
    const clients = await db.query<{ phone: string }>("select phone from clients");
    assert.equal(clients.rows.length, 1);
    assert.ok(!clients.rows[0].phone.includes("11999999999"));
    assert.equal(crypto.decrypt(clients.rows[0].phone), "11999999999");
    assert.throws(() => phoneCrypto("y".repeat(32)).decrypt(clients.rows[0].phone));
  } finally { await db.close(); }
});
