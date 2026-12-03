// Importar clientes dos contatos do celular: seletor do Android ou arquivo .vcf (iPhone e Android).
import { h, cabecalho, toast, umaVezPorVez } from "../ui.js";
import { listarClientes, salvarCliente } from "../db.js";
import { lerVCard, deSeletorDeContatos, prepararImportacao } from "../logic/contatos.js";
import { semAcento } from "../logic/format.js";
import { irPara } from "../nav.js";

const temSeletor = () => "contacts" in navigator && typeof navigator.contacts?.select === "function";

export async function renderImportarContatos(el) {
  const area = h("div", {});
  el.append(cabecalho("Importar contatos", { voltar: "#/clientes" }), area);

  const mostrarEscolha = () => {
    const arquivo = h("input", { type: "file", accept: ".vcf,text/vcard,text/x-vcard", style: "display:none" });
    arquivo.addEventListener("change", async () => {
      const f = arquivo.files?.[0];
      if (!f) return;
      const contatos = lerVCard(await f.text());
      if (!contatos.length) { toast("Esse arquivo não tem contatos."); return; }
      mostrarLista(contatos);
    });

    const usarSeletor = async () => {
      try {
        const escolhidos = await navigator.contacts.select(["name", "tel"], { multiple: true });
        const contatos = deSeletorDeContatos(escolhidos);
        if (contatos.length) mostrarLista(contatos);
      } catch (e) {
        console.error(e);
        toast("Não foi possível abrir os contatos.");
      }
    };

    area.replaceChildren(
      temSeletor() ? h("section", { class: "bloco" },
        h("h2", { class: "bloco-titulo" }, "Escolher nos contatos"),
        h("p", { class: "texto-suave" }, "Abre a agenda do celular. Marque as clientes e toque em Concluído."),
        h("button", { type: "button", class: "botao botao-primario botao-cheio", onclick: usarSeletor }, "Abrir contatos do celular"),
      ) : "",
      h("section", { class: "bloco" },
        h("h2", { class: "bloco-titulo" }, "Usar um arquivo de contatos"),
        h("ol", { class: "passos-importar" },
          h("li", {}, "No iPhone, abra o app Contatos e toque em Listas, no canto de cima."),
          h("li", {}, "Segure o dedo em “Todos os Contatos” e toque em Exportar."),
          h("li", {}, "Salve em Arquivos e volte aqui para abrir o arquivo."),
        ),
        h("p", { class: "texto-suave" }, "No Android, o app Contatos também exporta um arquivo .vcf em Configurações › Exportar."),
        h("button", { type: "button", class: temSeletor() ? "botao botao-secundario botao-cheio" : "botao botao-primario botao-cheio", onclick: () => arquivo.click() }, "Abrir arquivo de contatos"),
        arquivo,
      ),
    );
  };

  const mostrarLista = async (contatos) => {
    const candidatos = prepararImportacao(contatos, await listarClientes());
    const marcadas = new Set();
    const busca = h("input", { type: "search", placeholder: "Buscar contato", "aria-label": "Buscar contato", autocomplete: "off" });
    const lista = h("ul", { class: "lista lista-importar" });
    const botao = h("button", { type: "button", class: "botao botao-primario botao-cheio acao-fixa" });

    const atualizarBotao = () => {
      botao.disabled = marcadas.size === 0;
      botao.textContent = marcadas.size === 0 ? "Marque as clientes"
        : marcadas.size === 1 ? "Cadastrar 1 cliente" : `Cadastrar ${marcadas.size} clientes`;
    };

    const desenhar = () => {
      const termo = semAcento(busca.value.trim());
      const visiveis = candidatos.filter((c) => !termo || semAcento(c.nome).includes(termo) || c.telefone.replace(/\D/g, "").includes(termo.replace(/\D/g, "") || "\u0000"));
      lista.replaceChildren(...visiveis.map((c) => {
        const caixa = h("input", { type: "checkbox", checked: marcadas.has(c), disabled: c.jaCadastrada });
        caixa.addEventListener("change", () => {
          if (caixa.checked) marcadas.add(c); else marcadas.delete(c);
          atualizarBotao();
        });
        return h("li", {}, h("label", { class: `lista-item${c.jaCadastrada ? " importar-ja" : ""}` },
          caixa,
          h("span", { class: "lista-item-texto" },
            h("span", { class: "lista-item-titulo" }, c.nome),
            h("span", { class: "lista-item-sub" }, c.jaCadastrada ? "Já cadastrada" : c.telefone || "Sem telefone")),
        ));
      }));
      if (!visiveis.length) lista.replaceChildren(h("li", { class: "lista-item texto-suave" }, "Nenhum contato com esse nome."));
    };

    const cadastrar = umaVezPorVez(async () => {
      const escolhidas = [...marcadas];
      try {
        for (const c of escolhidas) await salvarCliente({ nome: c.nome, telefone: c.telefone, observacoes: "" });
      } catch (e) {
        console.error(e);
        toast("Não foi possível cadastrar todas. Confira a lista de clientes.");
        irPara("#/clientes");
        return;
      }
      toast(escolhidas.length === 1 ? "1 cliente cadastrada" : `${escolhidas.length} clientes cadastradas`);
      irPara("#/clientes");
    });
    botao.addEventListener("click", cadastrar);
    busca.addEventListener("input", desenhar);

    const novas = candidatos.filter((c) => !c.jaCadastrada).length;
    area.replaceChildren(
      h("p", { class: "texto-suave", style: "margin-top:0" },
        `${contatos.length === 1 ? "1 contato" : `${contatos.length} contatos`} no total. Marque só quem é cliente.`
        + (novas < candidatos.length ? " Quem já está cadastrada aparece no fim." : "")),
      busca,
      h("div", { style: "height:10px" }),
      lista,
      botao,
    );
    desenhar();
    atualizarBotao();
  };

  mostrarEscolha();
}
