# App de Manicure — Documento de Design

Data: 2026-12-03

## 1. Intenção (o porquê)

Uma manicure/pedicure autônoma precisa controlar suas clientes, seus horários e quanto recebeu, direto do iPhone, sem depender de servidor, assinatura ou internet. Apps de mercado (Trinks, Avec, Simples Agenda, Fresha, Booksy) fazem isso, mas são pensados para salões, guardam dados na nuvem e incluem agendamento pela cliente — coisa que ela **não** quer. Aqui é a profissional quem marca tudo.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos (versão 1)**
- Agenda (dia e semana) com horários de cada cliente, mão e/ou pé, valor e situação.
- Cadastro de clientes com observações e histórico de atendimentos.
- Tabela de preços fixos: só mão, só pé, mão + pé (§6.8.1).
- Caixa: quanto entrou no dia e no mês, por forma de pagamento, e o que está pendente.
- **Botão de WhatsApp** com mensagem pronta (confirmar/lembrar horário).
- **Clientes sumidas**: quem não volta há X dias (padrão 30).
- **Backup**: exportar e importar todos os dados em um arquivo.

**Não-objetivos (ficam para depois)**
- Aniversariantes da semana, fotos das unhas.
- Serviços extras (gel, alongamento, blindagem etc.).
- Vários profissionais, comissões, estoque.
- Agendamento feito pela própria cliente.
- Notificações automáticas / envio automático de WhatsApp.

**Anti-objetivos (seria um fracasso mesmo funcionando)**
- Perder os dados da manicure sem ela ter como recuperar.
- Mandar dados das clientes para qualquer servidor.
- Ser lento ou cheio de toques para marcar um horário — marcar deve levar poucos segundos, com uma mão, entre um atendimento e outro.
- Exigir internet para funcionar no dia a dia.

## 3. Restrições

- Uso em **iPhone**, pelo Safari, instalado com "Adicionar à Tela de Início" (PWA). **Android também é suportado desde a v1** (instalação pelo Chrome, mesmo código; testar nos dois). Cada aparelho tem seus próprios dados, sem sincronização; para trocar de aparelho usa-se o backup.
- Cerca de **30 clientes** já existentes, anotadas em outro lugar: serão cadastradas à mão no app. **Sem importação de planilha na v1.**
- Desenvolvimento a partir de **Windows** (sem Mac, sem conta Apple Developer).
- **Sem banco externo**: dados só no aparelho (IndexedDB).
- Os arquivos do app precisam ser servidos por **https** para instalar no iPhone; hospedagem estática gratuita (GitHub Pages ou Netlify). Nenhum dado de cliente passa por lá.
- Interface toda em **português do Brasil**, moeda R$, datas dd/mm, telefones brasileiros.
- Funciona **offline** depois de instalado (service worker).

## 4. Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **App web instalável (PWA)** — escolhida | Funciona no iPhone sem Mac e sem pagar Apple; atualiza na hora; dados locais | Armazenamento do iOS tem regras próprias (ver §6.6); sem notificações confiáveis |
| Expo / React Native | App "de verdade", acesso nativo | Publicar no iPhone exige conta Apple (US$ 99/ano); mais complexo |
| App nativo Swift | Melhor experiência iOS | Exige Mac e Xcode; fora de alcance |

Escolhida pela usuária: **PWA**.

## 5. Decisões de "como" (minhas, como construtor — podem ser revistas)

- **Tecnologia**: HTML + CSS + JavaScript simples (módulos ES), sem etapa de build. Motivo: fácil de manter, de hospedar e de entender; o app é pequeno. Bibliotecas, se usadas, ficam copiadas dentro do projeto (não carregadas de CDN), para funcionar offline.
- **Banco**: IndexedDB (pode usar um wrapper pequeno como Dexie, copiado localmente).
- **Hospedagem**: GitHub Pages.
- **Visual**: pensado para tela de celular, botões grandes, barra de abas embaixo, respeitando a "área segura" do iPhone (notch / barra inferior).

