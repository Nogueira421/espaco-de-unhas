import { test } from "node:test";
import assert from "node:assert/strict";
import { resumoCaixa, pendentes, intervaloDoMes } from "../app/js/logic/caixa.js";

const at = (id, inicio, extra = {}) => ({
  id, clienteId: "c", mao: true, pe: false, inicio, duracaoMin: 45, valorCentavos: 3500,
  status: "feito", pago: true, formaPagamento: "pix", ...extra,
});

test("intervalo do mês", () => {
  assert.deepEqual(intervaloDoMes(2026, 2), ["2026-02-01", "2026-02-28"]);
  assert.deepEqual(intervaloDoMes(2028, 2), ["2028-02-01", "2028-02-29"]);
  assert.deepEqual(intervaloDoMes(2026, 12), ["2026-12-01", "2026-12-31"]);
});

test("23:30 do último dia do mês conta no mês certo", () => {
  const l = [at("a", "2026-11-30T23:30", { valorCentavos: 6500 })];
  assert.equal(resumoCaixa(l, ...intervaloDoMes(2026, 11)).totalCentavos, 6500);
  assert.equal(resumoCaixa(l, ...intervaloDoMes(2026, 12)).totalCentavos, 0);
});

test("separa por forma de pagamento e conta atendimentos", () => {
  const l = [
    at("1", "2026-12-01T09:00", { formaPagamento: "pix", valorCentavos: 3500 }),
    at("2", "2026-12-02T09:00", { formaPagamento: "dinheiro", valorCentavos: 4000 }),
    at("3", "2026-12-03T09:00", { formaPagamento: "cartao", valorCentavos: 6500 }),
    at("4", "2026-12-03T10:00", { formaPagamento: "pix", valorCentavos: 1000 }),
    at("5", "2026-12-03T11:00", { pago: false }),
    at("6", "2026-12-03T12:00", { status: "cancelado" }),
  ];
  assert.deepEqual(resumoCaixa(l, "2026-12-01", "2026-12-31"), {
    totalCentavos: 15000, quantidade: 4, porForma: { pix: 4500, dinheiro: 4000, cartao: 6500 },
  });
  assert.equal(resumoCaixa(l, "2026-12-03", "2026-12-03").totalCentavos, 7500);
});

test("pagamento adiantado e taxa de falta contam como recebido", () => {
  const l = [at("1", "2026-12-10T09:00", { status: "marcado" }), at("2", "2026-12-03T09:00", { status: "faltou", valorCentavos: 2000 })];
  assert.equal(resumoCaixa(l, "2026-12-01", "2026-12-31").totalCentavos, 5500);
});

test("pendentes: feitos e não pagos, mais antigos primeiro", () => {
  const l = [
    at("1", "2026-12-03T09:00", { pago: false }),
    at("2", "2026-11-20T09:00", { pago: false }),
    at("3", "2026-12-01T09:00", { pago: true }),
    at("4", "2026-12-04T09:00", { pago: false, status: "marcado" }),
  ];
  assert.deepEqual(pendentes(l).map((a) => a.id), ["2", "1"]);
});
