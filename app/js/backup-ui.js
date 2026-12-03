// Exportar e importar o backup (arquivo .json), e o aviso de backup atrasado.
import { h, toast, confirmar } from "./ui.js";
import { exportarTudo, substituirTudo, salvarConfig } from "./db.js";
import { montarBackup, lerBackup, nomeArquivoBackup, precisaLembrarBackup } from "./logic/backup.js";
import { formatData, hojeISO } from "./logic/format.js";
import { atualizarTela } from "./nav.js";
import { compartilharOuBaixar } from "./compartilhar.js";
import { situacao } from "./nuvem.js";

export async function exportarBackup() {
  const dados = await exportarTudo();
  const agora = new Date().toISOString();
  const conteudo = JSON.stringify(montarBackup(dados, agora), null, 2);
  const nome = nomeArquivoBackup(hojeISO());
  const arquivo = new File([conteudo], nome, { type: "application/json" });

  const resultado = await compartilharOuBaixar(arquivo, { baixar: baixarArquivo });
  if (resultado === "cancelado") return false;
  await salvarConfig({ ultimoBackupEm: agora });
  toast("Backup salvo");
  return true;
}

function baixarArquivo(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const a = h("a", { href: url, download: arquivo.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function importarBackup(arquivo) {
  const leitura = lerBackup(await arquivo.text());
  if (!leitura.ok) {
    toast(leitura.erro);
    return false;
  }
  const { resumo } = leitura;
  const quando = resumo.exportadoEm ? ` de ${formatData(resumo.exportadoEm.slice(0, 10))}` : "";
  const ok = await confirmar(
    `Substituir todos os dados atuais por este backup${quando}? (${resumo.clientes} clientes, ${resumo.atendimentos} atendimentos)`,
    { sim: "Substituir dados", perigo: true },
  );
  if (!ok) return false;
  await substituirTudo(leitura.dados);
  toast("Backup restaurado");
  atualizarTela();
  return true;
}

function escolherArquivo() {
  const input = h("input", { type: "file", accept: ".json,application/json", style: "display:none" });
  input.addEventListener("change", async () => {
    const arquivo = input.files?.[0];
    input.remove();
    if (arquivo) await importarBackup(arquivo);
  });
  document.body.append(input);
  input.click();
}

async function comAviso(fn) {
  try {
    if (await fn()) atualizarTela();
  } catch (e) {
    console.error(e);
    toast("Não foi possível salvar o backup. Tente de novo.");
  }
}

export function blocoBackup(config) {
  return h("section", { class: "bloco", id: "bloco-backup" },
    h("h2", { class: "bloco-titulo" }, "Backup"),
    h("p", { class: "texto-suave" },
      situacao.email ? "Seus dados estão neste celular e na nuvem. Um backup de vez em quando ainda é bom: guarde o arquivo no iCloud, no Google Drive ou mande para você mesma no WhatsApp." : "Seus dados ficam só neste celular. Faça backup toda semana e guarde o arquivo no iCloud, no Google Drive ou mande para você mesma no WhatsApp."),
    h("p", {}, config.ultimoBackupEm ? `Último backup: ${formatData(config.ultimoBackupEm.slice(0, 10))}` : "Último backup: nunca"),
    h("div", { style: "display:grid;gap:10px" },
      h("button", { type: "button", class: "botao botao-primario botao-cheio", onclick: () => comAviso(exportarBackup) }, "Fazer backup agora"),
      h("button", { type: "button", class: "botao botao-secundario botao-cheio", onclick: escolherArquivo }, "Restaurar de um backup"),
    ),
  );
}

export function faixaBackup(config) {
  if (!precisaLembrarBackup(config.ultimoBackupEm, new Date().toISOString())) return null;
  return h("div", { class: "faixa", role: "status" },
    h("p", {}, config.ultimoBackupEm ? "Faz mais de uma semana que você não faz backup." : "Você ainda não fez nenhum backup."),
    h("button", { type: "button", class: "botao botao-primario", onclick: () => comAviso(exportarBackup) }, "Fazer agora"),
  );
}
