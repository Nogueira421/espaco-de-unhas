# Ligar a conta na nuvem (Supabase + Google)

Leva uns 20 minutos, tudo no computador. É grátis. No fim você me manda **só duas coisas**: o endereço do projeto e a chave pública. Senhas e o "segredo" do Google você nunca precisa me mandar.

## 1. Criar o projeto no Supabase

1. Entre em **supabase.com** e clique em **Start your project**. Crie a conta (pode ser com o GitHub que você já usa).
2. Clique em **New project**:
   - **Name:** `minhas-unhas`
   - **Database password:** clique em **Generate** e guarde no seu gerenciador de senhas. (O app não usa essa senha; é só para você.)
   - **Region:** South America (São Paulo)
   - Plano **Free**. Clique em **Create new project** e espere uns 2 minutos.

## 2. Criar a tabela

1. No menu da esquerda, **SQL Editor** → **New query**.
2. Abra o arquivo `supabase/schema.sql` deste projeto, copie tudo, cole lá e clique em **Run**. Deve aparecer "Success".

## 3. Endereços do app

**Authentication** → **URL Configuration**:

- **Site URL:** `https://nogueira421.github.io/espaco-de-unhas/`
- Em **Redirect URLs**, clique em **Add URL** e adicione:
  - `https://nogueira421.github.io/espaco-de-unhas/**`
  - `http://localhost:8080/**` (para eu testar aqui antes de publicar)

Salve.

## 4. Código no e-mail (o plano B do login)

**Authentication** → **Emails** (ou **Email Templates**). Nos modelos **Magic Link** e **Confirm signup**, troque o corpo por:

```html
<h2>Seu código do Minhas Unhas</h2>
<p style="font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
<p>Digite esse número no app. Se não foi você, ignore este e-mail.</p>
```

Assunto sugerido: `Seu código do Minhas Unhas`. Salve os dois.

> O e-mail grátis do Supabase manda poucos por hora. Para uma pessoa só, sobra.

## 5. Login com Google

**Parte A, no Supabase:** **Authentication** → **Sign In / Providers** → **Google**. Deixe a página aberta e copie o **Callback URL** (algo como `https://xxxx.supabase.co/auth/v1/callback`).

**Parte B, no Google:** entre em **console.cloud.google.com** com o seu Gmail.

1. No topo, **Select a project** → **New project** → nome `Minhas Unhas` → **Create**. Selecione o projeto.
2. Menu → **APIs & Services** → **OAuth consent screen** (às vezes aparece como **Google Auth Platform**) → **Get started**:
   - App name: `Minhas Unhas`; e-mail de suporte: o seu.
   - Audience: **External**.
   - Contato: o seu e-mail. Aceite e crie.
3. Em **Audience**, clique em **Publish app** → **Confirm**. (Com nome e e-mail apenas, o Google não pede verificação. Se preferir não publicar, adicione o seu Gmail em **Test users**.)
4. **Clients** → **Create client**:
   - Application type: **Web application**; nome: `Minhas Unhas`.
   - **Authorized JavaScript origins:** `https://nogueira421.github.io`
   - **Authorized redirect URIs:** cole o **Callback URL** da Parte A.
   - **Create**. Aparece um **Client ID** e um **Client secret**.

**Parte C, de volta no Supabase:** na página do Google (Parte A), ligue **Enable Sign in with Google**, cole o **Client ID** e o **Client secret** e clique em **Save**.

## 6. O que me mandar

**Project Settings** → **API Keys** (ou **API**):

- **Project URL**, algo como `https://abcdxyz.supabase.co`
- **Publishable key** (começa com `sb_publishable_`) ou, se só aparecer a antiga, a **anon public**

Essas duas são públicas: vão dentro do app e quem protege os dados são as regras da tabela (cada conta só enxerga o que é seu).

**Nunca mande** a `secret` / `service_role` key, a senha do banco nem o Client secret do Google.

## Bom saber

- O app continua funcionando sem internet. Sem entrar na conta, nada muda.
- Ao entrar pela primeira vez, tudo o que já está no celular sobe para a nuvem. Num celular novo, ao entrar, tudo desce.
- Se o mesmo registro foi mudado nos dois celulares, vale a mudança mais recente.
- Projeto grátis do Supabase é pausado depois de 7 dias sem nenhum uso. Usando o app no dia a dia isso não acontece; se acontecer, é só entrar no supabase.com e clicar em **Restore**. Os dados continuam lá, e o app segue funcionando no celular nesse meio-tempo.
- No iPhone com o app instalado na tela inicial, o login do Google às vezes termina no Safari em vez de voltar para o app. Se acontecer, use **Prefiro entrar com um código no e-mail**.
