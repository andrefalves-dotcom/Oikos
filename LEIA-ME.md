# Oikos — finanças e planos do casal

*oikos* (οἶκος) é “casa” em grego, a raiz de *economia* (oikos + nomos, a administração da casa).

App de André e Ana para contas, cartões, investimentos, dívidas, metas, planejamento, tarefas, agenda e anotações. Ele funciona no celular e no computador, instala como um app comum, funciona offline e não depende do Claude.

**Como funciona por baixo:**

- **O app** é um site estático (HTML/CSS/JS), hospedado de graça no GitHub Pages.
- **Os dados** ficam numa planilha do Google de vocês. Um pequeno script (Apps Script) nessa planilha faz a sincronização entre os aparelhos.
- **Os avisos push** saem do mesmo script a cada 5 minutos, pelo app gratuito **ntfy**. Eles chegam mesmo com o Oikos fechado.

Sem a planilha conectada, o app funciona normalmente, mas cada aparelho guarda só os próprios dados.

---

## Parte 1 — Publicar o app (GitHub Pages) · ~5 min

1. Entre em <https://github.com> (crie uma conta se não tiver).
2. Clique em **New repository**. Nome: `oikos`. Marque **Public** e clique em **Create repository**.
   - O código não contém nenhum dado nem senha. A chave fica só nos aparelhos de vocês.
3. Na página do repositório, clique em **uploading an existing file**. Arraste **todo o conteúdo** desta pasta (`index.html`, `sw.js`, `manifest.webmanifest` e as pastas `css`, `js`, `icons`, `backend`). Clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em *Branch*, escolha `main` e `/ (root)` e clique em **Save**.
5. Em 1 ou 2 minutos o app estará em `https://SEU-USUARIO.github.io/oikos/`. Esse é o link de vocês.

