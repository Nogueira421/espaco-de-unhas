# Minhas Unhas — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um app web instalável (PWA) para uma manicure autônoma gerenciar clientes, agenda, preços e caixa, com WhatsApp, clientes sumidas e backup — tudo guardado só no aparelho.

**Architecture:** HTML/CSS/JS puro em módulos ES, sem etapa de build, servido como arquivos estáticos. Lógica de negócio em funções puras (`app/js/logic/`) testadas com `node --test`; persistência em IndexedDB (`app/js/db.js`, testado com `fake-indexeddb`); telas em `app/js/views/`, uma por arquivo, roteadas por hash (`#/agenda`, `#/clientes/<id>` …). Service worker deixa tudo offline.

**Tech Stack:** JavaScript (ES2022, módulos), IndexedDB, Service Worker, Web App Manifest; Node 26 só para testes e servidor local; dev dependency única: `fake-indexeddb`.

**Spec:** `docs/2026-12-03-app-manicure-design.md`

## Global Constraints

- Toda a interface em português do Brasil; moeda `R$ 1.234,50`; datas `dd/mm/aaaa`, horas `HH:mm`.
- Nenhum dado de cliente sai do aparelho: zero `fetch` para servidores, zero CDN. Qualquer arquivo usado fica dentro de `app/`.
- Funciona offline depois de instalado. Alvo: Safari iOS 16.4+ e Chrome Android recentes.
- Dinheiro guardado em **centavos inteiros** (`valorCentavos`); nunca float.
- Data/hora do atendimento guardada como texto local `"AAAA-MM-DDTHH:mm"` (sem fuso), para 23:30 nunca virar o dia seguinte. Dias comparados como `"AAAA-MM-DD"`.
- IDs com `crypto.randomUUID()`.
- Toques mínimos de 44×44 px; respeitar `env(safe-area-inset-*)`; barra de abas embaixo: **Agenda · Clientes · Caixa · Ajustes**.
- Nome na Tela de Início: **Minhas Unhas**.
- Valores padrão: `diasClienteSumida = 30`; lembrete de backup após **7 dias**; forma de pagamento padrão **pix**.
- Modelos padrão de mensagem (copiar exatamente):
  - confirmacao: `Oi {nome}! Confirmando seu horário de {servico} em {data} às {hora}. 💅`
  - lembrete: `Oi {nome}! Passando para lembrar do seu horário de {servico} amanhã, {data}, às {hora}. 💅`
  - sumida: `Oi {nome}! Faz um tempinho que não te vejo. Bora marcar suas unhas? 💅`
- Tabela de preços padrão (exemplo, ela ajusta na 1ª abertura): só mão R$ 35,00 / 45 min; só pé R$ 40,00 / 50 min; mão + pé R$ 65,00 / 90 min.

## Modelo de dados (fixado aqui; todas as tasks usam estes nomes)

```js
// store "clientes"
{ id, nome, telefone, observacoes, criadoEm /* ISO */ }
// store "atendimentos" (índice "clienteId", índice "dia" = inicio.slice(0,10))
{ id, clienteId, mao: bool, pe: bool, inicio: "AAAA-MM-DDTHH:mm", duracaoMin,
  valorCentavos, status: "marcado"|"feito"|"faltou"|"cancelado",
  pago: bool, formaPagamento: "pix"|"dinheiro"|"cartao", observacao }
// store "config", chave única "config"
{ diasClienteSumida, mensagens: { confirmacao, lembrete, sumida },
  tabelaPrecos: { soMao: {precoCentavos, duracaoMin}, soPe: {...}, maoEPe: {...} },
  precosConfirmados: bool, ultimoBackupEm: ISO|null }
// arquivo de backup
{ app: "minhas-unhas", versao: 1, exportadoEm: ISO, clientes: [], atendimentos: [], config: {} }
```

## Regras de negócio (do spec, fixadas)

