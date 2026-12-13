# Radar de viagem

Você escreve ou fala o que quer, por exemplo *"Floripa de 08/01 a 15/01 saindo de Cumbica, 2 pessoas, uns 6 a 7 mil sem contar alimentação; ida de madrugada ou início da manhã, volta no fim da tarde e nunca depois das 22h"*. O app busca voos e hotéis com **preço real** e monta três pacotes:

- **Econômico:** o menor custo, com hotel bem avaliado (nota 3,8 ou mais).
- **Ideal:** voo direto no horário pedido e hotel muito bem avaliado (nota 4,2 ou mais, ou 4 estrelas), dentro do orçamento.
- **Luxo:** o melhor hotel que couber. Se nenhum de luxo couber, ele aparece mesmo assim, mostrando quanto passa.

Cada pacote mostra voo, hotel, alimentação, transporte local, passeios e outros gastos, além de quanto sobra ou passa do orçamento. Também traz roteiro dia a dia, previsão do tempo, câmbio (fora do Brasil), links para aluguel de carro e seguro-viagem, opção de salvar e comparar cotações e uma **conversa por voz**.

Ele roda no celular e no computador, instala como app comum e não depende do Claude. Segue a mesma receita do Oikos.

## Como funciona por baixo

| Parte | O que é | Custo |
|---|---|---|
| App | Site estático (HTML/CSS/JS) no GitHub Pages | Grátis |
| Backend | Apps Script numa planilha do Google. Guarda as chaves e as cotações salvas | Grátis |
| Entender o pedido, roteiro e passeios | Gemini API (Google AI Studio) | Grátis no plano gratuito* |
| Voos e hotéis com preço real | SerpApi (Google Voos + Google Hotéis) | 250 buscas/mês grátis; acima disso, US$ 25/mês por 1.000 |
| Tempo | Open-Meteo | Grátis, sem chave |
| Câmbio | ExchangeRate-API (open.er-api.com) | Grátis, sem chave |
| Voz | Reconhecimento e fala do próprio aparelho | Grátis |

\* No plano gratuito do Gemini, o Google pode usar os pedidos para melhorar os modelos. Se não quiser isso, ative o faturamento no AI Studio. O custo por cotação é de centavos.

**Quanto da cota cada cotação gasta:** viagem nacional usa 4 a 6 buscas da SerpApi (ida, volta, de 1 a 3 de hotel e 1 de datas flexíveis). Viagem internacional usa até 8. Com 250 por mês, dá umas 40 a 60 cotações. Dá para desligar as datas flexíveis em Ajustes para economizar 1 busca por cotação. Refazer a mesma busca em até 6 horas (num ajuste, por exemplo) não gasta cota de novo.

### As regras dos voos

- **Sempre direto.** Conexão só entra se for pelo menos **30% mais barata** que o direto mais barato **e** acrescentar no máximo **3 horas**. Quando entra, o app avisa quanto ela economiza.
- Se a rota não tiver nenhum voo direto, ele mostra as conexões mais rápidas e avisa.
- **Limites de horário são rígidos.** Um pedido como "nunca depois das 22h" elimina os voos fora do limite.
- **Janelas de horário são preferência.** "De madrugada ou início da manhã" coloca os voos nessa faixa primeiro, mas não elimina os outros.
- **O aeroporto preferido é prioridade.** Com "de preferência Cumbica", o GRU vem na frente, mas Congonhas e Viracopos continuam nas opções.
- **Nacional:** ida e volta são buscadas separadamente, cada uma no horário certo. **Internacional:** a busca é de ida e volta juntas, porque bilhete separado costuma sair mais caro.
- Os valores dos voos são o total do grupo.

Para mudar esses números, edite `CONEXAO_DESCONTO_MIN` e `CONEXAO_HORAS_MAX` no `Code.gs`.

---

## Parte 1 — Pegar as duas chaves de API · ~5 min

1. **Gemini:** entre em <https://aistudio.google.com/apikey> com sua conta Google e clique em **Create API key**. Copie a chave.
2. **SerpApi:** crie a conta em <https://serpapi.com/users/sign_up> (o plano Free não pede cartão). A chave fica em <https://serpapi.com/manage-api-key>. Copie.

Essas chaves ficam só no script, nunca no app nem no GitHub.

## Parte 2 — Criar o backend (Google Planilhas) · ~5 min

