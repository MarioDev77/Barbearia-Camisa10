import test from "node:test";
import assert from "node:assert/strict";
import { configured, createToken, validToken } from "../src/auth.js";

test("sessão expira e não aceita adulteração", () => {
  const password = "senha-de-teste-123";
  const token = createToken(password, 1000);
  assert.equal(validToken(token, password, 2000), true);
  assert.equal(validToken(token, "outra-senha-123", 2000), false);
  assert.equal(validToken(token + "0", password, 2000), false);
  assert.equal(validToken(token, password, 1000 + 91 * 24 * 3600 * 1000), false);
  assert.equal(configured("curta"), false);
});
