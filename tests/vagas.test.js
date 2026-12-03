import test from "node:test";
import assert from "node:assert/strict";
import { vagasDaSemana, textoVagas, bloqueiosQueChocam } from "../app/js/logic/vagas.js";

// 2026-12-03 é quinta-feira.
const horario = { dias: [4, 5, 6], inicio: "09:00", fim: "13:00", intervaloMin: 60 };
const at = (inicio, duracaoMin = 60, status = "marcado") => ({ inicio, duracaoMin, status });

test("vagas: horários livres nos dias de trabalho, sem passado, sem horário ocupado nem bloqueio", () => {
  const atendimentos = [
    at("2026-12-04T09:00", 90), // sexta 9h–10h30 ocupa as vagas de 9h e 10h
    at("2026-12-04T12:00", 60, "cancelado"), // cancelado não ocupa
  ];
  const bloqueios = [
    { inicio: "2026-12-05T00:00", fim: "2026-12-05T23:59", motivo: "Folga" }, // sábado inteiro
  ];
  const v = vagasDaSemana({ hoje: "2026-12-03", agora: "2026-12-03T10:30", horario, atendimentos, bloqueios });
  assert.deepEqual(v, [
    { dia: "2026-12-03", horas: ["11:00", "12:00"] },
    { dia: "2026-12-04", horas: ["11:00", "12:00"] },
  ]); // sábado é folga; a semana vai até quarta (09/12), dia sem trabalho
  const longa = vagasDaSemana({ hoje: "2026-12-03", agora: "2026-12-03T10:30", horario, atendimentos, bloqueios, dias: 8 });
  assert.deepEqual(longa.at(-1), { dia: "2026-12-10", horas: ["09:00", "10:00", "11:00", "12:00"] });
});

test("texto das vagas para divulgar", () => {
  const texto = textoVagas([
    { dia: "2026-12-04", horas: ["09:00", "14:30"] },
    { dia: "2026-12-05", horas: ["10:00"] },
  ]);
  assert.equal(texto, "Vagas da semana 💅\nSex 04/12: 9h, 14h30\nSáb 05/12: 10h\nChama no WhatsApp para marcar!");
  assert.equal(textoVagas([]), "");
});

test("bloqueio que se sobrepõe ao horário é encontrado", () => {
  const bloqueios = [{ inicio: "2026-12-04T12:00", fim: "2026-12-04T13:00", motivo: "Almoço" }];
  assert.equal(bloqueiosQueChocam({ inicio: "2026-12-04T11:30", duracaoMin: 45 }, bloqueios).length, 1);
  assert.equal(bloqueiosQueChocam({ inicio: "2026-12-04T13:00", duracaoMin: 45 }, bloqueios).length, 0);
  assert.equal(bloqueiosQueChocam({ inicio: "2026-12-04T11:00", duracaoMin: 60 }, bloqueios).length, 0);
});
