// Lista de clientes com busca, e a lista de clientes sumidas.
import { h, cabecalho, vazio } from "../ui.js";
import { listarClientes, listarAtendimentos, obterConfig } from "../db.js";
import { filtrarClientes } from "../logic/clientes.js";
import { clientesSumidas } from "../logic/sumidas.js";
import { agoraLocal, formatData } from "../logic/format.js";
import { preencherModelo } from "../logic/whatsapp.js";
import { botaoWhatsApp } from "../whats-ui.js";
import { abrirFormCliente } from "./cliente-form.js";
import { renderFicha } from "./cliente-ficha.js";
import { renderImportarContatos } from "./importar-contatos.js";
import { irPara } from "../nav.js";

const inicial = (nome) => (nome.trim()[0] || "?").toUpperCase();

export async function renderClientes(el, partes, query) {
  if (partes[0] === "importar") return renderImportarContatos(el);
  if (partes[0]) return renderFicha(el, partes[0]);

  const filtro = query.ver === "sumidas" ? "sumidas" : "todas";
  const [clientes, config] = await Promise.all([listarClientes(), obterConfig()]);

  const novaCliente = async () => {
    const c = await abrirFormCliente();
    if (c) irPara(`#/clientes/${c.id}`);
  };

  el.append(
    cabecalho("Clientes", { direita: h("button", { type: "button", class: "cabecalho-acao", "aria-label": "Nova cliente", onclick: novaCliente }, "+") }),
    h("div", { class: "segmentado", role: "group", "aria-label": "Mostrar" },
      h("button", { type: "button", "aria-pressed": String(filtro === "todas"), onclick: () => irPara("#/clientes") }, `Todas (${clientes.length})`),
      h("button", { type: "button", "aria-pressed": String(filtro === "sumidas"), onclick: () => irPara("#/clientes?ver=sumidas") }, "Sumidas"),
    ),
  );

  if (filtro === "sumidas") {
    const atendimentos = await listarAtendimentos();
    const sumidas = clientesSumidas(clientes, atendimentos, agoraLocal(), config.diasClienteSumida);
    el.append(h("p", { class: "texto-suave" }, `Clientes que não voltam há mais de ${config.diasClienteSumida} dias e não têm horário marcado.`));
    if (!sumidas.length) {
      el.append(vazio("Nenhuma cliente sumida. Todo mundo está voltando!"));
      return;
    }
    el.append(h("ul", { class: "lista" }, sumidas.map(({ cliente, ultimaVisita, diasSemVir }) => h("li", {},
      h("div", { class: "lista-item" },
        h("a", { href: `#/clientes/${cliente.id}`, class: "inicial", "aria-hidden": "true", tabindex: "-1" }, inicial(cliente.nome)),
        h("a", { href: `#/clientes/${cliente.id}`, class: "lista-item-texto", style: "text-decoration:none" },
          h("span", { class: "lista-item-titulo" }, cliente.nome),
          h("span", { class: "lista-item-sub" }, `Há ${diasSemVir} dias · última vez em ${formatData(ultimaVisita)}`)),
        botaoWhatsApp("Chamar", cliente.telefone, () => preencherModelo(config.mensagens.sumida, { nome: cliente.nome })),
      ),
    ))));
    return;
  }

  if (!clientes.length) {
    el.append(vazio("Você ainda não cadastrou nenhuma cliente.",
      h("div", { style: "display:grid;gap:10px;justify-items:center" },
        h("button", { type: "button", class: "botao botao-primario", onclick: novaCliente }, "Cadastrar primeira cliente"),
        h("a", { href: "#/clientes/importar", class: "botao botao-secundario" }, "Importar dos contatos do celular"))));
    return;
  }

  const busca = h("input", { type: "search", placeholder: "Buscar por nome ou telefone", "aria-label": "Buscar cliente", value: query.busca || "" });
  const lista = h("ul", { class: "lista" });
  const desenhar = () => {
    const achadas = filtrarClientes(clientes, busca.value);
    lista.replaceChildren(...(achadas.length ? achadas.map((c) => h("li", {},
      h("a", { href: `#/clientes/${c.id}`, class: "lista-item" },
        h("span", { class: "inicial", "aria-hidden": "true" }, inicial(c.nome)),
        h("span", { class: "lista-item-texto" },
          h("span", { class: "lista-item-titulo" }, c.nome),
          h("span", { class: "lista-item-sub" }, c.telefone || "Sem telefone")),
      ))) : [h("li", { class: "vazio" }, "Nenhuma cliente encontrada.")]));
  };
  busca.addEventListener("input", desenhar);
  desenhar();
  el.append(h("div", { class: "busca" }, busca), lista,
    h("p", { style: "text-align:center;margin:16px 0 90px" }, h("a", { href: "#/clientes/importar", class: "link-importar" }, "Importar dos contatos do celular")),
    h("button", { type: "button", class: "botao botao-primario acao-fixa", onclick: novaCliente }, "+ Nova cliente"));
}
