import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizarTelefone, preencherModelo, linkWhatsApp, variaveisDoAtendimento, modeloParaAtendimento,
} from "../app/js/logic/whatsapp.js";

test("normaliza telefones digitados de vários jeitos", () => {
  assert.equal(normalizarTelefone("(11) 98765-4321"), "5511987654321");
  assert.equal(normalizarTelefone("+55 11 98765 4321"), "5511987654321");
  assert.equal(normalizarTelefone("011987654321"), "5511987654321");
  assert.equal(normalizarTelefone("11 98765.4321"), "5511987654321");
  assert.equal(normalizarTelefone("1132654321"), "551132654321");
});

test("telefone sem DDD, vazio ou estranho é inválido", () => {
  assert.equal(normalizarTelefone("987654321"), null);
  assert.equal(normalizarTelefone(""), null);
  assert.equal(normalizarTelefone(undefined), null);
  assert.equal(normalizarTelefone("abc"), null);
  assert.equal(normalizarTelefone("12345678901234"), null);
});

test("preenche o modelo com o primeiro nome", () => {
  assert.equal(
    preencherModelo("Oi {nome}! {data} às {hora}", { nome: "Ana Souza", data: "03/12/2026", hora: "09:00" }),
    "Oi Ana! 03/12/2026 às 09:00",
  );
  assert.equal(preencherModelo("Oi {nome}, {servico}", { nome: "  Bia  " }), "Oi Bia, ");
});

test("monta o link do WhatsApp", () => {
  assert.equal(linkWhatsApp("(11) 98765-4321", "Oi Ana! 💅"), "https://wa.me/5511987654321?text=Oi%20Ana!%20%F0%9F%92%85");
  assert.equal(linkWhatsApp("", "x"), null);
});

test("variáveis a partir do atendimento", () => {
  const a = { inicio: "2026-12-04T14:30", mao: true, pe: true, valorCentavos: 6500 };
  assert.deepEqual(variaveisDoAtendimento(a, { nome: "Carla Lima" }), {
    nome: "Carla Lima", data: "04/12/2026", hora: "14:30", servico: "mão e pé", valor: "R$ 65,00",
  });
});


test("horário de amanhã usa o lembrete; outros usam a confirmação", () => {
  assert.equal(modeloParaAtendimento({ inicio: "2026-12-04T09:00" }, "2026-12-03"), "lembrete");
  assert.equal(modeloParaAtendimento({ inicio: "2026-12-03T15:00" }, "2026-12-03"), "confirmacao");
  assert.equal(modeloParaAtendimento({ inicio: "2026-12-10T09:00" }, "2026-12-03"), "confirmacao");
  assert.equal(modeloParaAtendimento({ inicio: "2027-01-01T09:00" }, "2026-12-31"), "lembrete");
});
