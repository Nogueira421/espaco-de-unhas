// Lembretes de amanhã: quais horários ainda precisam da mensagem de lembrete.
import { diaDe, somarDias } from "./format.js";
import { porInicio } from "./agenda.js";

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

export function contarLembretesPendentes(lista, hoje) {
  return lembretesDeAmanha(lista, hoje).filter((a) => !lembreteEnviado(a)).length;
}
