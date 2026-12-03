import test from "node:test";
import assert from "node:assert/strict";
import { gerarICS } from "../app/js/logic/calendario.js";

test("gera evento de calendário com aviso 1 hora antes e na véspera", () => {
  const ics = gerarICS([{
    uid: "a1", inicio: "2026-12-04T09:00", duracaoMin: 90,
    titulo: "Unhas: Ana Souza", descricao: "Mão e pé; R$ 65,00, pagar no Pix",
  }], "2026-12-03T12:00:00.000Z");
  const linhas = ics.split("\r\n");
  assert.equal(linhas[0], "BEGIN:VCALENDAR");
  assert.ok(linhas.includes("UID:a1@minhas-unhas"));
  assert.ok(linhas.includes("DTSTAMP:20261203T120000Z"));
  assert.ok(linhas.includes("DTSTART:20261204T090000"));
  assert.ok(linhas.includes("DTEND:20261204T103000"));
  assert.ok(linhas.includes("SUMMARY:Unhas: Ana Souza"));
  assert.ok(linhas.includes("DESCRIPTION:Mão e pé\\; R$ 65\\,00\\, pagar no Pix"));
  assert.ok(linhas.includes("TRIGGER:-PT1H"));
  assert.ok(linhas.includes("TRIGGER:-P1D"));
  assert.equal(linhas.filter((l) => l === "BEGIN:VEVENT").length, 1);
  assert.equal(linhas.at(-2), "END:VCALENDAR");
});

test("horário que passa da meia-noite termina no dia seguinte", () => {
  const ics = gerarICS([{ uid: "x", inicio: "2026-12-31T23:30", duracaoMin: 60, titulo: "t", descricao: "" }], "2026-12-03T12:00:00.000Z");
  assert.ok(ics.includes("DTEND:20270101T003000"));
});
