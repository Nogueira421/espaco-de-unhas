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

const EXTRAS = [
  { id: "gel", nome: "Esmaltação em gel", precoCentavos: 2000, duracaoMin: 15, diasManutencao: 21 },
  { id: "deco", nome: "Decoração", precoCentavos: 1000, duracaoMin: 10, diasManutencao: 0 },
];

test("extras somam no preço e na duração; extra que não existe mais é ignorado", () => {
  const t = CONFIG_PADRAO.tabelaPrecos;
  assert.deepEqual(precoPara({ mao: true, pe: false, extras: [{ id: "gel" }, { id: "deco" }] }, t, EXTRAS), { valorCentavos: 6500, duracaoMin: 70 });
  assert.deepEqual(precoPara({ mao: true, pe: false, extras: [{ id: "sumiu" }] }, t, EXTRAS), { valorCentavos: 3500, duracaoMin: 45 });
  assert.deepEqual(precoPara({ mao: true, pe: true }, t, EXTRAS), { valorCentavos: 6500, duracaoMin: 90 });
});

test("descrição do serviço inclui os extras", () => {
  assert.equal(descreverServico({ mao: true, pe: false, extras: [{ id: "gel", nome: "Esmaltação em gel" }] }), "mão + esmaltação em gel");
  assert.equal(descreverServico({ mao: true, pe: true, extras: [{ id: "gel", nome: "Gel" }, { id: "deco", nome: "Decoração" }] }), "mão e pé + gel e decoração");
});

test("config nova tem padrões para extras, Pix, meta, retorno, fidelidade, horário e mensagens", () => {
  const c = completarConfig({});
  assert.deepEqual(c.extras.map((e) => e.id), ["gel", "alongamento", "blindagem", "decoracao"]);
  assert.equal(c.chavePix, "");
  assert.equal(c.metaMensalCentavos, 0);
  assert.equal(c.diasRetorno, 21);
  assert.deepEqual(c.fidelidade, { ativa: false, meta: 10, premio: "1 mão grátis" });
  assert.deepEqual(c.horarioTrabalho, { dias: [2, 3, 4, 5, 6], inicio: "09:00", fim: "18:00", intervaloMin: 60 });
  for (const m of ["cobranca", "retorno", "aniversario", "fidelidade", "vaga"]) assert.ok(c.mensagens[m], m);
});

test("config salva é respeitada e valores estranhos voltam ao padrão", () => {
  const c = completarConfig({
    extras: [{ id: "x", nome: "Spa dos pés", precoCentavos: 3000, duracaoMin: 30, diasManutencao: 0 }],
    chavePix: "ana@email.com", metaMensalCentavos: 300000, diasRetorno: 15,
    fidelidade: { ativa: true, meta: 8, premio: "Pé grátis" },
    horarioTrabalho: { dias: [1, 2], inicio: "08:00", fim: "17:00", intervaloMin: 30 },
  });
  assert.equal(c.extras[0].nome, "Spa dos pés");
  assert.equal(c.chavePix, "ana@email.com");
  assert.equal(c.metaMensalCentavos, 300000);
  assert.equal(c.diasRetorno, 15);
  assert.deepEqual(c.fidelidade, { ativa: true, meta: 8, premio: "Pé grátis" });
  assert.deepEqual(c.horarioTrabalho.dias, [1, 2]);
  const ruim = completarConfig({ extras: [{ nome: 1 }], diasRetorno: "x", fidelidade: { meta: 0 }, horarioTrabalho: { inicio: "25:00" } });
  assert.equal(ruim.extras.length, 4);
  assert.equal(ruim.diasRetorno, 21);
  assert.equal(ruim.fidelidade.meta, 10);
  assert.equal(ruim.horarioTrabalho.inicio, "09:00");
});
