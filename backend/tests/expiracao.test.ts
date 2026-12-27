import test from "node:test";
import assert from "node:assert/strict";

test("10: expiração por inatividade, limite total e troca de senha", async () => {
  Object.assign(process.env, { DATABASE_URL: "", DEMO_DATA: "memory://" });
  const { createSession, readSession, IDLE_MS, ABSOLUTE_MS } = await import("../src/sessions.js");
  const password = "senha-de-teste-123", start = Date.now();

  const idle = await createSession(password, start);
  assert.ok(await readSession(idle, password, start + IDLE_MS - 1000));
  assert.ok(await readSession(idle, password, start + 2 * IDLE_MS - 2000), "o uso renova o prazo");
  assert.equal(await readSession(idle, password, start + 3 * IDLE_MS), null);

  const long = await createSession(password, start);
  let now = start;
  while (now + IDLE_MS / 2 < start + ABSOLUTE_MS) assert.ok(await readSession(long, password, now += IDLE_MS / 2));
  assert.equal(await readSession(long, password, start + ABSOLUTE_MS), null);

  const changed = await createSession(password, start);
  assert.equal(await readSession(changed, "outra-senha-nova-123", start + 1), null);
  assert.equal(await readSession(changed, password, start + 2), null, "fica apagada");
});