## 6. O app em detalhe

### 6.1 Navegação

Barra inferior com 4 abas: **Agenda · Clientes · Caixa · Ajustes**.

### 6.2 Dados

```
Cliente
  id, nome (obrigatório), telefone, observacoes, criadoEm

TabelaPrecos (ver §6.8.1)
  soMao {preco, duracaoMin}, soPe {preco, duracaoMin}, maoEPe {preco, duracaoMin}

Atendimento
  id, clienteId, mao (sim/não), pe (sim/não) — pelo menos um,
  inicio (data e hora), duracaoMin,
  valor (R$; preenchido pela tabela de preços, editável),
  status: marcado | feito | faltou | cancelado,
  pago: sim/não, formaPagamento: pix | dinheiro | cartao,
  observacao

Config
  diasClienteSumida (padrão 30),
  mensagemConfirmacao, mensagemLembrete, mensagemSumida (modelos com {nome}, {data}, {hora}, {servico}),
  ultimoBackupEm
```

Na primeira abertura, a tabela de preços vem com valores de exemplo e o app pede para ela ajustar.

Apagar cliente que tem atendimentos: pedir confirmação; os atendimentos dela também são apagados (ou bloquear — escolha do construtor, desde que o Caixa não fique inconsistente).

### 6.3 Agenda
- Abre no **dia de hoje**; navega entre dias e alterna para **visão da semana**.
- Cada horário mostra: hora, cliente, mão e/ou pé, valor, situação (cor/ícone).
- Rodapé do dia: total previsto e total recebido.
- **Novo horário**: escolher/buscar cliente (ou cadastrar na hora só com nome e telefone), ligar [Mão] e/ou [Pé], data, hora. Duração e valor vêm preenchidos.
- Avisar (sem impedir) se o horário encaixar por cima de outro.
- Tocar num horário: marcar como feito/faltou/cancelado, registrar pagamento (pago + forma), editar, botão WhatsApp.

### 6.4 Clientes
- Lista com busca por nome ou telefone.
- Ficha: dados, observações, histórico de atendimentos (mais recente primeiro), total já gasto, data da última visita.
- Botões: **WhatsApp** e **+ Horário**.
- Seção/filtro **Clientes sumidas**: clientes cuja última visita *feita* foi há mais de `diasClienteSumida` dias **e** que não têm horário futuro marcado. Mostra há quantos dias, com botão de WhatsApp usando a `mensagemSumida`. Clientes sem nenhum atendimento feito não aparecem aqui.

### 6.5 WhatsApp
- Abre `https://wa.me/55<DDD><número>?text=<mensagem>` — abre o app do WhatsApp com a conversa e o texto pronto; a manicure só aperta enviar. Nada é enviado automaticamente.
- Telefone guardado como digitado, normalizado só na hora de abrir (remove símbolos; adiciona 55 se faltar). Se o telefone estiver vazio ou inválido, o botão avisa.
- Modelos de mensagem editáveis em Ajustes. Exemplos:
  - Confirmação: "Oi {nome}! Confirmando seu horário de {servico} em {data} às {hora}. 💅"
  - Sumida: "Oi {nome}! Faz um tempinho que não te vejo. Bora marcar suas unhas? 💅"

### 6.6 Backup (crítico)
- **Exportar**: gera um arquivo `.json` com todos os dados e data no nome (ex.: `backup-unhas-2026-12-03.json`). No iPhone, usa o menu de compartilhar do sistema, para salvar em Arquivos/iCloud ou mandar pelo WhatsApp; se não der, faz download.
- **Importar**: escolher um arquivo de backup; mostrar resumo (quantas clientes, atendimentos, data do backup) e pedir confirmação; **substitui** todos os dados atuais. Arquivo inválido → mensagem clara, nada é alterado.
- O arquivo carrega uma versão de formato, para backups antigos continuarem importáveis no futuro.
- **Lembrete de backup**: se o último backup tiver mais de 7 dias (ou nunca houve), mostrar um aviso discreto na Agenda com atalho para exportar.
- Pedir armazenamento persistente ao navegador (`navigator.storage.persist()`).
- **Atenção iOS**: os dados do app instalado na Tela de Início são separados dos dados do Safari. Na primeira abertura pelo Safari, mostrar instruções de como instalar e avisar para usar sempre pelo ícone.

