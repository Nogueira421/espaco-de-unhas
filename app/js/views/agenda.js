// Agenda: dia (padrão) e semana.
import { h, vazio } from "../ui.js";
import { listarClientes, atendimentosEntre, obterConfig, listarItens, bloqueiosEntre } from "../db.js";
import { itemBloqueio, abrirBloqueio, abrirVagas } from "./bloqueios-vagas.js";
import { porInicio } from "../logic/agenda.js";
import { porNoCalendario } from "../calendario-ui.js";
import { renderEspera } from "./espera.js";
import { ehAniversarioHoje } from "../logic/aniversario.js";
import { preencherModelo } from "../logic/whatsapp.js";
import { botaoWhatsApp } from "../whats-ui.js";
import { faixaBackup } from "../backup-ui.js";
import { formatBRL, formatData, formatHora, hojeISO, somarDias, diaDaSemana, agoraLocal } from "../logic/format.js";
import { atendimentosDoDia, semanaDe, totaisDoDia } from "../logic/agenda.js";
import { renderFormAtendimento } from "./atendimento-form.js";
import { abrirDetalheAtendimento } from "./atendimento-detalhe.js";
import { itemHorario } from "./item-horario.js";
import { renderLembretes } from "./lembretes.js";
import { contarLembretesPendentes } from "../logic/lembretes.js";
import { irPara, atualizarTela } from "../nav.js";

const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/;

