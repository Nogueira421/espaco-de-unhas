import test from "node:test";
import assert from "node:assert/strict";
import { rankingClientes } from "../app/js/logic/caixa.js";

const at = (clienteId, inicio, valorCentavos, status = "feito") => ({ id: clienteId + inicio, clienteId, inicio, valorCentavos, status, mao: true, pe: false, duracaoMin: 45 });

test("ranking conta só atendimentos feitos dentro do período", () => {
  const lista = [
    at("ana", "2026-11-02T10:00", 3500),
    at("ana", "2026-11-20T10:00", 6500),
    at("bia", "2026-11-05T10:00", 4000),
    at("bia", "2026-11-06T10:00", 4000, "faltou"),
    at("bia", "2026-11-07T10:00", 4000, "marcado"),
    at("ana", "2026-10-31T10:00", 3500),
    at("ana", "2026-12-01T10:00", 3500),
  ];
  assert.deepEqual(rankingClientes(lista, "2026-11-01", "2026-11-30"), [
    { clienteId: "ana", vezes: 2, totalCentavos: 10000 },
    { clienteId: "bia", vezes: 1, totalCentavos: 4000 },
  ]);
});

test("ranking desempata pelo valor gasto", () => {
  const lista = [
    at("ana", "2026-03-02T10:00", 3500),
    at("bia", "2026-05-05T10:00", 6500),
  ];
  assert.deepEqual(rankingClientes(lista, "2026-01-01", "2026-12-31").map((r) => r.clienteId), ["bia", "ana"]);
});

test("ranking vazio quando ninguém veio", () => {
  assert.deepEqual(rankingClientes([], "2026-01-01", "2026-12-31"), []);
});
