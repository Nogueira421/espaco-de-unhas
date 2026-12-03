import test from "node:test";
import assert from "node:assert/strict";
import { lerVCard, deSeletorDeContatos, prepararImportacao } from "../app/js/logic/contatos.js";

const IPHONE = [
  "BEGIN:VCARD",
  "VERSION:3.0",
  "PRODID:-//Apple Inc.//iPhone OS 18.0//EN",
  "N:Souza;Ana Paula;;;",
  "FN:Ana Paula Souza",
  "item1.TEL;type=CELL;type=VOICE;type=pref:+55 11 98765-4321",
  "TEL;type=HOME;type=VOICE:(11) 3333-4444",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:;Bia;;;",
  "FN:Bia",
  "END:VCARD",
].join("\r\n");

const ANDROID = [
  "BEGIN:VCARD",
  "VERSION:2.1",
  "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Concei=C3=A7=C3=A3o;Maria;;;",
  "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Maria Concei=C3=A7=C3=A3o",
  "TEL;CELL:021987654321",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Lima;Carla;;;",
  "TEL;TYPE=CELL:11 91234",
  " -5678",
  "END:VCARD",
].join("\n");

test("lê contatos exportados do iPhone", () => {
  assert.deepEqual(lerVCard(IPHONE), [
    { nome: "Ana Paula Souza", telefones: ["+55 11 98765-4321", "(11) 3333-4444"] },
    { nome: "Bia", telefones: [] },
  ]);
});

test("lê contatos do Android com acento codificado, sem FN e com linha dobrada", () => {
  assert.deepEqual(lerVCard(ANDROID), [
    { nome: "Maria Conceição", telefones: ["021987654321"] },
    { nome: "Carla Lima", telefones: ["11 91234-5678"] },
  ]);
});

test("junta nome quebrado em várias linhas e não se confunde com foto", () => {
  const texto = [
    "BEGIN:VCARD",
    "VERSION:2.1",
    "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o Concei=",
    "=C3=A7=C3=A3o",
    "PHOTO;ENCODING=BASE64;JPEG:AAAA==",
    "TEL;CELL:11987654321",
    "END:VCARD",
  ].join("\r\n");
  assert.deepEqual(lerVCard(texto), [{ nome: "João Conceição", telefones: ["11987654321"] }]);
});

test("arquivo que não é de contatos não traz ninguém", () => {
  assert.deepEqual(lerVCard("isso não é um vcard"), []);
});

test("converte o resultado do seletor de contatos do Android", () => {
  assert.deepEqual(deSeletorDeContatos([{ name: ["Ana Souza"], tel: ["+55 11 98765-4321"] }, { name: [], tel: [] }]), [
    { nome: "Ana Souza", telefones: ["+55 11 98765-4321"] },
  ]);
});

test("prepara a importação: primeiro telefone válido, sem repetidas, novas primeiro e em ordem alfabética", () => {
  const existentes = [{ id: "1", nome: "Joana", telefone: "(11) 98765-4321" }, { id: "2", nome: "Bia", telefone: "" }];
  const contatos = [
    { nome: "Ana Paula Souza", telefones: ["123", "+55 11 98765-4321"] },
    { nome: "Dani", telefones: ["999"] },
    { nome: "Carla", telefones: ["11 91234-5678"] },
    { nome: "Carla de novo", telefones: ["(11) 91234-5678"] },
    { nome: "bia", telefones: [] },
    { nome: "Joana", telefones: ["(21) 90000-1111"] },
    { nome: "  ", telefones: ["(21) 90000-2222"] },
  ];
  assert.deepEqual(prepararImportacao(contatos, existentes), [
    { nome: "Carla", telefone: "11 91234-5678", jaCadastrada: false },
    { nome: "Dani", telefone: "", jaCadastrada: false },
    { nome: "Joana", telefone: "(21) 90000-1111", jaCadastrada: false },
    { nome: "Ana Paula Souza", telefone: "+55 11 98765-4321", jaCadastrada: true },
    { nome: "bia", telefone: "", jaCadastrada: true },
  ]);
});
