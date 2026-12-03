import { test } from "node:test";
import assert from "node:assert/strict";
import { CONFIG_PADRAO, completarConfig } from "../app/js/logic/defaults.js";
import { precoPara, descreverServico, validarAtendimento } from "../app/js/logic/precos.js";

const t = CONFIG_PADRAO.tabelaPrecos;
const base = { clienteId: "c", mao: true, pe: false, inicio: "2026-12-03T09:00", duracaoMin: 45, valorCentavos: 3500 };

test("valor vem da tabela: só mão, só pé, mão + pé", () => {
  assert.deepEqual(precoPara({ mao: true, pe: false }, t), { valorCentavos: 3500, duracaoMin: 45 });
  assert.deepEqual(precoPara({ mao: false, pe: true }, t), { valorCentavos: 4000, duracaoMin: 50 });
  assert.deepEqual(precoPara({ mao: true, pe: true }, t), { valorCentavos: 6500, duracaoMin: 90 });
});

test("sem mão nem pé não tem preço", () => {
  assert.equal(precoPara({ mao: false, pe: false }, t), null);
});

test("descreve o serviço em português", () => {
  assert.equal(descreverServico({ mao: true, pe: false }), "mão");
  assert.equal(descreverServico({ mao: false, pe: true }), "pé");
  assert.equal(descreverServico({ mao: true, pe: true }), "mão e pé");
});

test("atendimento válido não tem erros", () => {
  assert.deepEqual(validarAtendimento(base), []);
});

test("atendimento sem mão nem pé é recusado", () => {
  assert.ok(validarAtendimento({ ...base, mao: false, pe: false }).includes("Escolha mão, pé ou os dois."));
});

test("outros erros de validação", () => {
  assert.ok(validarAtendimento({ ...base, clienteId: "" }).includes("Escolha a cliente."));
  assert.ok(validarAtendimento({ ...base, inicio: "" }).includes("Escolha a data e a hora."));
  assert.ok(validarAtendimento({ ...base, valorCentavos: -1 }).includes("O valor não pode ser negativo."));
  assert.ok(validarAtendimento({ ...base, valorCentavos: null }).includes("Digite um valor válido."));
  assert.ok(validarAtendimento({ ...base, duracaoMin: 0 }).includes("A duração precisa ser maior que zero."));
});

test("config padrão tem os valores do design", () => {
  assert.equal(CONFIG_PADRAO.diasClienteSumida, 30);
  assert.equal(CONFIG_PADRAO.precosConfirmados, false);
  assert.equal(CONFIG_PADRAO.ultimoBackupEm, null);
  assert.equal(CONFIG_PADRAO.mensagens.sumida, "Oi {nome}! Faz um tempinho que não te vejo. Bora marcar suas unhas? 💅");
});

test("tema: automático por padrão e só aceita valores conhecidos", () => {
  assert.equal(CONFIG_PADRAO.tema, "auto");
  assert.equal(completarConfig({}).tema, "auto");
  assert.equal(completarConfig({ tema: "escuro" }).tema, "escuro");
  assert.equal(completarConfig({ tema: "claro" }).tema, "claro");
  assert.equal(completarConfig({ tema: "roxo" }).tema, "auto");
});
