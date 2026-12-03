import test from "node:test";
import assert from "node:assert/strict";
import { progressoFidelidade } from "../app/js/logic/fidelidade.js";
import { contarFaltas } from "../app/js/logic/clientes.js";
import { preencherModelo, variaveisDoAtendimento } from "../app/js/logic/whatsapp.js";

const at = (status) => ({ status, inicio: "2026-12-01T10:00", mao: true, pe: false, valorCentavos: 3500 });
const cfg = { ativa: true, meta: 3, premio: "1 mão grátis" };

test("fidelidade conta só atendimentos feitos e desconta prêmios já usados", () => {
  const lista = [at("feito"), at("feito"), at("faltou"), at("marcado"), at("cancelado")];
  assert.deepEqual(progressoFidelidade(lista, {}, cfg), { atual: 2, meta: 3, ganhou: false });
  lista.push(at("feito"));
  assert.deepEqual(progressoFidelidade(lista, {}, cfg), { atual: 3, meta: 3, ganhou: true });
  assert.deepEqual(progressoFidelidade(lista, { fidelidadeResgates: 1 }, cfg), { atual: 0, meta: 3, ganhou: false });
});

test("fidelidade desligada não mostra nada", () => {
  assert.equal(progressoFidelidade([at("feito")], {}, { ...cfg, ativa: false }), null);
});

test("conta as faltas da cliente", () => {
  assert.equal(contarFaltas([at("faltou"), at("feito"), at("faltou")]), 2);
  assert.equal(contarFaltas([]), 0);
});

test("mensagem de cobrança usa valor e chave Pix", () => {
  const vars = { ...variaveisDoAtendimento(at("feito"), { nome: "Ana Souza" }), pix: "ana@pix.com" };
  assert.equal(vars.valor, "R$ 35,00");
  assert.equal(preencherModelo("Oi {nome}! {data} ({valor}): {pix}", vars), "Oi Ana! 01/12/2026 (R$ 35,00): ana@pix.com");
  assert.equal(preencherModelo("{meta} atendimentos: {premio}", { meta: 10, premio: "pé grátis" }), "10 atendimentos: pé grátis");
});