1. No Google Drive, crie uma planilha chamada **Radar de viagem — dados**.
2. Abra **Extensões → Apps Script**.
3. Apague o conteúdo de `Código.gs`, cole o arquivo **`backend/Code.gs`** inteiro e salve.
4. Abra ⚙️ **Configurações do projeto**:
   - em **Fuso horário**, escolha `(GMT-03:00) São Paulo`;
   - em **Propriedades do script → Adicionar propriedade**, crie:
     - `GEMINI_KEY` = a chave do Gemini
     - `SERPAPI_KEY` = a chave da SerpApi
5. Volte ao editor, escolha a função **`instalar`** e clique em **Executar**. Autorize como no Oikos: *Revisar permissões → sua conta → Avançado → Acessar (não seguro) → Permitir*.
6. A **chave de acesso do app** aparece no log e na aba **_Radar** da planilha.
7. Opcional: rode a função **`testar`**. Ela faz uma cotação de Floripa e mostra no log quantos voos, hotéis e pacotes encontrou.
8. Clique em **Implantar → Nova implantação → App da Web**:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
9. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

> **Se um dia você alterar o `Code.gs`:** vá em *Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão*. Assim a URL continua a mesma.

## Parte 3 — O app já está publicado

O app fica dentro do repositório do Oikos, na pasta `radar/`, e já está no ar em:

**https://andrefalves-dotcom.github.io/Oikos/radar/**

Ele tem ícone, nome e instalação próprios, separados do Oikos. Se um dia quiser movê-lo para um repositório só dele, copie a pasta `radar/` inteira para o novo repositório e ligue o GitHub Pages lá.

## Parte 4 — Conectar e instalar

1. Abra o link e vá em **Ajustes → Conexão**. Cole a **URL** e a **chave de acesso** e toque em **Salvar e testar**. Deve aparecer *Conectado. Gemini ok · SerpApi ok*.
2. Em **Padrões**, confira a cidade de saída (São Paulo) e o número de pessoas (2).
3. Instale o app:
   - **Android (Chrome):** menu ⋮ → **Instalar app**.
   - **iPhone (Safari):** Compartilhar → **Adicionar à Tela de Início**.
   - **Computador (Chrome/Edge):** ícone de instalar na barra de endereço.
4. Para a Ana usar também: em Ajustes, toque em **Copiar link de convite** e mande para ela no privado. Lembre que ela gasta a mesma cota da SerpApi.

---

## Novidades desta versão

- **Preço com mala despachada.** Cada voo já inclui a mala de mão (preço real do Google Voos). A mala despachada (1 por pessoa, ida e volta) entra como linha separada no pacote, com o valor típico de cada companhia estimado pelo Gemini. Desligue em **Ajustes → Despachar 1 mala por pessoa** ou diga "só mala de mão" no pedido.
- **Modo descobrir.** Sem destino certo? Peça "praia no Nordeste em fevereiro, uma semana, casal, até 8 mil". O app usa o Google Explorar (1 busca) e mostra destinos com voo e hotel por noite com preço real. **Montar pacotes** cota o destino completo.
- **Comparar destinos.** "Floripa ou Porto de Galinhas de 08/01 a 15/01, 2 pessoas, até 7 mil?" cota os dois (ou três) de uma vez e mostra o Ideal de cada um lado a lado. Gasta as buscas de uma cotação por destino (sem datas flexíveis).
- **Guardar no Oikos.** No pacote, **Guardar no Oikos** cria uma meta com o valor total e a data da ida. Usa a conexão que o Oikos já tem neste aparelho (mesmo endereço), então o Oikos precisa estar conectado à planilha dele.
- **Mapa.** Mostra os hotéis dos pacotes, os outros hotéis, praias e bairros e os passeios. Cada hotel diz a distância (em linha reta) até o ponto mais próximo, por exemplo "a 300 m da Praia Mole".
- **Parcelamento.** "ou 10x de R$ …" ao lado do total. É só a conta; se há juros depende do site. O número de parcelas fica em Ajustes.
- **Checklist da viagem.** Documentos, o que reservar antes, o que levar e o que fazer antes de sair, feito para o destino. As marcações ficam salvas no aparelho.
- **Resultado por etapas.** O roteiro, o mapa e o tempo aparecem em poucos segundos. Voos e hotéis chegam em seguida e os pacotes por último.
- **Configuração guiada.** Em **Ajustes → Configuração guiada** (ou no aviso da tela inicial) estão os 6 passos, com botão para copiar o código do backend e um diagnóstico que testa cada chave.

