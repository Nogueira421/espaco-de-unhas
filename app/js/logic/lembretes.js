// Lembretes de amanhã: quais horários ainda precisam da mensagem de lembrete.
import { diaDe, somarDias } from "./format.js";
import { porInicio } from "./agenda.js";
import { normalizarTelefone } from "./whatsapp.js";

export function lembretesDeAmanha(lista, hoje) {
  const amanha = somarDias(hoje, 1);
  return lista.filter((a) => a.status === "marcado" && diaDe(a.inicio) === amanha).sort(porInicio);
}

// Guarda para qual data e hora o lembrete foi mandado: se o horário mudar, ele volta a ficar pendente.
export function lembreteEnviado(a) {
  return a.lembreteEnviadoPara === a.inicio;
}

export function marcarLembreteEnviado(a) {
  return { ...a, lembreteEnviadoPara: a.inicio };
}

// Só conta quem tem telefone válido: sem telefone não dá para mandar.
export function contarLembretesPendentes(lista, hoje, clientes) {
  const comTelefone = new Set(clientes.filter((c) => normalizarTelefone(c.telefone)).map((c) => c.id));
  return lembretesDeAmanha(lista, hoje).filter((a) => !lembreteEnviado(a) && comTelefone.has(a.clienteId)).length;
}
