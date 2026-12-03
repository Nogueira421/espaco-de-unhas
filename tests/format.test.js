import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatBRL, parseBRL, formatData, formatHora, diaDe,
  hojeISO, agoraLocal, somarDias, diasEntre,
} from "../app/js/logic/format.js";

test("formatBRL formata centavos em reais", () => {
  assert.equal(formatBRL(123450), "R$ 1.234,50");
  assert.equal(formatBRL(3500), "R$ 35,00");
  assert.equal(formatBRL(0), "R$ 0,00");
});

test("parseBRL lê textos digitados", () => {
  assert.equal(parseBRL("35"), 3500);
  assert.equal(parseBRL("35,5"), 3550);
  assert.equal(parseBRL("R$ 1.234,50"), 123450);
  assert.equal(parseBRL(" 40,00 "), 4000);
  assert.equal(parseBRL("abc"), null);
  assert.equal(parseBRL(""), null);
  assert.equal(parseBRL("-5"), null);
});

test("datas e horas", () => {
  assert.equal(formatData("2026-12-03"), "03/12/2026");
  assert.equal(formatHora("2026-12-03T09:05"), "09:05");
  assert.equal(diaDe("2026-12-03T23:30"), "2026-12-03");
  assert.equal(somarDias("2026-11-30", 1), "2026-12-01");
  assert.equal(somarDias("2026-03-01", -1), "2026-02-28");
  assert.equal(diasEntre("2026-11-01", "2026-12-03"), 32);
});

test("hoje e agora usam o horário local", () => {
  const d = new Date(2026, 11, 3, 23, 30);
  assert.equal(hojeISO(d), "2026-12-03");
  assert.equal(agoraLocal(d), "2026-12-03T23:30");
});
