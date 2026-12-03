// Sincronização com a nuvem. "remoto" é quem fala com o Supabase (nuvem.js),
// ou uma nuvem de mentira nos testes: enviar(linhas) e buscarDesde(cursor).
import * as db from "./db.js";

const maior = (a, b) => (!a || (b && b > a) ? b : a);

export async function sincronizar(remoto) {
  // 1. Envia o que mudou aqui.
  const pendentes = await db.listarPendentes();
  if (pendentes.length) {
    await remoto.enviar(await db.montarLinhas(pendentes));
    await db.removerPendentes(pendentes);
  }

  // 2. Traz o que mudou na nuvem desde a última vez.
  const estado = await db.obterEstadoNuvem();
  const novas = await remoto.buscarDesde(estado.cursor);
  const recebidos = await db.aplicarDaNuvem(novas);
  const cursor = novas.reduce((c, l) => maior(c, l.atualizado_em), estado.cursor);
  await db.salvarEstadoNuvem({ cursor, ultimaSync: new Date().toISOString() });

  return { enviados: pendentes.length, recebidos };
}