> Prefere arrastar e soltar? O **Netlify Drop** (<https://app.netlify.com/drop>) também funciona: arraste a pasta inteira e ele gera um link.

## Parte 2 — Criar o banco de dados (Google Planilhas) · ~5 min

1. No Google Drive, crie uma planilha nova chamada **Oikos — dados**. Pode ser na conta de qualquer um dos dois; o dono dela é quem "hospeda" os dados.
2. Na planilha, abra **Extensões → Apps Script**.
3. Apague o conteúdo de `Código.gs`, cole o arquivo **`backend/Code.gs`** inteiro e salve (ícone de disquete).
4. Em ⚙️ **Configurações do projeto**, ajuste o **Fuso horário** para `(GMT-03:00) São Paulo`.
5. No topo do editor, escolha a função **`instalar`** e clique em **Executar**. O Google vai pedir autorização: clique em *Revisar permissões*, escolha a sua conta, depois *Avançado → Acessar (não seguro)* e *Permitir*.
   - Esse aviso aparece porque o script é seu e não passou por revisão do Google. Ele só acessa esta planilha e envia avisos para o ntfy.sh.
6. A **chave de acesso** aparece no log e também na aba **_Oikos** da planilha.
7. Clique em **Implantar → Nova implantação**. Em *Tipo*, escolha **App da Web** e configure:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
8. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

> **Se um dia você alterar o `Code.gs`:** vá em *Implantar → Gerenciar implantações → ✏️ Editar → Versão: Nova versão*. Assim a URL continua a mesma.

## Parte 3 — Conectar e convidar a Ana

1. Abra o link do app (Parte 1) e escolha **André**.
2. Vá em **Ajustes → Sincronização → Conectar**, cole a **URL** e a **chave** e salve. O indicador muda para *Sincronizado*.
3. Ainda em Ajustes, toque em **Convidar Ana**. O app gera um link com a conexão já configurada. Mande pelo WhatsApp.
4. A Ana abre o link no celular e no computador e toca em **Conectar**. Pronto, os dois veem os mesmos dados.

> O link de convite contém a chave de acesso. Mande só para ela, em conversa privada. Se precisar trocar a chave: no Apps Script, rode `trocarChave()` e conecte de novo nos aparelhos.

## Parte 4 — Notificações push (ntfy) · ~3 min

1. Os dois instalam o app **ntfy** ([Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy) / [iPhone](https://apps.apple.com/app/ntfy/id1625396347)). No computador, use <https://ntfy.sh/app> e permita notificações.
2. No Oikos, vá em **Alertas → Configurar push**. O app sugere um tópico aleatório (ex.: `oikos-k3x9…`). Salve.
3. No ntfy, toque em **+**, digite exatamente esse tópico e assine (servidor padrão ntfy.sh).
4. Opcional: crie um tópico só seu e outro só da Ana. Assim alarmes de tarefa vão só para quem é o responsável.
5. Clique em **Enviar teste**. A notificação deve chegar em segundos.

**O que chega por push:**

| Aviso | Quando |
|---|---|
| ⏰ Alarme de tarefa | No horário marcado (com até 5 min de atraso) |
| 📅 Lembrete de evento | X minutos, horas ou dias antes, conforme o evento |
| 💸 Lembrete de conta | No horário marcado no lançamento |
| 🧾 Contas a vencer | 3 dias antes, 1 dia antes e no dia (ajustável), num aviso só, no horário escolhido. Inclui faturas de cartão e parcelas de dívidas |
| ⚡ Gatilhos | Quando a condição bate: orçamento de uma categoria passou de X%, saldo abaixo de R$ Y, fatura acima de R$ Z, gasto do mês acima de R$ W, meta atingida |
| ☀️ Resumo do dia | De manhã: eventos, tarefas do dia e contas vencendo |

O nome do tópico funciona como senha: quem souber o nome vê os avisos. Mantenha o nome aleatório. Se preferir, em *Configurar push* dá para **ocultar os valores (R$)** nas notificações.

## Parte 5 — Instalar como app

- **Android (Chrome):** abra o link → menu ⋮ → **Instalar app** (ou *Adicionar à tela inicial*).
- **iPhone (Safari):** abra o link → botão Compartilhar → **Adicionar à Tela de Início**.
- **Computador (Chrome ou Edge):** abra o link → ícone de instalar na barra de endereço (ou menu → *Instalar Oikos*).

Depois de instalado, o app abre em janela própria e funciona sem internet. As alterações sobem quando a conexão voltar.

## Parte 6 — Trazer a planilha do cartão (Excel no OneDrive)

1. No OneDrive, abra a planilha e vá em **Arquivo → Salvar como → Baixar uma cópia** (.xlsx).
2. No Oikos: **Ajustes → Importar planilha**. Escolha o arquivo.
3. Confira quais colunas são **data**, **descrição** e **valor** (o app tenta adivinhar). Escolha o cartão (ex.: *Nubank da Ana*) e quem gastou.
4. Importar de novo o mesmo arquivo **não duplica**. A Ana pode continuar usando a planilha e reimportar de vez em quando, ou passar a lançar direto no app.

Para mandar dados para o Excel: **Ajustes → Exportar lançamentos (CSV)**. O arquivo abre direto no Excel em português.

---

## Como usar no dia a dia

- **Gasto no cartão do outro:** lance a despesa no cartão da Ana com *Quem = André*. O valor entra em **Entre nós** (no painel e em Contas). Quando acertarem, toque em **Marcar acertado**.
- **Riscar o que foi pago ou feito:** toque no círculo à esquerda de qualquer lançamento, tarefa ou subtarefa.
- **Gastos filhos:** abra a seta ▾ de um lançamento e digite `Pão 12,50` + Enter. Se o valor do lançamento ficar vazio, ele vira a soma dos itens.
- **Parcelado:** em *Novo lançamento*, preencha "Parcelar em". O app cria as parcelas nos meses seguintes. A fatura do mês só conta a parcela do mês; o restante aparece como *comprometido* no limite.
- **Contas fixas:** aluguel, internet, salário… cadastre uma vez (*Repetir todo mês* ou *Planejamento → Contas fixas*). Elas aparecem sozinhas todo mês.
- **Saldo das contas:** o app parte do saldo que você informou e soma ou subtrai só o que está marcado como pago. Se divergir do banco, use **Ajustar saldo**.
- **Pagar fatura:** em Contas, **Pagar fatura** marca os gastos do cartão até hoje como pagos e registra a saída da conta corrente.
- **Investimentos:** atualize o valor uma vez por mês para acompanhar a evolução. Ligue um investimento a uma meta para ela somar sozinha.

## Segurança e privacidade

- Os dados ficam **na planilha de vocês** (Google) e **no aparelho** (armazenamento local do navegador). Nada passa por servidores do Claude ou de terceiros, exceto as notificações (ntfy.sh) e a previsão do tempo (Open-Meteo, só a cidade).
- Quem tiver **URL + chave** lê e altera os dados. Trate como senha. Para revogar, rode `trocarChave()`.
- A planilha pode ser compartilhada com a Ana no Drive normalmente. Edite os dados pelo app, não direto nas células: a coluna `json` é a fonte da verdade.
- **Backup:** Ajustes → *Baixar backup completo*. Vale fazer de vez em quando.

## Arquivos

```
index.html            app
css/styles.css        visual (claro/escuro, paleta verde-azulada)
js/core.js            dados, sincronização e cálculos
js/ui.js              componentes, formulários e gráficos
js/forms.js           formulários de cada tipo de registro
js/views.js           telas
js/app.js             rotas, relógio, clima, notificações, importação
sw.js                 funcionamento offline
manifest.webmanifest  instalação como app
icons/                ícones
backend/Code.gs       script da planilha (sincronização + push)
backend/appsscript.json  manifesto opcional do Apps Script
```

## Problemas comuns

- **"Resposta inesperada do servidor"**: a implantação não está como *Qualquer pessoa*, ou a URL não é a que termina em `/exec`.
- **"Chave de acesso incorreta"**: copie de novo da aba *_Oikos* da planilha.
- **Push não chega**: confira se o tópico no ntfy é idêntico ao do app e se a função `instalar()` foi executada (ela cria o gatilho de 5 em 5 minutos). No Apps Script, em ⏰ *Acionadores*, deve existir `verificarAlertas`.
- **App não atualizou depois de mudar arquivos no GitHub**: feche e abra o app duas vezes (o service worker atualiza em segundo plano).