- **Valor novo**: só mão → `soMao`; só pé → `soPe`; os dois → `maoEPe`. Nenhum → inválido. Mudar a tabela não altera atendimentos existentes.
- **Recebido (Caixa)**: `pago === true` e `status !== "cancelado"`, pela data de `inicio`. Por forma de pagamento + contagem.
- **Pendentes**: `status === "feito"` e `pago === false`.
- **Previsto do dia**: soma de `marcado` + `feito`.
- **Sumida**: tem ≥1 atendimento `feito`; o último `feito` foi há **mais de** `diasClienteSumida` dias; e não tem `marcado` com `inicio` ≥ agora. Ordenado por dias sem vir, decrescente.
- **Conflito**: outro atendimento não cancelado no mesmo dia cujo intervalo `[inicio, inicio+duracao)` se sobrepõe. Só avisa, não bloqueia.
- **Excluir cliente**: confirmação mostrando quantos atendimentos serão apagados; apaga cliente e atendimentos juntos.
- **Importar backup**: substitui tudo, só depois de validar e confirmar; inválido não altera nada.

## Review Focus

1. Telefone digitado de qualquer jeito (`(11) 98765-4321`, `+55 11 98765 4321`, `011987654321`, `987654321`, vazio) → link do WhatsApp certo, ou aviso claro "telefone inválido" — nunca um link quebrado. *(teste na Task 3)*
2. Arquivo de backup errado (outro JSON, JSON corrompido, versão futura, faltando listas) → mensagem clara e **nenhum dado alterado**. *(testes nas Tasks 6 e 7)*
3. Atendimento às 23:30 do último dia do mês → conta no mês e no dia certos, no Caixa e na Agenda. *(teste na Task 4)*
4. Cliente excluída com histórico → Caixa e Agenda não mostram atendimentos órfãos nem quebram. *(teste na Task 7)*
5. Tocar em Mão e Pé, desligar os dois → não deixa salvar; mudar a tabela de preços depois → horários antigos mantêm o valor. *(testes nas Tasks 2 e 7)*

---

### Task 1: Base do projeto, formatação e servidor local

**Files:**
- Create: `package.json`, `.gitignore`, `tools/serve.js`, `app/index.html`, `app/css/app.css`, `app/js/main.js`, `app/js/ui.js`, `app/js/logic/format.js`, `tests/format.test.js`

**Interfaces:**
- Produces:
  - `formatBRL(centavos: number) -> string` → `"R$ 1.234,50"`
  - `parseBRL(texto: string) -> number|null` (centavos) — aceita `"35"`, `"35,5"`, `"R$ 1.234,50"`
  - `formatData(dia: "AAAA-MM-DD") -> "dd/mm/aaaa"`, `formatHora(inicio) -> "HH:mm"`, `diaDe(inicio) -> "AAAA-MM-DD"`
  - `hojeISO(agora?: Date) -> "AAAA-MM-DD"`, `agoraLocal(agora?: Date) -> "AAAA-MM-DDTHH:mm"`, `somarDias(dia, n) -> dia`, `diasEntre(diaA, diaB) -> number`
  - `ui.js`: `h(tag, attrs, ...filhos) -> Element`, `abrirFolha(conteudo) -> {fechar}` (bottom sheet), `toast(texto)`, `confirmar(texto) -> Promise<bool>`
  - `main.js`: roteador por hash; `registrarRota(prefixo, render(container, params))`; barra de abas
  - `npm test` = `node --test tests/`; `npm run serve` = `node tools/serve.js` (porta 8080, serve `app/`, tipos MIME corretos incluindo `.webmanifest`)

- [ ] **Step 1:** `git init`, `package.json` (`"type": "module"`, scripts acima, devDependency `fake-indexeddb`), `npm install`.
- [ ] **Step 2: Teste que falha** — `tests/format.test.js`:
  ```js
  assert.equal(formatBRL(123450), "R$ 1.234,50");
  assert.equal(formatBRL(3500), "R$ 35,00");
  assert.equal(parseBRL("35"), 3500);
  assert.equal(parseBRL("35,5"), 3550);
  assert.equal(parseBRL("R$ 1.234,50"), 123450);
  assert.equal(parseBRL("abc"), null);
  assert.equal(formatData("2026-12-03"), "03/12/2026");
  assert.equal(formatHora("2026-12-03T09:05"), "09:05");
  assert.equal(somarDias("2026-11-30", 1), "2026-12-01");
  assert.equal(diasEntre("2026-11-01", "2026-12-03"), 32);
  ```