export async function renderAgenda(el, partes, query) {
  if (partes[0] === "novo") return renderFormAtendimento(el, { clienteId: query.cliente, dia: query.dia });
  if (partes[0] === "editar" && partes[1]) return renderFormAtendimento(el, { id: partes[1] });
  if (partes[0] === "lembretes") return renderLembretes(el);
  if (partes[0] === "espera") return renderEspera(el, query);

  const dia = DIA_VALIDO.test(partes[0] || "") ? partes[0] : hojeISO();
  const modo = query.ver === "semana" ? "semana" : "dia";
  const hoje = hojeISO();
  const semana = semanaDe(dia);
  const amanha = somarDias(hoje, 1);
  const mostrarLembretes = modo === "dia" && dia === hoje;
  const [clientes, lista, config, deAmanha, espera] = await Promise.all([
    listarClientes(),
    modo === "semana" ? atendimentosEntre(semana[0], semana[6]) : atendimentosEntre(dia, dia),
    obterConfig(),
    mostrarLembretes ? atendimentosEntre(amanha, amanha) : [],
    listarItens("espera"),
  ]);
  const bloqueios = modo === "semana" ? await bloqueiosEntre(semana[0], semana[6]) : await bloqueiosEntre(dia, dia);
  const porId = new Map(clientes.map((c) => [c.id, c]));

  const passo = modo === "semana" ? 7 : 1;
  const sufixo = modo === "semana" ? "?ver=semana" : "";
  const titulo = modo === "semana"
    ? `${formatData(semana[0]).slice(0, 5)} a ${formatData(semana[6]).slice(0, 5)}`
    : dia === hoje ? "Hoje" : dia === somarDias(hoje, 1) ? "Amanhã" : dia === somarDias(hoje, -1) ? "Ontem" : formatData(dia).slice(0, 5);
  const subtitulo = modo === "semana" ? "Semana" : `${diaDaSemana(dia)}, ${formatData(dia)}`;

  el.append(
    h("div", { class: "nav-data" },
      h("button", { type: "button", class: "nav-data-seta", "aria-label": modo === "semana" ? "Semana anterior" : "Dia anterior", onclick: () => irPara(`#/agenda/${somarDias(dia, -passo)}${sufixo}`) }, "‹"),
      h("div", { class: "nav-data-rotulo" },
        h("h1", { class: "nav-data-grande", style: "margin:0" }, titulo),
        h("span", { class: "nav-data-pequeno" }, subtitulo),
        (modo === "dia" ? dia !== hoje : !semana.includes(hoje))
          ? h("button", { type: "button", class: "nav-data-hoje", onclick: () => irPara(`#/agenda/${hoje}${sufixo}`) }, "Voltar para hoje") : ""),
      h("button", { type: "button", class: "nav-data-seta", "aria-label": modo === "semana" ? "Próxima semana" : "Próximo dia", onclick: () => irPara(`#/agenda/${somarDias(dia, passo)}${sufixo}`) }, "›"),
    ),
    h("div", { class: "segmentado", role: "group", "aria-label": "Visão" },
      h("button", { type: "button", "aria-pressed": String(modo === "dia"), onclick: () => irPara(`#/agenda/${dia}`) }, "Dia"),
      h("button", { type: "button", "aria-pressed": String(modo === "semana"), onclick: () => irPara(`#/agenda/${dia}?ver=semana`) }, "Semana"),
    ),
  );

  const aviso = faixaBackup(config);
  if (aviso) el.append(aviso);

  if (mostrarLembretes) {
    for (const c of clientes.filter((x) => ehAniversarioHoje(x, hoje))) {
      el.append(h("div", { class: "faixa", role: "status" },
        h("p", {}, `Hoje é aniversário de ${c.nome} 🎂`),
        botaoWhatsApp("Mandar parabéns", c.telefone, () => preencherModelo(config.mensagens.aniversario, { nome: c.nome }))));
    }
  }

  const faltam = mostrarLembretes ? contarLembretesPendentes(deAmanha, hoje, clientes) : 0;
  if (faltam) {
    el.append(h("div", { class: "faixa", role: "status" },
      h("p", {}, faltam === 1 ? "1 lembrete de amanhã para enviar." : `${faltam} lembretes de amanhã para enviar.`),
      h("a", { href: "#/agenda/lembretes", class: "botao botao-whats" }, "Enviar lembretes")));
  }

  if (modo === "semana") {
    el.append(h("ul", { class: "semana" }, semana.map((d) => {
      const doDia = atendimentosDoDia(lista, d).filter((a) => a.status !== "cancelado");
      const folga = bloqueios.find((b) => b.inicio <= `${d}T00:00` && b.fim >= `${d}T23:59`);
      const horas = folga && !doDia.length ? folga.motivo : doDia.map((a) => `${formatHora(a.inicio)} ${(porId.get(a.clienteId)?.nome || "").split(" ")[0]}`).join(" · ");
      return h("li", {}, h("button", {
        type: "button", class: "semana-dia", "aria-current": d === hoje ? "date" : false,
        onclick: () => irPara(`#/agenda/${d}`),
      },
        h("span", {}, h("span", { class: "semana-num" }, d.slice(8)), h("span", { class: "semana-nome" }, diaDaSemana(d).slice(0, 3))),
        h("span", { class: "semana-horarios" }, horas || "Livre"),
        h("span", { class: "semana-qtd" }, doDia.length ? String(doDia.length) : ""),
      ));
    })));
  } else {
    const doDia = atendimentosDoDia(lista, dia);
    const linhas = [...doDia.map((a) => ({ inicio: a.inicio, el: () => itemHorario(a, porId.get(a.clienteId), () => abrirDetalheAtendimento(a.id, atualizarTela)) })),
      ...bloqueios.map((b) => ({ inicio: b.inicio < `${dia}T00:00` ? `${dia}T00:00` : b.inicio, el: () => itemBloqueio(b) }))].sort(porInicio);
    if (linhas.length) el.append(h("ul", { class: "horarios" }, linhas.map((l) => l.el())));
    if (!doDia.length) {
      if (!bloqueios.length) el.append(vazio(dia < hoje ? "Nenhum horário neste dia." : "Nenhum horário marcado. Toque em Novo horário para marcar."));
    } else {
      const { previstoCentavos, recebidoCentavos } = totaisDoDia(lista, dia);
      el.append(h("div", { class: "totais" },
        h("div", { class: "total" }, h("span", { class: "total-rotulo" }, "Previsto"), h("span", { class: "total-valor" }, formatBRL(previstoCentavos))),
        h("div", { class: "total" }, h("span", { class: "total-rotulo" }, "Recebido"), h("span", { class: "total-valor" }, formatBRL(recebidoCentavos))),
      ));
    }
  }

  const naEspera = espera.filter((e) => clientes.some((c) => c.id === e.clienteId)).length;
  el.append(h("div", { class: "links-agenda" },
    h("button", { type: "button", class: "link-botao", onclick: abrirVagas }, "Vagas da semana"),
    h("a", { href: "#/agenda/espera" }, naEspera ? `Lista de espera (${naEspera})` : "Lista de espera"),
    h("button", { type: "button", class: "link-botao", onclick: () => abrirBloqueio(dia) }, "Bloquear horário"),
    h("button", {
      type: "button", class: "link-botao",
      onclick: async () => {
        const proximos = (await atendimentosEntre(hoje, somarDias(hoje, 6))).filter((a) => a.status === "marcado" && a.inicio > agoraLocal()).sort(porInicio);
        porNoCalendario(proximos, porId);
      },
    }, "Semana no calendário")));

  el.append(h("a", { href: `#/agenda/novo?dia=${dia}`, class: "botao botao-primario acao-fixa" }, "+ Novo horário"));
}
