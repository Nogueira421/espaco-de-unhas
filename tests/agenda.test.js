import { test } from "node:test";
import assert from "node:assert/strict";
import { atendimentosDoDia, semanaDe, totaisDoDia, conflitos } from "../app/js/logic/agenda.js";

const at = (id, inicio, extra = {}) => ({
  id, clienteId: "c", mao: true, pe: false, inicio, duracaoMin: 45, valorCentavos: 3500,
  status: "marcado", pago: false, formaPagamento: "pix", ...extra,
});

test("atendimentos do dia em ordem de horário", () => {
  const l = [at("b", "2026-12-03T14:00"), at("a", "2026-12-03T09:00"), at("x", "2026-12-04T09:00")];
  assert.deepEqual(atendimentosDoDia(l, "2026-12-03").map((a) => a.id), ["a", "b"]);
});

test("23:30 do último dia do mês fica nesse dia", () => {
  const l = [at("a", "2026-11-30T23:30")];
  assert.equal(atendimentosDoDia(l, "2026-11-30").length, 1);
  assert.equal(atendimentosDoDia(l, "2026-12-01").length, 0);
});

test("semana começa na segunda", () => {
  const s = semanaDe("2026-12-03");
  assert.equal(s.length, 7);
  assert.equal(s[0], "2026-11-30");
  assert.equal(s[6], "2026-12-06");
  assert.equal(semanaDe("2026-12-06")[0], "2026-11-30");
});

test("previsto soma marcados e feitos; recebido soma pagos não cancelados", () => {
  const d = "2026-12-03";
  const l = [
    at("1", `${d}T09:00`, { status: "marcado", valorCentavos: 3500 }),
    at("2", `${d}T10:00`, { status: "feito", valorCentavos: 6500, pago: true }),
    at("3", `${d}T11:00`, { status: "faltou", valorCentavos: 4000 }),
    at("4", `${d}T12:00`, { status: "cancelado", valorCentavos: 9900, pago: true }),
    at("5", `${d}T13:00`, { status: "faltou", valorCentavos: 2000, pago: true }),
    at("6", `${d}T14:00`, { status: "marcado", valorCentavos: 1000, pago: true }),
  ];
  assert.deepEqual(totaisDoDia(l, d), { previstoCentavos: 3500 + 6500 + 1000, recebidoCentavos: 6500 + 2000 + 1000 });
});

test("conflito quando os horários se sobrepõem", () => {
  const existente = at("a", "2026-12-03T09:00");
  assert.equal(conflitos(at("n", "2026-12-03T09:30"), [existente]).length, 1);
  assert.equal(conflitos(at("n", "2026-12-03T09:45"), [existente]).length, 0);
  assert.equal(conflitos(at("n", "2026-12-03T08:30"), [existente]).length, 1);
  assert.equal(conflitos(at("n", "2026-12-04T09:00"), [existente]).length, 0);
});

test("conflito ignora cancelados e o próprio horário", () => {
  assert.equal(conflitos(at("n", "2026-12-03T09:30"), [at("a", "2026-12-03T09:00", { status: "cancelado" })]).length, 0);
  assert.equal(conflitos(at("a", "2026-12-03T09:10"), [at("a", "2026-12-03T09:00")]).length, 0);
});
