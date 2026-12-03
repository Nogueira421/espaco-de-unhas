// Lembretes de amanhã: uma lista para mandar a mensagem para cada cliente, uma por uma.
import { h, cabecalho, vazio, toast } from "../ui.js";
import { listarClientes, atendimentosEntre, obterConfig, salvarAtendimento } from "../db.js";
import { formatData, formatHora, hojeISO, somarDias, diaDaSemana } from "../logic/format.js";
import { descreverServico } from "../logic/precos.js";
import { preencherModelo, variaveisDoAtendimento, normalizarTelefone } from "../logic/whatsapp.js";
import { lembretesDeAmanha, lembreteEnviado, marcarLembreteEnviado, contarLembretesPendentes } from "../logic/lembretes.js";
import { abrirWhatsApp } from "../whats-ui.js";

export async function renderLembretes(el) {
  const hoje = hojeISO();
  const amanha = somarDias(hoje, 1);
  const [clientes, lista, config] = await Promise.all([listarClientes(), atendimentosEntre(amanha, amanha), obterConfig()]);
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const itens = lembretesDeAmanha(lista, hoje);

  el.append(
    cabecalho("Lembretes de amanhã", { voltar: `#/agenda/${hoje}` }),
    h("p", { class: "texto-suave", style: "margin-top:0" }, `${diaDaSemana(amanha)}, ${formatData(amanha)}. Toque em Enviar, mande no WhatsApp e volte para a próxima.`),
  );

  if (!itens.length) {
    el.append(vazio("Nenhum horário marcado para amanhã."));
    return;
  }

  const resumo = h("p", { class: "lembretes-resumo", role: "status" });
  const atualizarResumo = () => {
    const faltam = contarLembretesPendentes(itens, hoje, clientes);
    const semTelefone = itens.filter((a) => !normalizarTelefone(porId.get(a.clienteId)?.telefone)).length;
    const extra = semTelefone === 1 ? " 1 cliente está sem telefone." : semTelefone ? ` ${semTelefone} clientes estão sem telefone.` : "";
    resumo.textContent = (faltam ? (faltam === 1 ? "Falta enviar 1 lembrete." : `Falta enviar ${faltam} lembretes.`) : "Todos os lembretes foram enviados.") + extra;
  };

  const linha = (a) => {
    const cliente = porId.get(a.clienteId);
    const li = h("li", {});
    const desenhar = () => {
      const servico = descreverServico(a);
      const enviar = async () => {
        const texto = preencherModelo(config.mensagens.lembrete, variaveisDoAtendimento(a, cliente));
        if (!abrirWhatsApp(cliente?.telefone, texto)) return;
        try {
          const salvo = await salvarAtendimento(marcarLembreteEnviado(a));
          itens[itens.indexOf(a)] = salvo;
          a = salvo;
        } catch (e) {
          console.error(e);
          toast("Não foi possível marcar como enviado.");
        }
        desenhar();
        atualizarResumo();
      };
      let acao;
      if (!normalizarTelefone(cliente?.telefone)) {
        acao = h("a", { href: cliente ? `#/clientes/${cliente.id}` : "#/clientes", class: "lembrete-sem-telefone" }, "Sem telefone");
      } else if (lembreteEnviado(a)) {
        acao = h("span", { class: "lembrete-acoes" },
          h("span", { class: "lembrete-enviado" }, "Enviado"),
          h("button", { type: "button", class: "nav-data-hoje", onclick: enviar }, "De novo"));
      } else {
        acao = h("button", { type: "button", class: "botao botao-whats lembrete-enviar", onclick: enviar }, "Enviar");
      }
      li.replaceChildren(h("div", { class: `horario lembrete${lembreteEnviado(a) ? " lembrete-feito" : ""}` },
        h("span", { class: "unha", "aria-hidden": "true" }, formatHora(a.inicio)),
        h("span", { class: "horario-info" },
          h("span", { class: "horario-nome" }, cliente?.nome || "Cliente excluída"),
          h("span", { class: "horario-detalhe" }, `${formatHora(a.inicio)} · ${servico[0].toUpperCase()}${servico.slice(1)}`)),
        acao));
    };
    desenhar();
    return li;
  };

  atualizarResumo();
  el.append(resumo, h("ul", { class: "horarios" }, itens.map(linha)));
}
