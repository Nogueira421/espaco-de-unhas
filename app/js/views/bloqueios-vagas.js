// Bloquear horário (folga, almoço, médico) e divulgar as vagas da semana.
import { h, abrirFolha, campo, toast, confirmar, umaVezPorVez } from "../ui.js";
import { salvarItem, excluirItem, atendimentosEntre, bloqueiosEntre, obterConfig } from "../db.js";
import { formatHora, formatData, hojeISO, agoraLocal, somarDias } from "../logic/format.js";
import { vagasDaSemana, textoVagas } from "../logic/vagas.js";
import { atualizarTela } from "../nav.js";

const MOTIVOS = ["Folga", "Almoço", "Médico", "Outro"];

export function itemBloqueio(b) {
  const diaTodo = b.inicio.endsWith("T00:00") && b.fim.endsWith("T23:59");
  const remover = async () => {
    if (!(await confirmar(`Desbloquear ${b.motivo.toLowerCase()} ${diaTodo ? "do dia todo" : `das ${formatHora(b.inicio)} às ${formatHora(b.fim)}`}?`, { sim: "Desbloquear" }))) return;
    await excluirItem("bloqueios", b.id);
    toast("Horário desbloqueado");
    atualizarTela();
  };
  return h("li", {}, h("button", { type: "button", class: "horario bloqueio", onclick: remover, "aria-label": `${b.motivo}, bloqueado. Tocar para desbloquear` },
    h("span", { class: "unha unha-bloqueio", "aria-hidden": "true" }, diaTodo ? "Dia" : formatHora(b.inicio)),
    h("span", { class: "horario-info" },
      h("span", { class: "horario-nome" }, b.motivo),
      h("span", { class: "horario-detalhe" }, diaTodo ? "Dia todo bloqueado" : `Bloqueado até ${formatHora(b.fim)}`)),
    h("span", {}),
  ));
}

export function abrirBloqueio(dia) {
  let motivo = "Folga";
  let diaTodo = true;
  abrirFolha((fechar) => {
    const data = h("input", { type: "date", value: dia });
    const inicio = h("input", { type: "time", step: "300", value: "12:00" });
    const fim = h("input", { type: "time", step: "300", value: "13:00" });
    const outro = h("input", { type: "text", placeholder: "Qual motivo?" });
    const horas = h("div", { class: "campos-dupla" }, campo("Das", inicio), campo("Até", fim));
    const motivos = h("div", { class: "pilulas", role: "group", "aria-label": "Motivo" });
    const tipo = h("div", { class: "pilulas", role: "group", "aria-label": "Quanto tempo" });
    const erro = h("span", { class: "campo-erro", role: "alert" });
    const desenhar = () => {
      motivos.replaceChildren(...MOTIVOS.map((m) => h("button", { type: "button", "aria-pressed": String(motivo === m), onclick: () => { motivo = m; if (m === "Almoço") diaTodo = false; desenhar(); } }, m)));
      tipo.replaceChildren(
        h("button", { type: "button", "aria-pressed": String(diaTodo), onclick: () => { diaTodo = true; desenhar(); } }, "Dia todo"),
        h("button", { type: "button", "aria-pressed": String(!diaTodo), onclick: () => { diaTodo = false; desenhar(); } }, "Algumas horas"));
      horas.hidden = diaTodo;
      outro.hidden = motivo !== "Outro";
    };
    desenhar();
    const salvar = umaVezPorVez(async () => {
      const d = data.value;
      const i = diaTodo ? "00:00" : inicio.value.slice(0, 5);
      const f = diaTodo ? "23:59" : fim.value.slice(0, 5);
      const nome = motivo === "Outro" ? outro.value.trim() || "Bloqueado" : motivo;
      if (!d || !i || !f || f <= i) { erro.textContent = "Escolha o dia e um horário de fim depois do começo."; return; }
      await salvarItem("bloqueios", { inicio: `${d}T${i}`, fim: `${d}T${f}`, motivo: nome });
      toast("Horário bloqueado");
      fechar();
      atualizarTela();
    });
    return h("div", {},
      h("h2", { class: "folha-titulo" }, "Bloquear horário"),
      motivos, outro, campo("Dia", data), tipo, horas, erro,
      h("div", { class: "botoes-linha" },
        h("button", { type: "button", class: "botao botao-secundario", onclick: fechar }, "Cancelar"),
        h("button", { type: "button", class: "botao botao-primario", onclick: salvar }, "Bloquear")));
  });
}

export async function abrirVagas() {
  const hoje = hojeISO();
  const fimSemana = somarDias(hoje, 6);
  const [config, atendimentos, bloqueios] = await Promise.all([obterConfig(), atendimentosEntre(hoje, fimSemana), bloqueiosEntre(hoje, fimSemana)]);
  const texto = textoVagas(vagasDaSemana({ hoje, agora: agoraLocal(), horario: config.horarioTrabalho, atendimentos, bloqueios }));
  abrirFolha((fechar) => {
    if (!texto) {
      return h("div", {},
        h("h2", { class: "folha-titulo" }, "Vagas da semana"),
        h("p", {}, "Nenhuma vaga livre nos próximos 7 dias, pelo seu horário de trabalho."),
        h("p", { class: "texto-suave" }, "Confira os dias e horários em Ajustes › Meu horário de trabalho."),
        h("button", { type: "button", class: "botao botao-secundario botao-cheio", onclick: fechar }, "Fechar"));
    }
    const caixa = h("textarea", { rows: "8", "aria-label": "Texto das vagas" }, texto);
    const copiar = async () => {
      try {
        await navigator.clipboard.writeText(caixa.value);
        toast("Copiado. Cole no status ou no Instagram.");
      } catch {
        caixa.select();
        toast("Selecionei o texto: toque em Copiar.");
      }
    };
    const compartilhar = async () => {
      try { await navigator.share({ text: caixa.value }); } catch (e) { if (e?.name !== "AbortError") copiar(); }
    };
    return h("div", {},
      h("h2", { class: "folha-titulo" }, "Vagas da semana"),
      h("p", { class: "texto-suave", style: "margin-top:-8px" }, `De ${formatData(hoje).slice(0, 5)} a ${formatData(fimSemana).slice(0, 5)}. Dá para editar o texto antes de mandar.`),
      caixa,
      h("div", { style: "display:grid;gap:10px;margin-top:12px" },
        h("a", { class: "botao botao-whats botao-cheio", href: "#", onclick: (e) => { e.preventDefault(); window.open(`https://wa.me/?text=${encodeURIComponent(caixa.value)}`, "_blank", "noopener"); } }, "Mandar no WhatsApp"),
        h("div", { class: "botoes-linha" },
          h("button", { type: "button", class: "botao botao-secundario", onclick: copiar }, "Copiar"),
          "share" in navigator ? h("button", { type: "button", class: "botao botao-secundario", onclick: compartilhar }, "Compartilhar") : "")));
  });
}
