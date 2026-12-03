import { test } from "node:test";
import assert from "node:assert/strict";
import { clientesSumidas } from "../app/js/logic/sumidas.js";

const AGORA = "2026-12-03T10:00";
const cli = (id) => ({ id, nome: `Cliente ${id}`, telefone: "" });
const at = (clienteId, inicio, status = "feito") => ({ id: `${clienteId}-${inicio}`, clienteId, inicio, status, duracaoMin: 45, valorCentavos: 3500, mao: true, pe: false, pago: true });

test("mais de 30 dias sem vir aparece; exatamente 30 não", () => {
  const r = clientesSumidas([cli("a"), cli("b")], [at("a", "2026-11-02T09:00"), at("b", "2026-11-03T09:00")], AGORA, 30);
  assert.deepEqual(r.map((x) => [x.cliente.id, x.ultimaVisita, x.diasSemVir]), [["a", "2026-11-02", 31]]);
});

test("quem já tem horário marcado no futuro não aparece", () => {
  const r = clientesSumidas([cli("a")], [at("a", "2026-10-01T09:00"), at("a", "2026-12-10T09:00", "marcado")], AGORA, 30);
  assert.equal(r.length, 0);
});

test("horário marcado no passado não conta como futuro", () => {
  const r = clientesSumidas([cli("a")], [at("a", "2026-10-01T09:00"), at("a", "2026-11-01T09:00", "marcado")], AGORA, 30);
  assert.equal(r.length, 1);
});

test("sem nenhum atendimento feito não aparece", () => {
  const r = clientesSumidas([cli("a"), cli("b")], [at("a", "2026-09-01T09:00", "faltou"), at("a", "2026-09-02T09:00", "cancelado")], AGORA, 30);
  assert.equal(r.length, 0);
});

test("falta recente não conta como visita", () => {
  const r = clientesSumidas([cli("a")], [at("a", "2026-10-01T09:00"), at("a", "2026-12-01T09:00", "faltou")], AGORA, 30);
  assert.equal(r[0].ultimaVisita, "2026-10-01");
});

test("ordenado por quem está há mais tempo sem vir", () => {
  const r = clientesSumidas([cli("a"), cli("b")], [at("a", "2026-10-20T09:00"), at("b", "2026-09-01T09:00")], AGORA, 30);
  assert.deepEqual(r.map((x) => x.cliente.id), ["b", "a"]);
});

test("usa o número de dias configurado", () => {
  const r = clientesSumidas([cli("a")], [at("a", "2026-11-20T09:00")], AGORA, 10);
  assert.equal(r.length, 1);
});
