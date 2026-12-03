// Fotos das unhas na ficha da cliente. Ficam no celular, reduzidas, e vão no backup.
import { h, abrirFolha, toast, confirmar } from "../ui.js";
import { salvarItem, excluirItem } from "../db.js";
import { formatData } from "../logic/format.js";
import { atualizarTela } from "../nav.js";

const LADO_MAXIMO = 1280;

// Reduz a foto (as do celular passam de 4000 px) e devolve como texto JPEG (data URL).
async function reduzir(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Imagem inválida"));
      i.src = url;
    });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function secaoFotos(clienteId, fotos) {
  const entrada = h("input", { type: "file", accept: "image/*", multiple: true, style: "display:none" });
  entrada.addEventListener("change", async () => {
    const arquivos = [...(entrada.files || [])];
    entrada.value = "";
    if (!arquivos.length) return;
    let salvas = 0;
    for (const arquivo of arquivos) {
      try {
        await salvarItem("fotos", { clienteId, imagem: await reduzir(arquivo) });
        salvas += 1;
      } catch (e) {
        console.error(e);
      }
    }
    toast(salvas === arquivos.length ? (salvas === 1 ? "Foto salva" : `${salvas} fotos salvas`) : "Alguma foto não pôde ser lida.");
    atualizarTela();
  });

  return h("section", { class: "secao-ranking" },
    h("h2", { class: "bloco-titulo" }, "Fotos"),
    fotos.length
      ? h("ul", { class: "fotos-grade" }, fotos.map((f) => h("li", {},
        h("button", { type: "button", class: "foto-miniatura", onclick: () => verFoto(f), "aria-label": `Foto de ${formatData(f.criadoEm.slice(0, 10))}` },
          h("img", { src: f.imagem, alt: "", loading: "lazy" })))))
      : h("p", { class: "texto-suave" }, "Guarde fotos das unhas para lembrar da cor e do desenho da última vez."),
    h("button", { type: "button", class: "botao botao-secundario botao-cheio", onclick: () => entrada.click() }, "+ Adicionar foto"),
    entrada);
}

function verFoto(f) {
  abrirFolha((fechar) => h("div", {},
    h("img", { src: f.imagem, alt: `Foto de ${formatData(f.criadoEm.slice(0, 10))}`, class: "foto-grande" }),
    h("p", { class: "texto-suave" }, `Foto de ${formatData(f.criadoEm.slice(0, 10))}`),
    h("div", { class: "botoes-linha" },
      h("button", { type: "button", class: "botao botao-secundario", onclick: fechar }, "Fechar"),
      h("button", {
        type: "button", class: "botao botao-perigo",
        onclick: async () => {
          fechar();
          if (!(await confirmar("Apagar esta foto? Não dá para desfazer.", { sim: "Apagar foto", perigo: true }))) return;
          await excluirItem("fotos", f.id);
          toast("Foto apagada");
          atualizarTela();
        },
      }, "Apagar"))));
}
