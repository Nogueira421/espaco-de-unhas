# Minhas Unhas

App para manicure organizar clientes, horários e o caixa direto no celular. Funciona no iPhone e no Android, sem internet, e **os dados ficam só no aparelho**.

## O que o app faz

- **Agenda:** mostra o dia ou a semana. Ao marcar um horário, toque em **Mão**, **Pé** ou nos dois e o valor é preenchido sozinho.
- **Clientes:** cada cliente tem ficha com telefone, observações e histórico. A lista de **Sumidas** mostra quem não volta há mais de 30 dias.
- **WhatsApp:** abre a conversa com a mensagem pronta (confirmação, lembrete ou "faz tempo que não te vejo"). Ela só precisa tocar em enviar.
- **Caixa:** mostra quanto entrou no dia e no mês, separado em Pix, dinheiro e cartão, e o que ainda falta receber.
- **Backup:** salva todos os dados num arquivo, que pode ir para o iCloud, o Google Drive ou o WhatsApp.

## Como instalar no celular

**iPhone (Safari):**
1. Abra o endereço do app no **Safari**.
2. Toque em **Compartilhar** (o quadrado com a seta para cima).
3. Escolha **Adicionar à Tela de Início**.
4. Use o app **sempre pelo ícone**. O que for salvo no Safari não aparece no app instalado.

**Android (Chrome):**
1. Abra o endereço do app no **Chrome**.
2. Toque no menu **⋮** e escolha **Instalar app**.

## Backup: faça toda semana

Os dados existem só no celular. Se o celular quebrar ou for trocado, a única forma de recuperar tudo é pelo backup.

- **Ajustes → Fazer backup agora** salva o arquivo `backup-unhas-AAAA-MM-DD.json`. Guarde no iCloud ou no Drive, ou mande para você mesma no WhatsApp.
- **Ajustes → Restaurar de um backup** troca todos os dados do celular pelos dados do arquivo.
- Se ficar mais de 7 dias sem backup, a Agenda mostra um aviso.
- **Para passar para outro celular:** faça o backup no celular antigo e restaure no novo.

## Para quem cuida do código

Você precisa do Node 20 ou mais novo.

```powershell
npm install
npm test
npm run serve
```

`npm run serve` abre o app em http://localhost:8080.

- O código do app fica em `app/`. É HTML, CSS e JavaScript puro, sem etapa de build.
- A lógica (preços, caixa, sumidas, backup, WhatsApp) fica em `app/js/logic/` e é testada em `tests/`.
- Os dados ficam no IndexedDB do aparelho (`app/js/db.js`).
- Os ícones são gerados por `node tools/gerar-icones.js`.

### Publicar (GitHub Pages)

1. Crie um repositório no GitHub e envie este projeto para a branch `main`.
2. No repositório, abra **Settings → Pages** e, em **Source**, escolha **GitHub Actions**.
3. A cada envio para `main`, o fluxo `.github/workflows/pages.yml` roda os testes e publica a pasta `app/`.

**Não troque o endereço depois que ela instalar.** Num endereço novo, o app abre vazio, e só o backup traz os dados de volta.

### Lançar uma versão nova

1. Altere o código e rode `npm test`.
2. Em `app/sw.js`, aumente `VERSAO`. Se criou arquivos novos, coloque-os em `ARQUIVOS`; o teste avisa se faltar algum.
3. Publique. Quem tiver o app instalado vê o aviso **Nova versão disponível** e toca em **Atualizar**.
