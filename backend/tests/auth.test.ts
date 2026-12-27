import test from "node:test";
import assert from "node:assert/strict";
import argon2 from "argon2";
import { checkPassword, credential } from "../src/auth.js";

test("senha simples e hash Argon2id", async () => {
  assert.equal(credential({ ADMIN_PASSWORD: "curta" }), null);
  assert.equal(credential({ ADMIN_PASSWORD_HASH: "texto-qualquer", ADMIN_PASSWORD: "senha-de-teste-123" }), null);
  const hash = await argon2.hash("senha-de-teste-123", { type: argon2.argon2id });
  assert.equal(credential({ ADMIN_PASSWORD_HASH: hash }), hash);
  for (const stored of [hash, "senha-de-teste-123"]) {
    assert.equal(await checkPassword("senha-de-teste-123", stored), true);
    assert.equal(await checkPassword("errada", stored), false);
    assert.equal(await checkPassword({ $ne: null }, stored), false);
  }
});