- [ ] **Step 3:** `npm test` → FAIL (módulo não existe).
- [ ] **Step 4:** Implementar `format.js` (formatação com `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})`; datas calculadas em UTC sobre a string para não sofrer com horário de verão).
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** `index.html` (viewport com `viewport-fit=cover`, `<meta name="apple-mobile-web-app-capable">`, `theme-color`), `app.css`, `ui.js`, `main.js` com as 4 abas mostrando títulos vazios.
- [ ] **Step 7: Verificar** — `npm run serve`, abrir `http://localhost:8080` no navegador embutido em viewport mobile: 4 abas, troca de aba muda o hash e o título; sem erros no console.
- [ ] **Step 8:** Commit `feat: base do app, formatação e servidor local`.

### Task 2: Tabela de preços e validação do atendimento

**Files:** Create `app/js/logic/defaults.js`, `app/js/logic/precos.js`, `tests/precos.test.js`

**Interfaces:**
- Produces:
  - `defaults.js`: `CONFIG_PADRAO` (todos os valores das Global Constraints, `precosConfirmados: false`, `ultimoBackupEm: null`)
  - `precoPara({mao, pe}, tabelaPrecos) -> {valorCentavos, duracaoMin} | null`
  - `descreverServico({mao, pe}) -> "mão" | "pé" | "mão e pé"`
  - `validarAtendimento(a) -> string[]` (lista de erros em português; vazia = válido). Erros: sem cliente, nem mão nem pé, sem data/hora, valor negativo, duração ≤ 0.

- [ ] **Step 1: Teste que falha:**
  ```js
  const t = CONFIG_PADRAO.tabelaPrecos;
  assert.deepEqual(precoPara({mao:true, pe:false}, t), {valorCentavos:3500, duracaoMin:45});
  assert.deepEqual(precoPara({mao:false, pe:true}, t), {valorCentavos:4000, duracaoMin:50});
  assert.deepEqual(precoPara({mao:true, pe:true}, t), {valorCentavos:6500, duracaoMin:90});
  assert.equal(precoPara({mao:false, pe:false}, t), null);
  assert.equal(descreverServico({mao:true, pe:true}), "mão e pé");
  assert.ok(validarAtendimento({clienteId:"c", mao:false, pe:false, inicio:"2026-12-03T09:00", duracaoMin:45, valorCentavos:3500})
    .includes("Escolha mão, pé ou os dois."));
  assert.deepEqual(validarAtendimento({clienteId:"c", mao:true, pe:false, inicio:"2026-12-03T09:00", duracaoMin:45, valorCentavos:3500}), []);
  ```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: tabela de preços mão/pé`.

### Task 3: WhatsApp (telefone + mensagens)

**Files:** Create `app/js/logic/whatsapp.js`, `tests/whatsapp.test.js`

**Interfaces:**
- Produces:
  - `normalizarTelefone(texto) -> string|null` — só dígitos; remove `0` inicial de DDD; se 10–11 dígitos, prefixa `55`; aceita 12–13 começando com `55`; senão `null`.
  - `preencherModelo(modelo, {nome, data, hora, servico}) -> string` — `{nome}` vira o **primeiro nome**; placeholder sem valor vira texto vazio.
  - `linkWhatsApp(telefone, texto) -> string|null` → `https://wa.me/<num>?text=<encodeURIComponent>`; `null` se telefone inválido.
  - `variaveisDoAtendimento(atendimento, cliente) -> {nome, data, hora, servico}`

