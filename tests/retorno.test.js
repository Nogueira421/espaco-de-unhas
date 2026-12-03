import test from "node:test";
import assert from "node:assert/strict";
import { clientesParaRetorno } from "../app/js/logic/retorno.js";
import { aniversariantesDoMes, aniversarioValido, ehAniversarioHoje } from "../app/js/logic/aniversario.js";

const cfg = {
  diasRetorno: 21,
  diasClienteSumida: 30,
  extras: [{ id: "along", nome: "Alongamento", precoCentavos: 8000, duracaoMin: 60, diasManutencao: 15 }],
};
const at = (clienteId, inicio, extra = {}) => ({ clienteId, inicio, status: "feito", mao: true, pe: false, valorCentavos: 3500, ...extra });

test("retorno: quem passou do prazo e ainda não sumiu, sem horário marcado", () => {
  const clientes = [{ id: "ana", nome: "Ana" }, { id: "bia", nome: "Bia" }, { id: "carla", nome: "Carla" }, { id: "dani", nome: "Dani" }, { id: "eva", nome: "Eva" }];
  const lista = [
    at("ana", "2026-11-10T10:00"), // 23 dias: passou de 21
    at("bia", "2026-11-20T10:00"), // 13 dias: ainda não
    at("carla", "2026-11-15T10:00", { extras: [{ id: "along", nome: "Alongamento" }] }), // 18 dias: alongamento é 15
    at("dani", "2026-10-01T10:00"), // 63 dias: já é sumida
    at("eva", "2026-11-05T10:00"), // 28 dias, mas tem horário marcado
    at("eva", "2026-12-10T10:00", { status: "marcado" }),
  ];
  const r = clientesParaRetorno(clientes, lista, "2026-12-03T08:00", cfg);
  assert.deepEqual(r.map((x) => [x.cliente.id, x.diasSemVir, x.prazo]), [["ana", 23, 21], ["carla", 18, 15]]);
  assert.equal(r[1].ultimo.extras[0].nome, "Alongamento");
});

test("aniversário: valida dia e mês", () => {
  assert.equal(aniversarioValido("12-03"), true);
  assert.equal(aniversarioValido("02-29"), true);
  assert.equal(aniversarioValido("02-30"), false);
  assert.equal(aniversarioValido("13-01"), false);
  assert.equal(aniversarioValido(""), false);
});

test("aniversariantes do mês em ordem de dia, e quem faz hoje", () => {
  const clientes = [
    { id: "a", nome: "Ana", aniversario: "12-20" },
    { id: "b", nome: "Bia", aniversario: "12-03" },
    { id: "c", nome: "Carla", aniversario: "11-03" },
    { id: "d", nome: "Dani" },
  ];
  assert.deepEqual(aniversariantesDoMes(clientes, "2026-12-03").map((c) => c.nome), ["Bia", "Ana"]);
  assert.equal(ehAniversarioHoje(clientes[1], "2026-12-03"), true);
  assert.equal(ehAniversarioHoje(clientes[0], "2026-12-03"), false);
});