### 6.7 Caixa
- Seletor de período: **hoje / este mês** (navegar entre meses).
- Recebido = atendimentos com status *feito* e *pago*, pela data do atendimento.
- Totais por forma de pagamento (Pix, dinheiro, cartão) e número de atendimentos.
- Lista de **pendentes**: atendimentos *feitos* e *não pagos*, com cliente, data e valor; tocar abre o atendimento para registrar pagamento.

### 6.8 Ajustes
- Meus preços: só mão, só pé, mão + pé (preço e duração).
- Dias para considerar cliente sumida.
- Modelos de mensagem do WhatsApp.
- Exportar / importar backup e data do último backup.
- **Aparência** (pedido da usuária): Automático (segue o celular), Claro ou Escuro. Padrão: Automático.

## 6.8.1 Tabela de preços: Mão, Pé e Mão + Pé (pedido da usuária)
- Em **Ajustes → Meus preços**, ela define três valores fixos: **Só mão**, **Só pé**, **Mão + pé**. O preço de "Mão + pé" é próprio e não precisa ser a soma dos outros dois.
- Ao marcar um horário, a tela tem dois botões de ligar/desligar: **[Mão] [Pé]**. O valor é preenchido sozinho na hora:
  - só Mão → preço "Só mão"; só Pé → preço "Só pé"; os dois → preço "Mão + pé".
- Isso substitui ter "Mão", "Pé" e "Pé e Mão" como serviços separados.
- Cada um dos três itens também tem uma **duração padrão** (minha decisão), usada para preencher a duração do horário.
- **Extras** (gel, alongamento, blindagem): ela faz, mas **ficam para depois** (decisão da usuária). Na v1 só existem Mão, Pé e Mão + pé. A estrutura de dados deve permitir acrescentar extras no futuro sem quebrar backups antigos.
- O valor continua editável para aquele horário (desconto, cliente especial), sem mudar a tabela.
- Mudar a tabela vale só para horários novos; os já marcados mantêm o valor que tinham.

## 6.9 Decisões tomadas após a revisão
- **Pagamento sempre à vista** (decisão da usuária): não há sinal nem pagamento parcial; `pago` sim/não é suficiente. **Pix vem selecionado por padrão** como forma de pagamento.

Minhas (confira):
- **Pagamento em qualquer situação**: dá para marcar como pago um horário *marcado* (pagou adiantado) ou *faltou* (taxa de falta). O Caixa conta como recebido todo atendimento *pago*, não só os *feitos*.
- **Endereço fixo**: o endereço do GitHub Pages é definido antes da primeira instalação e não muda — trocar de endereço faz o app instalado abrir vazio (só o backup recupera).
- **Atualizações**: quando houver versão nova do app, aparece um aviso "Nova versão disponível — tocar para atualizar". Os dados não são afetados.
- **Total previsto do dia**: soma dos horários *marcados* e *feitos* (ignora faltou/cancelado).

## 7. Deixado ao construtor
- Estrutura de pastas, nomes de arquivos, wrapper de IndexedDB.
- Detalhes visuais (cores, tipografia, ícones), desde que legível e com toques grandes.
- Ícone do app e nome exibido na Tela de Início (sugestão: "Minhas Unhas").
- Testes automatizados para a lógica pura (clientes sumidas, totais do caixa, normalização de telefone, validação do backup).
- Como apresentar a visão da semana.