- [ ] **Step 1: Teste que falha** (Review Focus 1):
  ```js
  assert.equal(normalizarTelefone("(11) 98765-4321"), "5511987654321");
  assert.equal(normalizarTelefone("+55 11 98765 4321"), "5511987654321");
  assert.equal(normalizarTelefone("011987654321"), "5511987654321");
  assert.equal(normalizarTelefone("1132654321"), "551132654321");
  assert.equal(normalizarTelefone("987654321"), null);   // sem DDD
  assert.equal(normalizarTelefone(""), null);
  assert.equal(preencherModelo("Oi {nome}! {data} às {hora}", {nome:"Ana Souza", data:"03/12/2026", hora:"09:00"}), "Oi Ana! 03/12/2026 às 09:00");
  assert.equal(linkWhatsApp("(11) 98765-4321", "Oi Ana! 💅"), "https://wa.me/5511987654321?text=Oi%20Ana!%20%F0%9F%92%85");
  assert.equal(linkWhatsApp("", "x"), null);
  ```
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implementar. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: links e mensagens de WhatsApp`.

### Task 4: Agenda e Caixa (cálculos)

**Files:** Create `app/js/logic/agenda.js`, `app/js/logic/caixa.js`, `tests/agenda.test.js`, `tests/caixa.test.js`

**Interfaces:**
- Produces:
  - `atendimentosDoDia(lista, dia) -> lista` ordenada por `inicio`
  - `semanaDe(dia) -> dia[7]` (segunda a domingo)
  - `totaisDoDia(lista, dia) -> {previstoCentavos, recebidoCentavos}`
  - `conflitos(novo, lista) -> atendimento[]` (ignora o próprio `id` e os cancelados)
  - `resumoCaixa(lista, diaInicio, diaFim) -> {totalCentavos, quantidade, porForma: {pix, dinheiro, cartao}}` (intervalo inclusivo)
  - `pendentes(lista) -> lista` (feito e não pago, mais antigo primeiro)
  - `intervaloDoMes(ano, mes1a12) -> [diaInicio, diaFim]`

- [ ] **Step 1: Testes que falham:**
  - previsto conta `marcado`+`feito`, ignora `faltou`/`cancelado`; recebido conta `pago` não cancelado (inclui `faltou` pago — taxa de falta; inclui `marcado` pago — adiantado).
  - Review Focus 3: atendimento `inicio:"2026-11-30T23:30"`, pago, R$ 65 → `resumoCaixa(l, ...intervaloDoMes(2026,11)).totalCentavos === 6500` e `resumoCaixa(l, ...intervaloDoMes(2026,12)).totalCentavos === 0`; `atendimentosDoDia(l,"2026-11-30").length === 1`.
  - `porForma` separa pix/dinheiro/cartão; `intervaloDoMes(2026,2)` → `["2026-02-01","2026-02-28"]`.
  - conflitos: 09:00/45min vs 09:30 → conflito; vs 09:45 → nenhum; vs 09:30 cancelado → nenhum.
  - `pendentes` exclui pagos e não-feitos.
  - `semanaDe("2026-12-03")[0] === "2026-11-30"`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: cálculos de agenda e caixa`.

### Task 5: Clientes sumidas

**Files:** Create `app/js/logic/sumidas.js`, `tests/sumidas.test.js`

**Interfaces:**
- Produces: `clientesSumidas(clientes, atendimentos, agora: "AAAA-MM-DDTHH:mm", dias: number) -> [{cliente, ultimaVisita: dia, diasSemVir}]` ordenado por `diasSemVir` decrescente.

- [ ] **Step 1: Testes que falham** (agora = `"2026-12-03T10:00"`, dias = 30):
  - último feito `2026-11-02` (31 dias) → aparece com `diasSemVir: 31`; `2026-11-03` (30 dias) → **não** aparece.
  - último feito há 60 dias mas com `marcado` em `2026-12-10T09:00` → não aparece.
  - `marcado` no passado (`2026-11-01`) não conta como horário futuro.
  - cliente só com `faltou`/`cancelado` ou sem atendimentos → não aparece.
  - `faltou` recente não renova a "última visita" (só `feito` conta).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: clientes sumidas`.

### Task 6: Backup (formato e validação)

**Files:** Create `app/js/logic/backup.js`, `tests/backup.test.js`

**Interfaces:**
- Produces:
  - `montarBackup({clientes, atendimentos, config}, agoraISO) -> objeto` (formato do Modelo de dados, `versao: 1`)
  - `nomeArquivoBackup(dia) -> "backup-unhas-AAAA-MM-DD.json"`
  - `lerBackup(texto: string) -> {ok:true, dados:{clientes, atendimentos, config}, resumo:{clientes:n, atendimentos:n, exportadoEm}} | {ok:false, erro: string}`
  - `precisaLembrarBackup(ultimoBackupEm|null, agoraISO) -> bool` (nunca ou > 7 dias)
- Erros (copiar): JSON inválido → `"Esse arquivo não é um backup válido."`; `app` diferente ou faltando listas → mesmo texto; `versao` > 1 → `"Esse backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo."`. `config` ausente → usa `CONFIG_PADRAO` (mescla campos faltantes com o padrão, para backups antigos).

- [ ] **Step 1: Testes que falham** (Review Focus 2): ida e volta `lerBackup(JSON.stringify(montarBackup(d, t)))` devolve os mesmos dados; `"{"` → erro; `JSON.stringify({a:1})` → erro; `versao: 2` → erro de versão; resumo conta certo; `precisaLembrarBackup(null, ...)` true, 6 dias false, 8 dias true.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: formato e validação de backup`.

