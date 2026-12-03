import test from "node:test";
import assert from "node:assert/strict";
import { lembretesDeAmanha, lembreteEnviado, marcarLembreteEnviado, contarLembretesPendentes } from "../app/js/logic/lembretes.js";

const at = (id, inicio, extra = {}) => ({ id, clienteId: "c" + id, inicio, status: "marcado", mao: true, pe: false, valorCentavos: 3500, duracaoMin: 45, ...extra });

test("lembretes de amanhã: só horários marcados do dia seguinte, em ordem de hora", () => {
  const lista = [
    at("1", "2026-12-04T15:00"),
    at("2", "2026-12-04T09:00"),
    at("3", "2026-12-03T10:00"),
    at("4", "2026-12-05T10:00"),
    at("5", "2026-12-04T11:00", { status: "cancelado" }),
    at("6", "2026-12-04T12:00", { status: "feito" }),
  ];
  assert.deepEqual(lembretesDeAmanha(lista, "2026-12-03").map((a) => a.id), ["2", "1"]);
});

test("lembrete conta como enviado só para a data e hora em que foi mandado", () => {
  const a = at("1", "2026-12-04T15:00");
  assert.equal(lembreteEnviado(a), false);
  const enviado = marcarLembreteEnviado(a);
  assert.equal(enviado.lembreteEnviadoPara, "2026-12-04T15:00");
  assert.equal(lembreteEnviado(enviado), true);
  assert.equal(lembreteEnviado({ ...enviado, inicio: "2026-12-04T16:00" }), false);
});

test("conta os lembretes de amanhã que ainda faltam enviar", () => {
  const lista = [
    marcarLembreteEnviado(at("1", "2026-12-04T15:00")),
    at("2", "2026-12-04T09:00"),
    at("3", "2026-12-04T10:00"),
    at("4", "2026-12-05T10:00"),
  ];
  const clientes = [
    { id: "c1", telefone: "(11) 90000-0001" },
    { id: "c2", telefone: "(11) 90000-0002" },
    { id: "c3", telefone: "" },
  ];
  assert.equal(contarLembretesPendentes(lista, "2026-12-03", clientes), 1);
});
