import test from "node:test";
import assert from "node:assert/strict";
import { bookingInput, validDate } from "../src/validation.js";

test("datas devem existir no calendário", () => {
  assert.equal(validDate("2028-02-29"), true);
  assert.equal(validDate("2027-02-29"), false);
  assert.equal(validDate("2026-13-01"), false);
});

test("normaliza telefone e ignora preço informado pelo cliente", () => {
  const result = bookingInput({ name: " Ana ", phone: "(11) 99999-9999", serviceId: "00000000-0000-4000-8000-000000000001", date: "2027-01-05", time: "09:00", price: 1 });
  assert.deepEqual(result, { name: "Ana", phone: "11999999999", serviceId: "00000000-0000-4000-8000-000000000001", date: "2027-01-05", time: "09:00" });
});

test("recusa dados incompletos", () => {
  assert.equal(bookingInput({ name: "A", phone: "123" }), null);
});