### Task 7: Banco de dados local (IndexedDB)

**Files:** Create `app/js/db.js`, `tests/db.test.js` (com `import "fake-indexeddb/auto"`)

**Interfaces:**
- Consumes: `CONFIG_PADRAO` (Task 2), `lerBackup` (Task 6).
- Produces (todas `async`; banco `"minhas-unhas"`, versão de schema 1):
  - `listarClientes()`, `obterCliente(id)`, `salvarCliente(c) -> c` (gera `id`/`criadoEm` se novo)
  - `contarAtendimentosDaCliente(id) -> n`, `excluirCliente(id)` (apaga a cliente e seus atendimentos numa transação)
  - `listarAtendimentos()`, `atendimentosDaCliente(id)`, `atendimentosEntre(diaInicio, diaFim)`, `salvarAtendimento(a) -> a`, `excluirAtendimento(id)`
  - `obterConfig()` (retorna `CONFIG_PADRAO` mesclado se não existir), `salvarConfig(parcial)`
  - `exportarTudo() -> {clientes, atendimentos, config}`, `substituirTudo(dados)` (uma transação: limpa e grava)
  - `pedirArmazenamentoPersistente() -> bool`

- [ ] **Step 1: Testes que falham:**
  - salvar e listar cliente; `salvarAtendimento` e `atendimentosEntre("2026-11-30","2026-11-30")` acha o de 23:30.
  - Review Focus 4: `excluirCliente` → `atendimentosDaCliente(id)` vazio **e** `listarAtendimentos()` sem órfãos.
  - Review Focus 5: salvar atendimento com 3500, `salvarConfig` mudando `soMao` para 4000 → atendimento continua 3500.
  - `obterConfig()` em banco vazio devolve o padrão.
  - `substituirTudo` troca tudo; se `dados` for inválido (lança antes), nada muda.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: banco local em IndexedDB`.

### Task 8: Tela Ajustes e primeira abertura

**Files:** Create `app/js/views/ajustes.js`; Modify `app/js/main.js`

**Interfaces:** Consumes `obterConfig`/`salvarConfig`, `formatBRL`/`parseBRL`.

- [ ] **Step 1:** Seção **Meus preços** (3 linhas: preço + duração), **Clientes sumidas** (dias), **Mensagens do WhatsApp** (3 campos com dica dos `{nome} {data} {hora} {servico}`), **Backup** (placeholder até a Task 12). Salvar mostra `toast("Salvo")`. Preço inválido → mensagem ao lado do campo, não salva.
- [ ] **Step 2:** Em `main.js`, se `precosConfirmados === false`, abrir Ajustes com aviso "Confira seus preços antes de começar"; ao salvar os preços, marcar `precosConfirmados: true`.
- [ ] **Step 3: Verificar** no navegador embutido (mobile): banco limpo abre em Ajustes com aviso; mudar "Só mão" para 40 e salvar; recarregar → valor persiste, aviso some.
- [ ] **Step 4:** Commit `feat: tela de ajustes e preços`.

### Task 9: Clientes, ficha e sumidas

**Files:** Create `app/js/views/clientes.js`, `app/js/views/cliente-ficha.js`, `app/js/views/cliente-form.js`

**Interfaces:**
- Consumes: db (Task 7), `clientesSumidas` (5), `linkWhatsApp`/`preencherModelo` (3), `formatBRL`/`formatData`.
- Produces: `abrirFormCliente(cliente?) -> Promise<cliente|null>` (usado também pela Task 10 para cadastro rápido só com nome + telefone).

- [ ] **Step 1:** Lista (`#/clientes`) com busca por nome ou telefone (ignora acentos e maiúsculas), botão "+ Cliente", e alternância **Todas / Sumidas** (sumidas mostra "há N dias" e botão WhatsApp com a mensagem `sumida`).
- [ ] **Step 2:** Ficha (`#/clientes/<id>`): dados, observações, total gasto (soma dos pagos), última visita, histórico (mais recente primeiro), botões **WhatsApp**, **+ Horário** (vai para `#/agenda/novo?cliente=<id>`), **Editar**, **Excluir** (confirma com "Isso apaga a cliente e N atendimentos. Não dá para desfazer.").
- [ ] **Step 3:** WhatsApp com telefone inválido → `toast("Telefone inválido ou sem DDD")`, não abre nada.
- [ ] **Step 4: Verificar** no navegador embutido: cadastrar 3 clientes, buscar "ana" acha "Ána"; editar; excluir com confirmação; botão WhatsApp gera link `https://wa.me/55…` (conferir o `href`/URL aberta, sem enviar).
- [ ] **Step 5:** Commit `feat: telas de clientes`.

