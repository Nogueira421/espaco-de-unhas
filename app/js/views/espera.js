// Lista de espera: quem quer um encaixe. Quando abre uma vaga, avisa pelo WhatsApp.
import { h, cabecalho, vazio, toast, abrirFolha, campo, confirmar, umaVezPorVez } from "../ui.js";
import { listarClientes, listarItens, salvarItem, excluirItem, obterConfig } from "../db.js";
import { formatData, formatHora, hojeISO, diaDaSemana } from "../logic/format.js";
import { filtrarClientes } from "../logic/clientes.js";
import { preencherModelo } from "../logic/whatsapp.js";
import { botaoWhatsApp } from "../whats-ui.js";
import { atualizarTela } from "../nav.js";

const INICIO_VALIDO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export async function renderEspera(el, query) {
  const [clientes, espera, config] = await Promise.all([listarClientes(), listarItens("espera"), obterConfig()]);
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const vaga = INICIO_VALIDO.test(query.vaga || "") ? query.vaga : null;
  const itens = espera.filter((e) => porId.has(e.clienteId)).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));

  el.append(cabecalho("Lista de espera", { voltar: `#/agenda/${hojeISO()}` }));
  if (vaga) {
    el.append(h("div", { class: "faixa", role: "status" },
      h("p", {}, `Vaga aberta: ${diaDaSemana(vaga.slice(0, 10))}, ${formatData(vaga).slice(0, 5)} às ${formatHora(vaga)}. Avise quem está esperando.`)));
  } else {
    el.append(h("p", { class: "texto-suave", style: "margin-top:0" }, "Quem quer um encaixe. Quando um horário for cancelado, o app lembra de avisar quem está aqui."));
  }

  if (!itens.length) {
    el.append(vazio("Ninguém na lista de espera."));
  } else {
    el.append(h("ul", { class: "lista" }, itens.map((e) => {
      const cliente = porId.get(e.clienteId);
      const texto = vaga
        ? preencherModelo(config.mensagens.vaga, { nome: cliente.nome, data: formatData(vaga), hora: formatHora(vaga) })
        : preencherModelo("Oi {nome}! ", { nome: cliente.nome });
      const remover = async () => {
        if (!(await confirmar(`Tirar ${cliente.nome} da lista de espera?`, { sim: "Tirar da lista" }))) return;
        await excluirItem("espera", e.id);
        toast("Tirada da lista");
        atualizarTela();
      };
      return h("li", {}, h("div", { class: "lista-item" },
        h("a", { href: `#/clientes/${cliente.id}`, class: "lista-item-texto", style: "text-decoration:none" },
          h("span", { class: "lista-item-titulo" }, cliente.nome),
          h("span", { class: "lista-item-sub" }, e.observacao || `Desde ${formatData(e.criadoEm.slice(0, 10)).slice(0, 5)}`)),
        botaoWhatsApp(vaga ? "Avisar" : "WhatsApp", cliente.telefone, () => texto),
        h("button", { type: "button", class: "extra-remover", "aria-label": `Tirar ${cliente.nome} da lista`, onclick: remover }, "×"),
      ));
    })));
  }

  el.append(h("button", { type: "button", class: "botao botao-primario acao-fixa", onclick: () => adicionar(clientes, itens) }, "+ Pôr na lista de espera"));
}

function adicionar(clientes, itens) {
  const naLista = new Set(itens.map((e) => e.clienteId));
  let escolhida = null;
  abrirFolha((fechar) => {
    const busca = h("input", { type: "search", placeholder: "Digite o nome da cliente", "aria-label": "Buscar cliente", autocomplete: "off" });
    const resultados = h("ul", { class: "lista", style: "margin:8px 0 12px" });
    const obs = h("input", { type: "text", placeholder: "Ex.: só de manhã, qualquer sábado" });
    const erro = h("span", { class: "campo-erro", role: "alert" });
    const mostrar = () => {
      const achadas = filtrarClientes(clientes, busca.value).filter((c) => !naLista.has(c.id)).slice(0, 5);
      resultados.replaceChildren(...achadas.map((c) => h("li", {}, h("button", {
        type: "button", class: "lista-item", "aria-pressed": String(escolhida?.id === c.id),
        onclick: () => { escolhida = c; mostrar(); },
      }, h("span", { class: "lista-item-texto" }, h("span", { class: "lista-item-titulo" }, (escolhida?.id === c.id ? "✓ " : "") + c.nome))))));
      if (!achadas.length) resultados.replaceChildren(h("li", { class: "lista-item texto-suave" }, "Nenhuma cliente com esse nome fora da lista."));
    };
    busca.addEventListener("input", mostrar);
    mostrar();
    const salvar = umaVezPorVez(async () => {
      if (!escolhida) { erro.textContent = "Escolha a cliente."; return; }
      await salvarItem("espera", { clienteId: escolhida.id, observacao: obs.value.trim() });
      toast(`${escolhida.nome.split(" ")[0]} está na lista de espera`);
      fechar();
      atualizarTela();
    });
    return h("div", {},
      h("h2", { class: "folha-titulo" }, "Pôr na lista de espera"),
      busca, resultados,
      campo("Preferência (opcional)", obs),
      erro,
      h("div", { class: "botoes-linha" },
        h("button", { type: "button", class: "botao botao-secundario", onclick: fechar }, "Cancelar"),
        h("button", { type: "button", class: "botao botao-primario", onclick: salvar }, "Pôr na lista")));
  });
}
