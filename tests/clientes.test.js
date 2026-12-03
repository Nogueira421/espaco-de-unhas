import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrarClientes, resumoCliente } from "../app/js/logic/clientes.js";

const lista = [
  { id: "1", nome: "Ána Souza", telefone: "(11) 98765-4321" },
  { id: "2", nome: "Beatriz Lima", telefone: "21 99999-0000" },
];

test("busca ignora acentos e maiúsculas", () => {
  assert.deepEqual(filtrarClientes(lista, "ana").map((c) => c.id), ["1"]);
  assert.deepEqual(filtrarClientes(lista, "LIMA").map((c) => c.id), ["2"]);
});

test("busca por telefone só com números", () => {
  assert.deepEqual(filtrarClientes(lista, "98765").map((c) => c.id), ["1"]);
  assert.deepEqual(filtrarClientes(lista, "99999 0000").map((c) => c.id), ["2"]);
});

test("busca vazia devolve todas", () => {
  assert.equal(filtrarClientes(lista, "  ").length, 2);
});

test("resumo da cliente: total pago e última visita feita", () => {
  const ats = [
    { inicio: "2026-11-01T09:00", status: "feito", pago: true, valorCentavos: 3500 },
    { inicio: "2026-11-20T09:00", status: "feito", pago: false, valorCentavos: 6500 },
    { inicio: "2026-11-25T09:00", status: "faltou", pago: true, valorCentavos: 2000 },
    { inicio: "2026-11-26T09:00", status: "cancelado", pago: true, valorCentavos: 9900 },
    { inicio: "2026-12-10T09:00", status: "marcado", pago: false, valorCentavos: 3500 },
  ];
  assert.deepEqual(resumoCliente(ats), { totalCentavos: 5500, ultimaVisita: "2026-11-20" });
  assert.deepEqual(resumoCliente([]), { totalCentavos: 0, ultimaVisita: null });
});