### Task 10: Agenda, novo horário e detalhe

**Files:** Create `app/js/views/agenda.js`, `app/js/views/atendimento-form.js`, `app/js/views/atendimento-detalhe.js`

**Interfaces:**
- Consumes: db, `precoPara`/`validarAtendimento`/`descreverServico` (2), `atendimentosDoDia`/`semanaDe`/`totaisDoDia`/`conflitos` (4), WhatsApp (3), `abrirFormCliente` (9).

- [ ] **Step 1:** Agenda (`#/agenda`, `#/agenda/AAAA-MM-DD`): abre em hoje; ◀ ▶ entre dias; botão "Hoje"; alternar **Dia/Semana** (semana: 7 linhas com contagem e horários do dia; tocar num dia abre o dia). Cada horário: hora, primeiro nome, mão/pé, valor, cor por status. Rodapé: previsto e recebido do dia. Botão "+ Novo horário".
- [ ] **Step 2:** Form (`#/agenda/novo`, aceita `?cliente=` e `?dia=`; também edição): busca de cliente com opção "Cadastrar nova"; botões de alternar **[Mão] [Pé]** que preenchem valor e duração via `precoPara` sempre que mudam; valor e duração editáveis (editar à mão não é sobrescrito, exceto se mudar mão/pé de novo); data, hora; observação. Erros de `validarAtendimento` aparecem acima do botão salvar. Conflito → aviso "Já tem {nome} às {hora} nesse horário" com "Salvar mesmo assim".
- [ ] **Step 3:** Detalhe (folha inferior ao tocar num horário): botões **Feito / Faltou / Cancelar**, **Pago** (liga/desliga) com **Pix · Dinheiro · Cartão** (Pix pré-selecionado), **WhatsApp** (mensagem `confirmacao` se o horário é hoje ou depois de amanhã; `lembrete` se é amanhã), **Editar**, **Excluir**.
- [ ] **Step 4: Verificar** no navegador embutido: marcar Mão → R$ 35; ligar Pé → R$ 65; desligar Mão → R$ 40; desligar os dois → não salva. Marcar dois horários sobrepostos → aviso. Marcar feito + pago → rodapé "recebido" atualiza. Semana mostra os horários.
- [ ] **Step 5:** Commit `feat: agenda e atendimentos`.

### Task 11: Caixa

**Files:** Create `app/js/views/caixa.js`

**Interfaces:** Consumes `atendimentosEntre`, `resumoCaixa`/`pendentes`/`intervaloDoMes` (4), `abrirDetalhe` da Task 10.

- [ ] **Step 1:** Alternância **Hoje / Mês** (mês com ◀ ▶ e nome "dezembro de 2026"); total recebido em destaque, quantidade, e linhas Pix / Dinheiro / Cartão.
- [ ] **Step 2:** Lista **Pendentes** (todas as datas): cliente, data, valor; tocar abre o detalhe do atendimento; ao marcar pago, a lista e os totais atualizam.
- [ ] **Step 3: Verificar** com os dados da Task 10: totais batem com os horários pagos; pendente some ao marcar pago.
- [ ] **Step 4:** Commit `feat: tela de caixa`.

### Task 12: Exportar/importar backup e lembrete

**Files:** Modify `app/js/views/ajustes.js`, `app/js/views/agenda.js`; Create `app/js/backup-ui.js`

**Interfaces:**
- Consumes: `exportarTudo`/`substituirTudo`/`salvarConfig` (7), `montarBackup`/`lerBackup`/`nomeArquivoBackup`/`precisaLembrarBackup` (6).
- Produces: `exportarBackup() -> Promise<void>`, `importarBackup(file) -> Promise<void>`

