import test from "node:test";
import assert from "node:assert/strict";
import { totalGastos, progressoMeta } from "../app/js/logic/caixa.js";

test("soma os gastos do período", () => {
  assert.equal(totalGastos([{ valorCentavos: 8990 }, { valorCentavos: 1200 }]), 10190);
  assert.equal(totalGastos([]), 0);
});

test("progresso da meta do mês", () => {
  assert.deepEqual(progressoMeta(150000, 300000), { porcento: 50, faltaCentavos: 150000, bateu: false });
  assert.deepEqual(progressoMeta(320000, 300000), { porcento: 100, faltaCentavos: 0, bateu: true });
  assert.equal(progressoMeta(1000, 0), null);
});
