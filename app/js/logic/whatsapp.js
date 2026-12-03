// Links do WhatsApp com mensagem pronta. Nada é enviado automaticamente.
import { formatData, formatHora, diaDe, somarDias, formatBRL } from "./format.js";
import { descreverServico } from "./precos.js";

export function normalizarTelefone(texto) {
  if (typeof texto !== "string") return null;
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "");
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith("55")) return digitos;
  return null;
}

export function preencherModelo(modelo, vars = {}) {
  const valores = { ...vars, nome: (vars.nome || "").trim().split(/\s+/)[0] || "" };
  return modelo.replace(/\{(nome|data|hora|servico|valor|pix|meta|premio)\}/g, (_, chave) => valores[chave] ?? "");
}

export function linkWhatsApp(telefone, texto) {
  const numero = normalizarTelefone(telefone);
  if (!numero) return null;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export function variaveisDoAtendimento(atendimento, cliente) {
  return {
    nome: cliente?.nome || "",
    data: formatData(atendimento.inicio),
    hora: formatHora(atendimento.inicio),
    servico: descreverServico(atendimento),
    valor: formatBRL(atendimento.valorCentavos),
  };
}

export function modeloParaAtendimento(atendimento, hoje) {
  return diaDe(atendimento.inicio) === somarDias(hoje, 1) ? "lembrete" : "confirmacao";
}