- [ ] **Step 1:** `exportarBackup`: monta o arquivo; se `navigator.canShare({files:[file]})`, usa `navigator.share` (menu do iPhone/Android: Arquivos, iCloud, WhatsApp); senão baixa via `<a download>`. Só depois de sucesso grava `ultimoBackupEm`. Usuária cancelar o compartilhamento não grava a data.
- [ ] **Step 2:** `importarBackup`: `<input type="file" accept=".json,application/json">`; `lerBackup`; erro → mensagem do Task 6; ok → confirmar "Substituir todos os dados atuais por este backup de {data}? ({n} clientes, {m} atendimentos)"; sim → `substituirTudo` e recarregar a tela.
- [ ] **Step 3:** Na Agenda, se `precisaLembrarBackup`, faixa discreta "Faz tempo que você não faz backup" com botão "Fazer agora". Em Ajustes, mostrar "Último backup: dd/mm/aaaa" ou "Nunca".
- [ ] **Step 4: Verificar** no navegador embutido: exportar (cai no download no desktop), apagar dados do site, importar o arquivo → tudo volta; importar um `.json` qualquer → mensagem de erro e nada muda.
- [ ] **Step 5:** Commit `feat: backup e lembrete`.

### Task 13: Instalável e offline (PWA)

**Files:** Create `app/manifest.webmanifest`, `app/sw.js`, `app/icons/` (192, 512, 180 `apple-touch-icon.png`, maskable), `tools/gerar-icones.js`, `app/js/pwa.js`; Modify `app/index.html`, `app/js/main.js`

**Interfaces:** Produces `iniciarPWA()` chamado em `main.js`.

- [ ] **Step 1:** Ícones gerados por `tools/gerar-icones.js` (Node puro, PNG via `zlib`, sem dependências; fundo rosa com desenho simples de unha). Manifest: `name`/`short_name` "Minhas Unhas", `display: standalone`, `start_url: "./"`, `scope: "./"` (caminhos relativos, para funcionar em `usuario.github.io/repo/`).
- [ ] **Step 2:** `sw.js`: pré-cache de todos os arquivos de `app/` com nome de cache versionado (`minhas-unhas-v<N>`); responder do cache primeiro; apagar caches antigos no `activate`. Lista de arquivos e versão num só lugar no topo do arquivo.
- [ ] **Step 3:** `pwa.js`: registrar SW; quando houver SW novo esperando, `toast` fixo "Nova versão disponível — tocar para atualizar" → `postMessage("skipWaiting")` e recarregar. Chamar `pedirArmazenamentoPersistente()`. Se **não** estiver em modo standalone (`matchMedia('(display-mode: standalone)')` / `navigator.standalone`), mostrar tela de instruções: iPhone ("Toque em Compartilhar → Adicionar à Tela de Início. Depois use sempre pelo ícone — os dados do Safari e do app instalado são separados.") e Android ("Menu ⋮ → Instalar app"), com botão "Continuar no navegador mesmo assim".
- [ ] **Step 4: Verificar** no navegador embutido: Lighthouse/DevTools não necessários — conferir que `navigator.serviceWorker.controller` existe após recarregar; parar o servidor e recarregar → app continua abrindo com os dados; mudar versão do cache e recarregar → aparece "Nova versão disponível".
- [ ] **Step 5:** `npm test` → todos PASS. Commit `feat: app instalável e offline`.

### Task 14: Publicar no GitHub Pages (precisa da usuária)

**Files:** Create `.github/workflows/pages.yml` (publica a pasta `app/`), `README.md` (como instalar no iPhone e Android, como fazer backup, como publicar nova versão — lembrar de aumentar a versão do cache em `sw.js`).

- [ ] **Step 1:** Escrever workflow e README; commit.
- [ ] **Step 2:** **Pedir à usuária**: conta do GitHub, nome do repositório (vira o endereço definitivo — não mudar depois), e autorização explícita para criar o repositório e fazer push. Sem isso, parar aqui e entregar a pasta pronta.
- [ ] **Step 3:** Após push, abrir o endereço `https://<usuario>.github.io/<repo>/` no navegador embutido em viewport mobile e repetir o roteiro: cadastrar cliente, marcar horário, caixa, exportar backup.