> **Atualizando o backend de uma versão anterior:** cole o novo `backend/Code.gs` no Apps Script, salve, rode `instalar` uma vez e faça *Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão*.

## Usando

- **Caixinha:** escreva o pedido ou toque no 🎤 para ditar. Quanto mais detalhes, melhor: datas, pessoas, orçamento (e se inclui alimentação), horários, aeroporto, tipo de hotel e bairro.
- **Pacotes:** toque em Econômico, Ideal ou Luxo para ver o detalhe. Em **Trocar voo** e **Trocar hotel** você monta o seu próprio pacote, e o total se recalcula na hora.
- **Ajustar:** peça mudanças em texto livre ("hotel pé na areia", "volta um dia depois", "somos 3"). O app mantém o resto do pedido.
- **Salvar e comparar:** o pacote salvo vai para a aba `cotacoes` da planilha. Na aba **Salvas**, marque 2 ou 3 cotações para ver uma do lado da outra.
- **Compartilhar:** gera um resumo em texto para mandar no WhatsApp.

### Conversa por voz

Toque no botão de ondas ao lado do microfone. O app fala com você, ouve a resposta e continua a conversa até você tocar em **Encerrar**. Dá para:

- pedir uma viagem nova ("quero ir para Porto de Galinhas em fevereiro, até 9 mil");
- ajustar a cotação ("troca o hotel por um com café da manhã");
- perguntar ("quanto fica o Ideal?", "o voo da volta sai que horas?", "o que tem para fazer lá?");
- pedir um pacote ("me fala do Luxo").

As respostas usam só os dados da cotação na tela. Em **Ajustes → Voz** você escolhe a voz e a velocidade.

> O microfone funciona no Chrome (Android e computador), no Edge e no Safari. Se o seu navegador não reconhecer voz, o app avisa: use o microfone do teclado, que funciona em qualquer lugar. A fala do app usa as vozes do próprio aparelho.

### Datas flexíveis

Abaixo dos pacotes, o app mostra quanto custam os voos (ida e volta, mesmo número de noites, só diretos quando a rota tem direto) saindo de 3 dias antes até 3 dias depois da data pedida. Se outra data sair bem mais barata, ele avisa, e o botão **Cotar** refaz a cotação com aquela data.

### Alertas de queda de preço

1. Instale o app **ntfy** no celular ([Android](https://play.google.com/store/apps/details?id=io.heckel.ntfy) / [iPhone](https://apps.apple.com/app/ntfy/id1625396347)).
2. No Radar, vá em **Ajustes → Alertas de preço**, toque em **Sugerir nome**, depois em **Salvar**. No ntfy, toque em **+** e assine exatamente esse tópico.
3. Toque em **Enviar teste** para conferir se o aviso chega.
4. Em **Salvas**, toque em **Avisar se baixar** na cotação que quer acompanhar.

Todo dia às 9h o script refaz a busca **do mesmo voo e do mesmo hotel** e avisa quando o pacote fica pelo menos R$ 100 (ou 3%) mais barato. O histórico aparece na própria cotação salva. Cada alerta gasta 2 a 3 buscas por dia (umas 60 a 90 por mês), então acompanhe poucas viagens de cada vez. O alerta se desliga sozinho quando a data da ida passa.

> Se você já tinha instalado o script antes desta versão, rode **`instalar`** de novo uma vez para criar o gatilho diário.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| "Chave de acesso inválida" | Confira a chave na aba `_Radar` da planilha. |
| "Falta a GEMINI_KEY/SERPAPI_KEY" | Crie as propriedades na Parte 2, passo 4. |
| "Limite do plano grátis do Gemini" | Espere 1 minuto. São várias cotações seguidas. |
| Nenhum voo/hotel | Datas muito distantes ou rota sem oferta. Teste outra data. A mensagem da SerpApi aparece na tela. |
| Cota da SerpApi acabou | **Ajustes → Ver buscas restantes.** Ela renova todo mês. |
| O Gemini mudou o nome dos modelos | Crie a propriedade `GEMINI_MODEL` com o nome atual (veja em <https://ai.google.dev/gemini-api/docs/models>). |
