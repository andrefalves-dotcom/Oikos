/**
 * Radar de viagem — backend no Google Apps Script
 * ------------------------------------------------
 * Mesmo esquema do Oikos: a planilha onde este script está vira o banco de dados
 * (cotações salvas) e o script guarda as chaves das APIs, que nunca vão para o app.
 *
 * O que ele faz numa cotação:
 *   1. Gemini lê o pedido ("Floripa de 08/01 a 15/01 saindo de SP, quero gastar 7.000")
 *      e devolve destino, datas, pessoas, orçamento, roteiro, passeios e estimativas de gastos.
 *   2. SerpApi busca voos reais no Google Voos.
 *   3. SerpApi busca hotéis reais no Google Hotéis, já com teto de diária calculado pelo orçamento.
 *   4. O script cruza voos × hotéis × gastos do dia a dia e monta pacotes dentro do orçamento.
 *   5. Câmbio ao vivo (open.er-api.com) quando o destino usa outra moeda.
 *
 * Instalação (detalhes no LEIA-ME.md):
 *   1. Planilha nova > Extensões > Apps Script > cole este arquivo em Code.gs.
 *   2. Configurações do projeto > Propriedades do script: GEMINI_KEY e SERPAPI_KEY.
 *   3. Rode instalar() uma vez. A chave de acesso do app aparece no log e na aba _Radar.
 *   4. Implantar > Nova implantação > App da Web (Executar como: Eu · Acesso: Qualquer pessoa).
 */

var TZ = 'America/Sao_Paulo';
var MODELOS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
var CACHE_HORAS = 6;
var COT_HEADER = ['Salva em', 'Destino', 'Ida', 'Volta', 'Pessoas', 'Pacote', 'Total (R$)', 'Voo (R$)', 'Hotel (R$)', 'Hotel', 'id', 'json'];

/* ======================= instalação ======================= */
function instalar() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('APP_KEY');
  if (!key) { key = Utilities.getUuid().replace(/-/g, '').slice(0, 28); props.setProperty('APP_KEY', key); }
  var ss = getSs_();
  cotSheet_(ss);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'verificarPrecos') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('verificarPrecos').timeBased().atHour(9).everyDays(1).inTimezone(TZ).create();
  var info = ss.getSheetByName('_Radar') || ss.insertSheet('_Radar', 0);
  info.clear();
  var falta = [];
  if (!props.getProperty('GEMINI_KEY')) falta.push('GEMINI_KEY');
  if (!props.getProperty('SERPAPI_KEY')) falta.push('SERPAPI_KEY');
  info.getRange(1, 1, 6, 2).setValues([
    ['Radar de viagem — banco de dados do app', ''],
    ['Chave de acesso (cole no app):', key],
    ['Chaves das APIs:', falta.length ? 'FALTAM: ' + falta.join(', ') + ' (Configurações do projeto > Propriedades do script)' : 'Gemini e SerpApi configuradas'],
    ['Próximo passo:', 'Implantar > Nova implantação > App da Web (Executar como: Eu · Acesso: Qualquer pessoa) e copie a URL /exec.'],
    ['Alertas de preço:', 'O gatilho verificarPrecos roda todo dia às 9h e avisa no ntfy quando uma cotação com alerta ligado fica mais barata.'],
    ['Segurança:', 'Quem tiver a URL + a chave consegue fazer cotações (gasta a sua cota da SerpApi). Para trocar a chave, rode trocarChave().'],
  ]);
  info.getRange('A1').setFontWeight('bold').setFontSize(14);
  info.getRange('B2').setFontWeight('bold').setBackground('#ffe9e5');
  info.setColumnWidth(1, 220); info.setColumnWidth(2, 680);
  Logger.log('Pronto! Chave de acesso: ' + key + (falta.length ? ' — ainda faltam as propriedades: ' + falta.join(', ') : ''));
  return key;
}
function trocarChave() {
  PropertiesService.getScriptProperties().deleteProperty('APP_KEY');
  Logger.log('Nova chave: ' + instalar() + ' — atualize no app (Ajustes > Conexão).');
}
/** Rode para testar as duas APIs sem abrir o app. */
function testar() {
  var r = cotar_({ texto: 'Florianópolis de 08/01 a 15/01 saindo de Cumbica, 2 pessoas, uns 6 a 7 mil sem contar alimentação; ida de madrugada ou início da manhã, volta no fim da tarde e nunca depois das 22h', origem: 'São Paulo', pessoas: 2 });
  Logger.log(JSON.stringify({ ok: r.ok, erro: r.error, destino: r.plano && r.plano.destino, voos: r.voos && r.voos.opcoes.length, hoteis: r.hoteis && r.hoteis.lista.length, pacotes: r.pacotes && r.pacotes.map(function (p) { return p.nome + ' R$ ' + p.total; }) }, null, 1));
}
function getSs_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Radar de viagem — dados');
  props.setProperty('SS_ID', ss.getId());
  return ss;
}

/* ======================= web app ======================= */
function doGet() { return json_({ ok: true, app: 'Radar de viagem', msg: 'Backend no ar. Use pelo app.' }); }
function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'json inválido' }); }
  var key = PropertiesService.getScriptProperties().getProperty('APP_KEY');
  if (!key || !body || body.key !== key) { Utilities.sleep(400); return json_({ ok: false, error: 'unauthorized' }); }
  try {
    switch (body.action) {
      case 'ping': return json_({ ok: true, serverTime: Date.now(), apis: statusApis_() });
      case 'cotar': return json_(cotar_(body));
      case 'planejar': return json_(planejarAcao_(body));
      case 'voos': return json_(etapaVoos_(body.plano));
      case 'hoteis': return json_(etapaHoteis_(body.plano, body.menorVoo));
      case 'flex': return json_(etapaFlex_(body.plano, body.voos));
      case 'pacotes': return json_({ ok: true, pacotes: montarPacotes_(body.plano, (body.voos && body.voos.opcoes) || [], (body.hoteis && body.hoteis.lista) || []) });
      case 'diagnostico': return json_(diagnostico_());
      case 'chaves': return json_(salvarChaves_(body));
      case 'salvar': return json_(salvar_(body.cotacao));
      case 'listar': return json_(listar_());
      case 'excluir': return json_(excluir_(body.id));
      case 'cota': return json_(cotaSerp_());
      case 'conversar': return json_(conversar_(body));
      case 'alerta': return json_(alerta_(body.id, body.ativo));
      case 'config': return json_(config_(body));
      case 'testePush': return json_(push_('Radar de viagem', 'Teste: os alertas de preço vão chegar assim.') ? { ok: true } : { ok: false, error: 'Configure o tópico do ntfy em Ajustes.' });
      case 'verificarAgora': verificarPrecos(); return json_({ ok: true });
      default: return json_({ ok: false, error: 'ação desconhecida' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function statusApis_() { return { gemini: !!prop_('GEMINI_KEY'), serpapi: !!prop_('SERPAPI_KEY') }; }
function hoje_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }

/* ======================= cotação ======================= */
/* A cotação roda em etapas para o app mostrar o que já chegou:
   planejar (Gemini) → voos + hotéis + datas flexíveis (em paralelo) → pacotes.
   cotar_ faz tudo de uma vez (usado pelo testar() e por quem quiser uma chamada só). */
function prepararPlano_(b) {
  if (!prop_('GEMINI_KEY')) return { resp: { ok: false, error: 'Falta a GEMINI_KEY nas Propriedades do script.' } };
  var texto = String(b.texto || '').slice(0, 2000);
  if (!texto.trim()) return { resp: { ok: false, error: 'Pedido vazio.' } };
  var plano = planejar_(texto, b);
  if (!b.unico && plano.modo === 'comparar' && (plano.comparar || []).length >= 2) return { resp: { ok: true, comparar: plano.comparar.slice(0, 3), pedido: texto } };
  if (!b.unico && plano.modo === 'descobrir') return { resp: descobrir_(plano, texto) };
  if (plano.pergunta && !(plano.destino && plano.destino.cidade)) return { resp: { ok: true, pergunta: plano.pergunta } };
  if (!plano.destino || !plano.destino.cidade) return { resp: { ok: false, error: 'Não entendi o destino. Tente: "Florianópolis de 08/01 a 15/01 saindo de SP, 2 pessoas, até R$ 7.000".' } };
  if (!plano.ida || !plano.volta || plano.volta <= plano.ida) return { resp: { ok: false, error: 'Não entendi as datas. Diga ida e volta, por exemplo: de 08/01 a 15/01.' } };
  if (plano.ida < hoje_()) return { resp: { ok: false, error: 'A data de ida (' + plano.ida + ') já passou.' } };
  plano.noites = Math.round((new Date(plano.volta) - new Date(plano.ida)) / 864e5);
  plano.adultos = Math.max(1, num_(plano.adultos) || num_(b.pessoas) || 2);
  plano.criancas = Math.max(0, num_(plano.criancas));
  plano.orcamento = normOrc_(plano.orcamento);
  var bg = plano.bagagem || {};
  plano.bagagem = { despachar: bg.despachar === undefined ? b.mala !== false : !!bg.despachar, por_trecho: bg.por_trecho || {} };
  return { plano: plano, texto: texto };
}
function usaVoo_(p) { return !!(p.voo && p.voo.usar !== false && p.origem && p.origem.aeroportos && p.destino && p.destino.aeroportos); }
function cambioDo_(p) { var m = p.moeda && String(p.moeda.codigo || '').toUpperCase(); return m && m !== 'BRL' ? buscarCambio_(m) : null; }

/** mala despachada: estimativa por trecho e por pessoa (o Gemini informa o valor típico de cada companhia) */
function taxaMala_(cia, p) {
  var t = (p.bagagem && p.bagagem.por_trecho) || {};
  var c = String(cia || '').toLowerCase();
  for (var k in t) if (k !== 'padrao' && c.indexOf(k.toLowerCase()) >= 0) return num_(t[k]);
  return num_(t.padrao);
}
function bagagemDe_(o, p) {
  if (!o || !p.bagagem || !p.bagagem.despachar) return 0;
  var ida = o.ida ? taxaMala_(o.ida.cia, p) : 0;
  var volta = o.volta ? taxaMala_(o.volta.cia, p) : ida;
  return Math.round((ida + volta) * (p.adultos + p.criancas));
}
function custoVoo_(o) { return o ? num_(o.preco) + num_(o.bagagem) : 0; }

function etapaVoos_(p) {
  var avisos = [];
  var voos = { modo: '', opcoes: [], url: '', urlVolta: '', erro: '', insights: null, encontrados: 0 };
  if (!prop_('SERPAPI_KEY')) { voos.erro = 'Sem SERPAPI_KEY: voos não foram buscados.'; return { ok: true, voos: voos, avisos: avisos }; }
  if (!usaVoo_(p)) { voos.erro = 'Trajeto sem voo (' + (p.voo && p.voo.motivo || 'melhor ir por terra') + ').'; return { ok: true, voos: voos, avisos: avisos }; }
  voos = opcoesVoo_(p, avisos);
  voos.opcoes.forEach(function (o) { o.bagagem = bagagemDe_(o, p); });
  voos.mala = p.bagagem;
  return { ok: true, voos: voos, avisos: avisos };
}
/** menorVoo: custo do voo mais barato, se já se sabe; senão, a estimativa do Gemini */
function etapaHoteis_(p, menorVoo) {
  var avisos = [];
  var hoteis = { lista: [], url: '', erro: '' };
  if (!prop_('SERPAPI_KEY')) { hoteis.erro = 'Sem SERPAPI_KEY: hotéis não foram buscados.'; return { ok: true, hoteis: hoteis, avisos: avisos }; }
  hoteis = buscarHoteis_(p);
  if (!hoteis.lista.some(ehLuxo_)) juntarHoteis_(hoteis, buscarHoteis_(p, { hotel_class: '4,5', sort_by: 8 }));
  if (p.orcamento.max) {
    var voo = num_(menorVoo) || (usaVoo_(p) ? num_(p.voo_estimado) : 0);
    var teto = Math.floor((p.orcamento.max - voo - extrasOrc_(p.estimativas || {}, 0, p.orcamento)) / p.noites);
    var temBarato = hoteis.lista.some(function (h) { return h.diaria <= teto && (!h.nota || h.nota >= 3.8); });
    if (teto >= 120 && !temBarato) juntarHoteis_(hoteis, buscarHoteis_(p, { max_price: teto, sort_by: 3 }));
    if (teto < 120) avisos.push('O orçamento fica apertado para hospedagem depois do voo e dos gastos básicos.');
  }
  return { ok: true, hoteis: hoteis, avisos: avisos };
}
function etapaFlex_(p, voos) {
  if (!prop_('SERPAPI_KEY') || !usaVoo_(p) || !voos || !(voos.opcoes || []).length) return { ok: true, flex: null };
  try { return { ok: true, flex: buscarFlex_(p, voos) }; } catch (e) { return { ok: true, flex: null }; }
}
function planejarAcao_(b) {
  var r = prepararPlano_(b);
  if (r.resp) return r.resp;
  return { ok: true, criadoEm: Date.now(), pedido: r.texto, plano: r.plano, cambio: cambioDo_(r.plano), temSerp: !!prop_('SERPAPI_KEY'), usaVoo: usaVoo_(r.plano) };
}
function cotar_(b) {
  var r = prepararPlano_(b);
  if (r.resp) return r.resp;
  var plano = r.plano;
  var v = etapaVoos_(plano);
  var menor = v.voos.opcoes.length ? Math.min.apply(null, v.voos.opcoes.map(custoVoo_)) : 0;
  var h = etapaHoteis_(plano, menor);
  var flex = b.flex !== false ? etapaFlex_(plano, v.voos).flex : null;
  var avisos = v.avisos.concat(h.avisos);
  if (!prop_('SERPAPI_KEY')) avisos.push('Sem SERPAPI_KEY: voos e hotéis não foram buscados.');
  return { ok: true, criadoEm: Date.now(), pedido: r.texto, plano: plano, voos: v.voos, hoteis: h.hoteis, pacotes: montarPacotes_(plano, v.voos.opcoes, h.hoteis.lista), flex: flex, cambio: cambioDo_(plano), avisos: avisos };
}

function normOrc_(o) {
  if (typeof o === 'number' || typeof o === 'string') o = { max: num_(o) };
  o = o || {};
  var max = num_(o.max), min = num_(o.min);
  if (min && !max) max = min;
  if (min > max) { var t = min; min = max; max = t; }
  return { min: min, max: max, inclui_alimentacao: o.inclui_alimentacao !== false };
}
var EXTRAS_ = ['alimentacao', 'transporte', 'passeios', 'outros'];
function nivel_(v, i) { return Array.isArray(v) ? (i === 0.5 ? (num_(v[0]) + num_(v[1] !== undefined ? v[1] : v[0])) / 2 : num_(v[i] !== undefined ? v[i] : v[0])) : num_(v); }
/** gastos fora voo/hotel que contam no orçamento (sem alimentação, se a pessoa pediu assim) */
function extrasOrc_(est, i, orc) {
  return EXTRAS_.reduce(function (s, k) { return (k === 'alimentacao' && !orc.inclui_alimentacao) ? s : s + nivel_(est[k], i); }, 0);
}

/* ---------- Gemini ---------- */
function planejar_(texto, b) {
  var anterior = b.anterior ? JSON.stringify(b.anterior).slice(0, 12000) : '';
  var prompt =
    'Você é o planejador de um app de cotação de viagens para um brasileiro. Hoje é ' + hoje_() + ' (fuso de São Paulo).\n' +
    'Origem padrão se o pedido não disser: ' + (b.origem || 'São Paulo') + '. Viajantes padrão se o pedido não disser: ' + (num_(b.pessoas) || 2) + ' adultos.\n' +
    (anterior ? 'COTAÇÃO ANTERIOR (ajuste conforme o pedido e mantenha o resto):\n' + anterior + '\n' : '') +
    'PEDIDO: ' + texto + '\n\n' +
    'Devolva SOMENTE um JSON neste formato:\n' +
    '{"modo":"cotar | comparar | descobrir",\n' +
    '"comparar":["só no modo comparar: um pedido completo por destino, 2 ou 3, repetindo datas, pessoas, orçamento e origem do pedido original"],\n' +
    '"descobrir":{"interesse":"praia|natureza|museus|historia|neve|popular","regiao":"Brasil|America do Sul|Caribe|Europa|America do Norte|qualquer","ida":"","volta":"","mes":0,"duracao":"fim de semana|uma semana|duas semanas"},\n' +
    '"pergunta":"só se for impossível saber o destino no modo cotar; senão vazio",\n' +
    '"origem":{"cidade":"","pais":"Brasil","aeroportos":"todos os aeroportos úteis da cidade, códigos IATA de AEROPORTO separados por vírgula (São Paulo = GRU,CGH,VCP)","preferido":"código IATA se a pessoa preferir um aeroporto (Cumbica/Guarulhos = GRU, Congonhas = CGH, Viracopos = VCP); senão vazio"},\n' +
    '"destino":{"cidade":"","estado_ou_regiao":"","pais":"","aeroportos":"códigos IATA de aeroporto, até 2","lat":0,"lon":0,"resumo":"1-2 frases"},\n' +
    '"ida":"AAAA-MM-DD","volta":"AAAA-MM-DD","adultos":0,"criancas":0,"idades_criancas":[],\n' +
    '"orcamento":{"min":0,"max":0,"inclui_alimentacao":true},\n' +
    '"voo":{"usar":true,"motivo":"","so_diretos":false,\n' +
    '  "ida":{"janelas":[[h_ini,h_fim]],"nao_antes":null,"nao_depois":null},\n' +
    '  "volta":{"janelas":[[h_ini,h_fim]],"nao_antes":null,"nao_depois":null}},\n' +
    '"hotel":{"busca":"texto para o Google Hotéis, ex.: hotéis e pousadas em Florianópolis, SC (bairro só se o pedido citar)","estrelas_min":0,"observacao":""},\n' +
    '"moeda":{"codigo":"ISO 4217 do destino","nome":""},\n' +
    '"voo_estimado":0,\n' +
    '"bagagem":{"despachar":true,"por_trecho":{"LATAM":0,"GOL":0,"Azul":0,"padrao":0}},\n' +
    '"pontos":[{"nome":"","tipo":"praia|centro|bairro|atração","lat":0,"lon":0}],\n' +
    '"checklist":[{"grupo":"Documentos|Reservar antes|Levar na mala|Antes de sair","item":""}],\n' +
    '"estimativas":{"alimentacao":[econ,conforto],"transporte":[econ,conforto],"passeios":[econ,conforto],"outros":[econ,conforto]},\n' +
    '"passeios":[{"nome":"","tipo":"","duracao":"","preco":0,"dica":"","lat":0,"lon":0}],\n' +
    '"roteiro":[{"dia":"Dia 1 · qui 08/01","plano":""}],\n' +
    '"clima_tipico":"",\n' +
    '"dicas":[{"titulo":"","texto":""}],\n' +
    '"carro":{"recomendado":false,"motivo":""},\n' +
    '"seguro":{"obrigatorio":false,"texto":""},\n' +
    '"premissas":"o que você assumiu por falta de informação"}\n\n' +
    'Regras:\n' +
    '- modo: "comparar" quando a pessoa cita 2 ou 3 destinos para escolher entre eles (ex.: "Floripa ou Porto de Galinhas?"); "descobrir" quando não diz o destino e descreve o tipo de viagem (ex.: "praia em janeiro até 7 mil"); senão "cotar". Nos modos comparar e descobrir, os outros campos podem ficar vazios.\n' +
    '- descobrir.regiao: "Brasil" se a pessoa não falar de exterior. descobrir.mes: 1-12 (0 se der as datas exatas em ida/volta).\n' +
    '- Datas sem ano = próxima ocorrência a partir de hoje.\n' +
    '- voo_estimado: estimativa em reais do voo de ida e volta para o grupo todo (usada só antes de chegar o preço real).\n' +
    '- bagagem.despachar: ' + (b.mala === false ? 'false, salvo se a pessoa pedir mala despachada' : 'true, salvo se a pessoa disser "só mala de mão", "sem mala" ou parecido') + '. por_trecho: preço típico de 1 mala de 23 kg por pessoa por trecho, comprada antecipado, em reais, para as companhias que voam essa rota (0 se a tarifa econômica dessa rota já inclui); "padrao" para as demais.\n' +
    '- pontos: 5 a 8 lugares-chave do destino para situar os hotéis no mapa (praias principais, centro, bairros bons para ficar), com coordenadas reais. Passeios também com lat/lon reais.\n' +
    '- checklist: 12 a 18 itens práticos e específicos deste destino e época (documentos, o que reservar com antecedência, o que levar, o que fazer antes de sair de casa).\n' +
    '- orcamento: em reais, para a viagem toda do grupo. "uns 6, 7 mil" = min 6000, max 7000; "até 7 mil" = min 0, max 7000; sem valor = 0 e 0. inclui_alimentacao=false se a pessoa disser que o valor não inclui comida/alimentação.\n' +
    '- Horários de voo em horas decimais 0–24 (horário local de partida). "início da manhã" ≈ [5,9]; "tarde da noite" ≈ [20,24]; "madrugada" ≈ [0,5]; "final da tarde, começo da noite" ≈ [16,20]. "não depois das 22h" vira nao_depois: 22. Sem preferência: janelas [] e limites null.\n' +
    '- estimativas: TOTAIS em reais para o grupo inteiro, sem voo e sem hospedagem. alimentação = refeições do dia a dia; transporte local = Uber, táxi, transfer, carro alugado (se voo.usar=false, inclua aqui a ida e volta por terra); passeios = os listados; outros = gorjetas e pequenas compras. Preços realistas de alta temporada quando for o caso.\n' +
    '- voo.usar=false se o destino estiver a menos de ~400 km da origem ou não tiver aeroporto útil.\n' +
    '- 5 a 8 passeios reais (preço por pessoa em reais, 0 se gratuito); um item de roteiro por dia, com o dia da semana correto; 4 a 6 dicas práticas.\n' +
    '- seguro.obrigatorio=true para destinos que exigem seguro-viagem (ex.: espaço Schengen).\n' +
    '- Responda em português do Brasil.';
  var j = parseJson_(gemini_(prompt, true));
  if (!j) throw new Error('O Gemini respondeu num formato inesperado. Tente de novo.');
  return j;
}

/** Conversa por voz: responde sobre a cotação atual ou transforma a fala num ajuste/nova cotação. */
function conversar_(b) {
  if (!prop_('GEMINI_KEY')) return { ok: false, error: 'Falta a GEMINI_KEY.' };
  var fala = String(b.fala || '').slice(0, 1500);
  var ctx = b.contexto ? JSON.stringify(b.contexto).slice(0, 14000) : '';
  var hist = (b.historico || []).slice(-6).map(function (m) { return (m.quem === 'eu' ? 'Pessoa: ' : 'App: ') + String(m.texto).slice(0, 400); }).join('\n');
  var prompt =
    'Você é a voz de um app de cotação de viagens, falando com um brasileiro. Hoje é ' + hoje_() + '.\n' +
    (ctx ? 'COTAÇÃO NA TELA (dados reais do app):\n' + ctx + '\n' : 'Ainda não há cotação na tela.\n') +
    (hist ? 'CONVERSA ATÉ AGORA:\n' + hist + '\n' : '') +
    'A PESSOA DISSE: ' + fala + '\n\n' +
    'Devolva SOMENTE JSON: {"acao":"responder|ajustar|nova|escolher","pedido":"","pacote":"","fala":""}\n' +
    '- responder: pergunta sobre a cotação, o destino ou a viagem; responda em "fala" usando só os dados da cotação (valores em reais por extenso curto, ex.: "seis mil e oitocentos reais").\n' +
    '- ajustar: a pessoa quer mudar algo da cotação atual (datas, hotel, horário, orçamento, pessoas). "pedido" = a mudança em uma frase clara. "fala" = frase curta dizendo que vai refazer.\n' +
    '- nova: pede uma viagem diferente, ou ainda não há cotação. "pedido" = o pedido completo em uma frase. "fala" = frase curta dizendo que vai cotar.\n' +
    '- escolher: quer ver um pacote específico; "pacote" = Econômico, Ideal ou Luxo.\n' +
    '"fala" é lida em voz alta: no máximo 3 frases curtas, tom natural, sem listas, sem emojis, sem markdown.';
  var j = parseJson_(gemini_(prompt, true));
  if (!j || !j.fala) return { ok: true, acao: 'responder', fala: 'Desculpe, não entendi. Pode repetir?' };
  j.ok = true;
  return j;
}

function gemini_(prompt, json) {
  var key = prop_('GEMINI_KEY');
  var modelos = (prop_('GEMINI_MODEL') ? [prop_('GEMINI_MODEL')] : []).concat(MODELOS);
  var ultimoErro = '';
  for (var i = 0; i < modelos.length; i++) {
    var cfg = { temperature: 0.4 };
    if (json) cfg.responseMimeType = 'application/json';
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelos[i] + ':generateContent';
    var corpo = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg });
    // chaves novas do AI Studio começam com "AQ." e as antigas com "AIza": as duas vão no cabeçalho x-goog-api-key;
    // se o Google recusar, tenta de novo com a chave na URL
    var res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, payload: corpo });
    var code = res.getResponseCode();
    if (code === 401 || code === 403) {
      var res2 = UrlFetchApp.fetch(url + '?key=' + encodeURIComponent(key), { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: corpo });
      if (res2.getResponseCode() === 200) { res = res2; code = 200; }
    }
    if (code === 200) {
      var d = JSON.parse(res.getContentText());
      var parts = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts || [];
      return parts.map(function (p) { return p.text || ''; }).join('');
    }
    ultimoErro = code + ' ' + res.getContentText().slice(0, 200);
    if (code === 429) throw new Error('Limite do plano grátis do Gemini atingido. Espere um minuto e tente de novo.');
    if ((code === 400 || code === 401 || code === 403) && /API key|ACCESS_TOKEN_TYPE|UNAUTHENTICATED/i.test(ultimoErro)) throw new Error('O Google recusou a GEMINI_KEY (' + code + '). Confira se copiou a chave inteira, sem espaços, nas Propriedades do script.');
    // modelo indisponível: tenta o próximo
  }
  throw new Error('Nenhum modelo do Gemini respondeu (' + ultimoErro + ').');
}
function parseJson_(t) {
  if (!t) return null;
  try { return JSON.parse(t); } catch (e) { /* tenta recortar */ }
  var a = t.indexOf('{'), z = t.lastIndexOf('}');
  if (a < 0 || z <= a) return null;
  try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; }
}

/* ---------- SerpApi (com cache de 6 h: a mesma busca não gasta cota de novo) ---------- */
function qs_(params) {
  return Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] !== undefined && params[k] !== null; })
    .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
}
function ck_(q) { return 'sp' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, q)).slice(0, 22); }
function serp_(params) {
  var q = qs_(params);
  var hit = CacheService.getScriptCache().get(ck_(q));
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* ignora */ } }
  var res = UrlFetchApp.fetch('https://serpapi.com/search.json?' + q + '&api_key=' + encodeURIComponent(prop_('SERPAPI_KEY')), { muteHttpExceptions: true });
  try { return JSON.parse(res.getContentText()); } catch (e) { return { error: 'Resposta inválida da SerpApi (' + res.getResponseCode() + ')' }; }
}
function guardar_(params, valor) {
  try { var s = JSON.stringify(valor); if (s.length < 95000) CacheService.getScriptCache().put(ck_(qs_(params)), s, CACHE_HORAS * 3600); } catch (e) { /* sem cache */ }
}

/* ---------- voos ----------
   Regras:
   - Sempre direto. Conexão só entra se for MUITO vantajosa: 30%+ mais barata que o direto mais barato
     e no máximo 3 h a mais de viagem. Sem nenhum direto na rota, ficam as conexões mais rápidas.
   - Limites de horário ("não depois das 22h") são rígidos; janelas ("início da manhã") são preferência.
   - Aeroporto preferido (ex.: GRU) ganha prioridade, sem excluir os outros.
   - Nacional: dois trechos só de ida (ida e volta escolhidos de forma independente).
     Internacional: ida e volta juntos (preço de ida e volta); as voltas vêm de uma segunda busca. */
var CONEXAO_DESCONTO_MIN = 0.30;
var CONEXAO_HORAS_MAX = 3;

function horaDe_(t) { var m = String(t || '').match(/(\d{1,2}):(\d{2})\s*$/); return m ? Number(m[1]) + Number(m[2]) / 60 : null; }
function trechos_(d) {
  var out = [];
  var add = function (arr, melhor) {
    (arr || []).forEach(function (f) {
      if (!f.price) return;
      var seg = (f.flights || []).map(function (s) {
        return { de: s.departure_airport && s.departure_airport.id, saida: s.departure_airport && s.departure_airport.time, para: s.arrival_airport && s.arrival_airport.id, chegada: s.arrival_airport && s.arrival_airport.time, cia: s.airline, voo: s.flight_number, duracao: s.duration, aviao: s.airplane };
      });
      if (!seg.length) return;
      var cias = []; seg.forEach(function (s) { if (s.cia && cias.indexOf(s.cia) < 0) cias.push(s.cia); });
      out.push({
        melhor: melhor, cia: cias.join(' + '), logo: f.airline_logo || '', segmentos: seg,
        conexoes: (f.layovers || []).map(function (l) { return { aeroporto: l.id, nome: l.name, duracao: l.duration, pernoite: !!l.overnight }; }),
        escalas: (f.layovers || []).length, duracao: num_(f.total_duration), preco: num_(f.price),
        de: seg[0].de, para: seg[seg.length - 1].para, saida: seg[0].saida, chegada: seg[seg.length - 1].chegada,
        hora: horaDe_(seg[0].saida), token: f.departure_token || '',
      });
    });
  };
  add(d.best_flights, true);
  add(d.other_flights, false);
  return out;
}
function regraDireto_(lista, soDiretos) {
  var diretos = lista.filter(function (v) { return v.escalas === 0; });
  if (!diretos.length) {
    return lista.slice().sort(function (a, b) { return a.escalas - b.escalas || a.duracao - b.duracao; }).slice(0, 8)
      .map(function (v) { v.motivo = 'Não há voo direto nesta rota.'; return v; });
  }
  var maisBarato = Math.min.apply(null, diretos.map(function (v) { return v.preco; }));
  var maisRapido = Math.min.apply(null, diretos.map(function (v) { return v.duracao || 9999; }));
  var ok = diretos.slice();
  if (!soDiretos) lista.forEach(function (v) {
    if (v.escalas !== 1) return;
    var eco = maisBarato - v.preco;
    if (eco >= maisBarato * CONEXAO_DESCONTO_MIN && v.duracao - maisRapido <= CONEXAO_HORAS_MAX * 60) {
      v.motivo = 'Conexão que vale a pena: R$ ' + Math.round(eco) + ' (' + Math.round(eco / maisBarato * 100) + '%) mais barata que o direto mais barato.';
      v.economia = Math.round(eco);
      ok.push(v);
    }
  });
  return ok;
}
function dentroLimite_(v, pref) {
  if (!pref || v.hora === null) return true;
  if (pref.nao_antes !== null && pref.nao_antes !== undefined && v.hora < num_(pref.nao_antes)) return false;
  if (pref.nao_depois !== null && pref.nao_depois !== undefined && v.hora > num_(pref.nao_depois)) return false;
  return true;
}
/** penalidade de horário/aeroporto: 0 = perfeito */
function penal_(v, pref, preferido) {
  var p = 0;
  var jan = pref && pref.janelas || [];
  if (v.hora !== null) {
    if (jan.length) {
      var dentro = jan.some(function (j) { return v.hora >= num_(j[0]) && v.hora <= num_(j[1]); });
      if (!dentro) {
        var dist = Math.min.apply(null, jan.map(function (j) { return v.hora < j[0] ? j[0] - v.hora : v.hora - j[1]; }));
        p += 0.15 + Math.min(dist, 6) * 0.05;
      }
    } else if (v.hora < 5 || v.hora >= 23) p += 0.25; // sem preferência: evita madrugada
  }
  if (preferido && v.de && v.de !== preferido && v.para !== preferido) p += 0.12;
  return p;
}
function aplicarPreferencias_(lista, pref, preferido, soDiretos, rotulo, avisos) {
  var base = regraDireto_(lista, soDiretos);
  var noLimite = base.filter(function (v) { return dentroLimite_(v, pref); });
  // sem pedido de horário: voo de madrugada (saída entre 0h e 5h) fica de fora, se houver alternativa
  var semPref = !pref || (!(pref.janelas || []).length && pref.nao_antes == null && pref.nao_depois == null);
  if (semPref) { var diurnos = noLimite.filter(function (v) { return v.hora === null || v.hora >= 5; }); if (diurnos.length) noLimite = diurnos; }
  if (!noLimite.length && base.length) { avisos.push('Nenhum voo de ' + rotulo + ' respeita o limite de horário pedido; mostrando os mais próximos.'); noLimite = base; }
  noLimite.forEach(function (v) { v.pen = Math.round(penal_(v, pref, preferido) * 100) / 100; });
  return noLimite.sort(function (a, b) { return a.preco * (1 + a.pen) - b.preco * (1 + b.pen); }).slice(0, 10);
}
function paramsVoo_(p, de, para, data, extra) {
  // bags = malas de mão: o preço já vem com a mala de mão de cada pessoa
  var o = { engine: 'google_flights', departure_id: de.replace(/\s/g, ''), arrival_id: para.replace(/\s/g, ''), outbound_date: data, adults: p.adultos, children: p.criancas || '', bags: p.adultos + (p.criancas || 0), currency: 'BRL', hl: 'pt-br', gl: 'br' };
  for (var k in extra) o[k] = extra[k];
  return o;
}
function buscaTrechos_(params) {
  var hit = CacheService.getScriptCache().get(ck_(qs_(params)) + 't');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* ignora */ } }
  var d = serp_(params);
  var out = { lista: d.error ? [] : trechos_(d), url: d.search_metadata && d.search_metadata.google_flights_url || '', erro: d.error || '', insights: d.price_insights ? { menor: d.price_insights.lowest_price, nivel: d.price_insights.price_level, faixa: d.price_insights.typical_price_range || null } : null };
  try { var s = JSON.stringify(out); if (s.length < 95000 && !out.erro) CacheService.getScriptCache().put(ck_(qs_(params)) + 't', s, CACHE_HORAS * 3600); } catch (e) { /* sem cache */ }
  return out;
}
function opcoesVoo_(p, avisos) {
  var v = p.voo || {};
  var preferido = p.origem.preferido || '';
  var nacional = /brasil/i.test(p.destino.pais || '') && /brasil/i.test(p.origem.pais || 'Brasil');
  var out = { modo: nacional ? 'trechos' : 'ida-e-volta', opcoes: [], url: '', urlVolta: '', erro: '', insights: null, encontrados: 0 };
  var n = 0;
  if (nacional) {
    var ri = buscaTrechos_(paramsVoo_(p, p.origem.aeroportos, p.destino.aeroportos, p.ida, { type: 2 }));
    var rv = buscaTrechos_(paramsVoo_(p, p.destino.aeroportos, p.origem.aeroportos, p.volta, { type: 2 }));
    out.url = ri.url; out.urlVolta = rv.url; out.insights = ri.insights;
    out.encontrados = ri.lista.length + rv.lista.length;
    if (ri.erro || rv.erro) out.erro = ri.erro || rv.erro;
    var idas = aplicarPreferencias_(ri.lista, v.ida, preferido, v.so_diretos, 'ida', avisos).slice(0, 7);
    var voltas = aplicarPreferencias_(rv.lista, v.volta, preferido, v.so_diretos, 'volta', avisos).slice(0, 7);
    idas.forEach(function (a) { voltas.forEach(function (b) {
      out.opcoes.push({ id: 'o' + (n++), ida: limpa_(a), volta: limpa_(b), preco: a.preco + b.preco, pen: Math.round((a.pen + b.pen) * 100) / 100 });
    }); });
  } else {
    var rt = buscaTrechos_(paramsVoo_(p, p.origem.aeroportos, p.destino.aeroportos, p.ida, { type: 1, return_date: p.volta }));
    out.url = rt.url; out.insights = rt.insights; out.encontrados = rt.lista.length;
    if (rt.erro) out.erro = rt.erro;
    var idasRt = aplicarPreferencias_(rt.lista, v.ida, preferido, v.so_diretos, 'ida', avisos);
    // voltas só para as idas que podem virar pacote (até 3 buscas extras)
    var escolhidas = [];
    ['eco', 'ideal', 'luxo'].forEach(function (t) { var x = melhorPor_(idasRt, t); if (x && escolhidas.indexOf(x) < 0) escolhidas.push(x); });
    escolhidas.forEach(function (a) {
      if (!a.token) { out.opcoes.push({ id: 'o' + (n++), ida: limpa_(a), volta: null, preco: a.preco, pen: a.pen }); return; }
      var rv2 = buscaTrechos_(paramsVoo_(p, p.origem.aeroportos, p.destino.aeroportos, p.ida, { type: 1, return_date: p.volta, departure_token: a.token }));
      var vs = aplicarPreferencias_(rv2.lista, v.volta, preferido, v.so_diretos, 'volta', avisos).slice(0, 5);
      if (!vs.length) { out.opcoes.push({ id: 'o' + (n++), ida: limpa_(a), volta: null, preco: a.preco, pen: a.pen }); return; }
      vs.forEach(function (b) { out.opcoes.push({ id: 'o' + (n++), ida: limpa_(a), volta: limpa_(b), preco: b.preco, pen: Math.round((a.pen + b.pen) * 100) / 100 }); });
    });
  }
  // avisos repetidos
  var vistos = {};
  for (var i = avisos.length - 1; i >= 0; i--) { if (vistos[avisos[i]]) avisos.splice(i, 1); else vistos[avisos[i]] = true; }
  if (!out.opcoes.length && !out.erro) out.erro = 'O Google Voos não trouxe voos para essas datas.';
  return out;
}
function limpa_(v) { var o = {}; for (var k in v) if (k !== 'token') o[k] = v[k]; return o; }
function melhorPor_(lista, tier) {
  if (!lista.length) return null;
  var diretos = lista.filter(function (v) { return v.escalas === 0; });
  var base = tier === 'eco' ? lista : (diretos.length ? diretos : lista);
  var f = tier === 'eco' ? function (v) { return v.preco * (1 + 0.5 * v.pen); }
    : tier === 'ideal' ? function (v) { return v.preco * (1 + 1.5 * v.pen); }
    : function (v) { return v.pen * 10 + (v.duracao || 0) / 60 + v.preco / 100000; };
  return base.slice().sort(function (a, b) { return f(a) - f(b); })[0];
}

/* ---------- hotéis ---------- */
function ehLuxo_(h) { return num_(h.estrelas) >= 4 || num_(h.nota) >= 4.6; }
function juntarHoteis_(base, mais) {
  if (!mais || !mais.lista) return;
  var nomes = {};
  base.lista.forEach(function (h) { nomes[String(h.nome).toLowerCase()] = true; });
  mais.lista.forEach(function (h) { if (!nomes[String(h.nome).toLowerCase()]) { base.lista.push(h); nomes[String(h.nome).toLowerCase()] = true; } });
  base.lista.forEach(function (h, i) { h.id = 'h' + i; });
  if (base.lista.length) base.erro = '';
}
function buscarHoteis_(p, extra) {
  extra = extra || {};
  var classeMin = p.hotel && num_(p.hotel.estrelas_min) >= 2 ? [2, 3, 4, 5].filter(function (x) { return x >= num_(p.hotel.estrelas_min); }).join(',') : '';
  var params = {
    engine: 'google_hotels', q: (p.hotel && p.hotel.busca) || ('hotéis em ' + p.destino.cidade),
    check_in_date: p.ida, check_out_date: p.volta, adults: p.adultos, children: p.criancas || '',
    children_ages: p.criancas ? (p.idades_criancas && p.idades_criancas.length ? p.idades_criancas : Array(p.criancas).fill(8)).slice(0, p.criancas).join(',') : '',
    currency: 'BRL', hl: 'pt-br', gl: 'br', max_price: extra.max_price || '', sort_by: extra.sort_by || '', rating: extra.rating || '',
    hotel_class: extra.hotel_class || classeMin,
  };
  var hit = CacheService.getScriptCache().get(ck_(qs_(params)) + 'h');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* ignora */ } }
  var d = serp_(params);
  var out = { lista: [], url: (d.search_metadata && (d.search_metadata.google_hotels_url || d.search_metadata.google_url)) || '', erro: '' };
  if (d.error) { out.erro = d.error; return out; }
  (d.properties || []).forEach(function (h) {
    var total = h.total_rate && (h.total_rate.extracted_lowest || h.total_rate.extracted_before_taxes_fees);
    var diaria = h.rate_per_night && (h.rate_per_night.extracted_lowest || h.rate_per_night.extracted_before_taxes_fees);
    if (!total && diaria) total = diaria * p.noites;
    if (!total) return;
    out.lista.push({
      id: 'h' + out.lista.length, nome: h.name, tipo: h.type || '', estrelas: h.extracted_hotel_class || 0, nota: h.overall_rating || 0, avaliacoes: h.reviews || 0,
      diaria: Math.round(diaria || total / p.noites), total: Math.round(total), foto: h.images && h.images[0] && h.images[0].thumbnail || '',
      link: h.link || '', lat: h.gps_coordinates && h.gps_coordinates.latitude, lon: h.gps_coordinates && h.gps_coordinates.longitude,
      comodidades: (h.amenities || []).slice(0, 6), descricao: h.description || '',
      fontes: (h.prices || []).slice(0, 3).map(function (x) { return { fonte: x.source, diaria: x.rate_per_night && x.rate_per_night.extracted_lowest, link: x.link || '' }; }),
    });
  });
  out.lista = out.lista.slice(0, 20);
  if (!out.lista.length) out.erro = extra.max_price ? 'Nenhum hotel com diária até R$ ' + extra.max_price + ' nessas datas.' : 'O Google Hotéis não trouxe resultados.';
  try { var s = JSON.stringify(out); if (s.length < 95000) CacheService.getScriptCache().put(ck_(qs_(params)) + 'h', s, CACHE_HORAS * 3600); } catch (e) { /* sem cache */ }
  return out;
}

/* ---------- pacotes: Econômico, Ideal e Luxo ---------- */
function qualHotel_(h) {
  var n = num_(h.nota) || 3.6, e = num_(h.estrelas) || 3;
  return Math.max(0, (n - 3) / 2) * 0.6 + Math.max(0, (e - 2) / 3) * 0.4 + Math.min(num_(h.avaliacoes), 3000) / 3000 * 0.05;
}
function scoreVoo_(o, tier) {
  if (!o) return 0;
  var dir = (o.ida && o.ida.escalas === 0) && (!o.volta || o.volta.escalas === 0);
  var c = custoVoo_(o);
  if (tier === 'eco') return c * (1 + 0.5 * o.pen);
  if (tier === 'ideal') return c * (1 + 1.5 * o.pen) * (dir ? 1 : 1.25);
  return o.pen * 10 + (dir ? 0 : 5) + ((o.ida && o.ida.duracao || 0) + (o.volta && o.volta.duracao || 0)) / 60 + c / 100000;
}
function montarPacotes_(p, opcoes, hoteis) {
  if (!hoteis.length) return [];
  var est = p.estimativas || {};
  var orc = p.orcamento;
  var nivel = { eco: 0, ideal: 0.5, luxo: 1 };
  var noOrc = function (o, h, tier) { return custoVoo_(o) + h.total + extrasOrc_(est, nivel[tier], orc); };
  var cabe = function (t) { return !orc.max || t <= orc.max; };
  var vs = opcoes.length ? opcoes : [null];
  var ord = function (tier) { return vs.slice().sort(function (a, b) { return scoreVoo_(a, tier) - scoreVoo_(b, tier); }); };
  var querHostel = /hostel|albergue/i.test((p.hotel && p.hotel.busca || '') + ' ' + (p.hotel && p.hotel.observacao || ''));
  var base = hoteis.filter(function (h) { return querHostel || !/hostel|albergue/i.test(h.nome + ' ' + h.tipo); });
  if (!base.length) base = hoteis;
  var maisBarato = function (l) { return l.slice().sort(function (a, b) { return a.total - b.total; })[0] || null; };
  var nota = function (h, n) { return !h.nota || h.nota >= n; };
  var oE = ord('eco')[0], vI = ord('ideal').slice(0, 8), oL = ord('luxo')[0];

  // Econômico: o hotel bem avaliado (3,8+) mais barato, com o voo mais em conta
  var hE = maisBarato(base.filter(function (h) { return nota(h, 3.8); })) || maisBarato(base);
  // Ideal: hotel melhor que o do Econômico, voo direto no horário pedido, cabendo no orçamento
  var ideal = function (hRef) {
    var combos = [];
    vI.forEach(function (o) { base.forEach(function (h) {
      if (h.id === hRef.id || qualHotel_(h) <= qualHotel_(hRef)) return;
      var t = noOrc(o, h, 'ideal'), n = 0.5;
      if (!cabe(t)) { t = custoVoo_(o) + h.total + extrasOrc_(est, 0, orc); n = 0; } // gastos do dia a dia no nível econômico para caber
      combos.push({ o: o, h: h, t: t, n: n });
    }); });
    var tots = combos.map(function (c) { return c.t; }).sort(function (a, b) { return a - b; });
    var ref = orc.max || tots[Math.floor(tots.length / 2)] || 1;
    var sc = function (c) { return qualHotel_(c.h) - 0.45 * c.t / ref - 0.6 * (c.o ? c.o.pen : 0); };
    var pool = combos.filter(function (c) { return cabe(c.t) && (num_(c.h.nota) >= 4.2 || num_(c.h.estrelas) >= 4); });
    if (!pool.length) pool = combos.filter(function (c) { return cabe(c.t); });
    if (!orc.max && !pool.length) pool = combos;
    return pool.sort(function (a, b) { return sc(b) - sc(a); })[0] || null;
  };
  var pI = ideal(hE);
  var avisoIdeal = '';
  if (!pI) {
    // nada melhor coube: o Econômico desce para um hotel mais simples, e o hotel dele vira o Ideal
    var hMais = maisBarato(base.filter(function (h) { return h.id !== hE.id && h.total < hE.total && nota(h, 3.5); }));
    var oI = vI[0];
    if (hMais) {
      var t1 = noOrc(oI, hE, 'ideal'), n1 = 0.5;
      if (!cabe(t1)) { t1 = custoVoo_(oI) + hE.total + extrasOrc_(est, 0, orc); n1 = 0; }
      pI = { o: oI, h: hE, t: t1, n: n1 }; hE = hMais;
    }
    if (!pI || !cabe(pI.t)) { pI = null; avisoIdeal = 'Com esse orçamento, não sobra espaço para um pacote melhor que o Econômico.'; }
  }
  // Luxo: hotel melhor que o do Ideal; se nenhum couber, o luxo mais acessível, mostrando quanto passa
  var hRefL = pI ? pI.h : hE;
  var usados = {}; usados[hE.id] = true; if (pI) usados[pI.h.id] = true;
  var livres = base.filter(function (h) { return !usados[h.id]; });
  var candL = livres.filter(function (h) { return ehLuxo_(h) && qualHotel_(h) > qualHotel_(hRefL); });
  if (!candL.length) candL = livres.filter(function (h) { return qualHotel_(h) > qualHotel_(hRefL); });
  var lista = candL.map(function (h) { return { h: h, t: noOrc(oL, h, 'luxo') }; }).sort(function (a, b) { return qualHotel_(b.h) - qualHotel_(a.h) || a.t - b.t; });
  var dentro = lista.filter(function (c) { return cabe(c.t); });
  var pL = dentro[0] || lista.slice().sort(function (a, b) { return a.t - b.t; })[0];

  var pacotes = [];
  pacotes.push(fmtPacote_('Econômico', 'eco', nota(hE, 3.8) ? 'O menor custo, sem abrir mão de lugar bem avaliado.' : 'O menor custo possível, com hospedagem mais simples.', oE, hE, est, orc));
  if (pI) pacotes.push(fmtPacote_('Ideal', pI.n === 0 ? 'ideal0' : 'ideal', (num_(pI.h.nota) >= 4.2 || num_(pI.h.estrelas) >= 4) ? 'Voo direto no horário que você pediu e hotel muito bem avaliado, dentro do orçamento.' : 'O melhor equilíbrio que coube no orçamento.', pI.o, pI.h, est, orc));
  if (pL) pacotes.push(fmtPacote_('Luxo', 'luxo', dentro.length || !orc.max ? 'O hotel mais sofisticado que coube, com os voos mais confortáveis.' : 'Nenhum luxo coube no orçamento: este é o mais acessível, para você ver quanto passa.', oL, pL.h, est, orc));
  if (avisoIdeal) pacotes[0].aviso = avisoIdeal;
  return pacotes;
}
function fmtPacote_(nome, tier, descr, o, h, est, orc) {
  var i = tier === 'eco' || tier === 'ideal0' ? 0 : tier === 'ideal' ? 0.5 : 1;
  if (tier === 'ideal0') tier = 'ideal';
  var partes = { voo: o ? o.preco : 0, bagagem: o ? num_(o.bagagem) : 0, hospedagem: h.total };
  EXTRAS_.forEach(function (k) { partes[k] = Math.round(nivel_(est[k], i)); });
  var total = Object.keys(partes).reduce(function (s, k) { return s + num_(partes[k]); }, 0);
  var noOrc = total - (orc.inclui_alimentacao ? 0 : partes.alimentacao);
  return { nome: nome, tier: tier, descricao: descr, vooId: o ? o.id : null, hotelId: h.id, partes: partes, total: total, noOrcamento: noOrc, folga: orc.max ? Math.round(orc.max - noOrc) : null };
}

/* ---------- câmbio ---------- */
function buscarCambio_(moeda) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('fx');
  var d = null;
  if (hit) { try { d = JSON.parse(hit); } catch (e) { d = null; } }
  if (!d) {
    var res = UrlFetchApp.fetch('https://open.er-api.com/v6/latest/BRL', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return null;
    var raw = JSON.parse(res.getContentText());
    if (raw.result !== 'success') return null;
    d = { rates: raw.rates, atualizado: raw.time_last_update_utc };
    try { cache.put('fx', JSON.stringify(d), 3 * 3600); } catch (e) { /* sem cache */ }
  }
  var r = d.rates && d.rates[moeda];
  if (!r) return null;
  return { moeda: moeda, porReal: r, emReais: 1 / r, usd: d.rates.USD ? 1 / d.rates.USD : null, eur: d.rates.EUR ? 1 / d.rates.EUR : null, atualizado: d.atualizado, fonte: 'ExchangeRate-API (open.er-api.com)' };
}

function cotaSerp_() {
  if (!prop_('SERPAPI_KEY')) return { ok: false, error: 'Sem SERPAPI_KEY' };
  var res = UrlFetchApp.fetch('https://serpapi.com/account.json?api_key=' + encodeURIComponent(prop_('SERPAPI_KEY')), { muteHttpExceptions: true });
  var d = JSON.parse(res.getContentText() || '{}');
  return { ok: !d.error, error: d.error, plano: d.plan_name, restantes: d.total_searches_left, porMes: d.searches_per_month, usadas: d.this_month_usage };
}

/* ======================= cotações salvas ======================= */
function cotSheet_(ss) {
  var sh = ss.getSheetByName('cotacoes');
  if (!sh) {
    sh = ss.insertSheet('cotacoes');
    sh.getRange(1, 1, 1, COT_HEADER.length).setValues([COT_HEADER]).setFontWeight('bold').setBackground('#e3f2ef');
    sh.setFrozenRows(1);
    sh.getRange(1, COT_HEADER.length - 1, 1, 2).setFontColor('#8a9b9d');
  }
  return sh;
}
function safeCell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number') return v;
  var s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s.length > 300 ? s.slice(0, 300) + '…' : s;
}
function salvar_(c) {
  if (!c || !c.id) return { ok: false, error: 'cotação inválida' };
  var js = JSON.stringify(c);
  if (js.length > 49000) return { ok: false, error: 'Cotação grande demais para a planilha.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = cotSheet_(getSs_());
    var pac = c.pacote || {};
    var row = [Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), c.destino, c.ida, c.volta, c.pessoas, pac.nome, pac.total, pac.partes && pac.partes.voo, pac.partes && pac.partes.hospedagem, c.hotelNome, c.id].map(safeCell_).concat([js]);
    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 11, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var i = ids.indexOf(String(c.id));
    if (i >= 0) {
      // mantém o alerta de preço que o servidor acompanha
      try { var antigo = JSON.parse(sh.getRange(i + 2, 12).getValue()); if (antigo.alerta && !c.alerta) { c.alerta = antigo.alerta; row[11] = JSON.stringify(c); } } catch (e) { /* ignora */ }
      sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
    }
    else sh.appendRow(row);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function listar_() {
  var sh = cotSheet_(getSs_());
  if (sh.getLastRow() < 2) return { ok: true, itens: [] };
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, COT_HEADER.length).getValues();
  var itens = [];
  vals.forEach(function (r) { try { if (r[11]) itens.push(JSON.parse(r[11])); } catch (e) { /* linha inválida */ } });
  itens.sort(function (a, b) { return (b.salvaEm || 0) - (a.salvaEm || 0); });
  return { ok: true, itens: itens };
}
function excluir_(id) {
  var sh = cotSheet_(getSs_());
  if (sh.getLastRow() < 2) return { ok: true };
  var ids = sh.getRange(2, 11, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); });
  var i = ids.indexOf(String(id));
  if (i >= 0) sh.deleteRow(i + 2);
  return { ok: true };
}

/* ======================= datas flexíveis (±3 dias) ======================= */
function addDias_(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd'); }
/** Preço de ida e volta (mesma duração de viagem) saindo de 3 dias antes a 3 dias depois. Usa 1 busca. */
function buscarFlex_(p, voos) {
  var amanha = addDias_(hoje_(), 1);
  var ini = addDias_(p.ida, -3); if (ini < amanha) ini = amanha;
  var fim = addDias_(p.ida, 3);
  var temDireto = voos.opcoes.some(function (o) { return o.ida && o.ida.escalas === 0; });
  var params = {
    engine: 'google_flights_calendar', departure_id: p.origem.aeroportos.replace(/\s/g, ''), arrival_id: p.destino.aeroportos.replace(/\s/g, ''),
    type: 1, date_range_start: ini, date_range_end: fim, round_trip_days: p.noites, adults: p.adultos, children: p.criancas || '', bags: p.adultos + (p.criancas || 0),
    currency: 'BRL', hl: 'pt-br', gl: 'br', stops: temDireto ? 1 : '',
  };
  var hit = CacheService.getScriptCache().get(ck_(qs_(params)) + 'f');
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* ignora */ } }
  var d = serp_(params);
  if (d.error || !d.prices) return null;
  var dias = d.prices.filter(function (x) { return x.price; }).map(function (x) { return { ida: x.outbound_date, volta: x.return_date || addDias_(x.outbound_date, p.noites), preco: num_(x.price) }; })
    .sort(function (a, b) { return a.ida < b.ida ? -1 : 1; });
  if (!dias.length) return null;
  var base = dias.filter(function (x) { return x.ida === p.ida; })[0];
  var melhor = dias.slice().sort(function (a, b) { return a.preco - b.preco; })[0];
  var out = { dias: dias, base: base ? base.preco : null, melhor: melhor, soDiretos: temDireto, economia: base ? Math.round(base.preco - melhor.preco) : 0 };
  try { CacheService.getScriptCache().put(ck_(qs_(params)) + 'f', JSON.stringify(out), CACHE_HORAS * 3600); } catch (e) { /* sem cache */ }
  return out;
}

/* ======================= alertas de queda de preço (ntfy) ======================= */
function config_(b) {
  var props = PropertiesService.getScriptProperties();
  if (b.ntfy !== undefined) { var t = String(b.ntfy || '').trim(); if (t) props.setProperty('NTFY_TOPIC', t); else props.deleteProperty('NTFY_TOPIC'); }
  if (b.appUrl) props.setProperty('APP_URL', String(b.appUrl));
  return { ok: true, ntfy: props.getProperty('NTFY_TOPIC') || '' };
}
function push_(titulo, msg) {
  var topic = prop_('NTFY_TOPIC');
  if (!topic) return false;
  var corpo = { topic: topic, title: titulo, message: msg, tags: ['airplane'] };
  if (prop_('APP_URL')) corpo.click = prop_('APP_URL') + '#/salvas';
  var r = UrlFetchApp.fetch('https://ntfy.sh/', { method: 'post', contentType: 'application/json', payload: JSON.stringify(corpo), muteHttpExceptions: true });
  return r.getResponseCode() < 300;
}
function lerSalvas_() {
  var sh = cotSheet_(getSs_());
  if (sh.getLastRow() < 2) return { sh: sh, itens: [] };
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, COT_HEADER.length).getValues();
  var itens = [];
  vals.forEach(function (r, i) { try { if (r[11]) itens.push({ linha: i + 2, c: JSON.parse(r[11]) }); } catch (e) { /* linha inválida */ } });
  return { sh: sh, itens: itens };
}
function gravarJson_(sh, linha, c) { sh.getRange(linha, 12).setValue(JSON.stringify(c)); }
function alerta_(id, ativo) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = lerSalvas_();
    var it = t.itens.filter(function (x) { return String(x.c.id) === String(id); })[0];
    if (!it) return { ok: false, error: 'Cotação não encontrada na planilha. Salve de novo.' };
    var c = it.c;
    if (ativo) c.alerta = { ativo: true, desde: Date.now(), base: c.pacote.total, ultimo: c.pacote.total, menor: c.pacote.total, verificado: 0, historico: [] };
    else if (c.alerta) c.alerta.ativo = false;
    gravarJson_(t.sh, it.linha, c);
    return { ok: true, alerta: c.alerta || null, ntfy: !!prop_('NTFY_TOPIC') };
  } finally { lock.releaseLock(); }
}
function mesmosVoos_(a, b) {
  var n = function (x) { return (x && x.segmentos || []).map(function (s) { return s.voo; }).join('|'); };
  return a && b && n(a) && n(a) === n(b);
}
/** Gatilho diário: refaz a busca de cada cotação com alerta e avisa se o pacote ficou mais barato. */
function verificarPrecos() {
  if (!prop_('SERPAPI_KEY')) return;
  var t = lerSalvas_();
  var hoje = hoje_();
  t.itens.forEach(function (it) {
    var c = it.c, a = c.alerta;
    if (!a || !a.ativo || !c.cot || !c.cot.plano) return;
    var p = c.cot.plano;
    if (p.ida <= hoje) { a.ativo = false; gravarJson_(t.sh, it.linha, c); return; }
    try {
      var partes = JSON.parse(JSON.stringify(c.pacote.partes));
      var vooAntes = c.cot.voos && c.cot.voos.opcoes && c.cot.voos.opcoes[0];
      var hotelAntes = c.cot.hoteis && c.cot.hoteis.lista && c.cot.hoteis.lista[0];
      var obs = [];
      if (vooAntes && vooAntes.ida) {
        if (c.cot.voos.modo === 'trechos') {
          var ri = buscaTrechos_(paramsVoo_(p, p.origem.aeroportos, p.destino.aeroportos, p.ida, { type: 2 }));
          var rv = buscaTrechos_(paramsVoo_(p, p.destino.aeroportos, p.origem.aeroportos, p.volta, { type: 2 }));
          var vi = ri.lista.filter(function (x) { return mesmosVoos_(x, vooAntes.ida); })[0];
          var vv = vooAntes.volta ? rv.lista.filter(function (x) { return mesmosVoos_(x, vooAntes.volta); })[0] : null;
          if (vi && (vv || !vooAntes.volta)) partes.voo = vi.preco + (vv ? vv.preco : 0);
          else obs.push('o voo salvo não aparece mais');
        } else {
          var rt = buscaTrechos_(paramsVoo_(p, p.origem.aeroportos, p.destino.aeroportos, p.ida, { type: 1, return_date: p.volta }));
          var vr = rt.lista.filter(function (x) { return mesmosVoos_(x, vooAntes.ida); })[0];
          if (vr) partes.voo = vr.preco; else obs.push('o voo salvo não aparece mais');
        }
      }
      if (hotelAntes) {
        var hs = buscarHoteis_(p);
        var h = hs.lista.filter(function (x) { return String(x.nome).toLowerCase() === String(hotelAntes.nome).toLowerCase(); })[0];
        if (h) partes.hospedagem = h.total; else obs.push('o hotel não apareceu na busca de hoje');
      }
      var total = Object.keys(partes).reduce(function (s, k) { return s + num_(partes[k]); }, 0);
      var antes = num_(a.ultimo) || num_(c.pacote.total);
      a.historico = (a.historico || []).concat([{ t: Date.now(), total: total, voo: partes.voo, hotel: partes.hospedagem }]).slice(-40);
      a.verificado = Date.now();
      var queda = antes - total;
      if (queda >= Math.max(100, antes * 0.03)) {
        push_('Radar: ' + c.destino + ' ficou mais barato',
          c.pacote.nome + ' caiu R$ ' + Math.round(queda).toLocaleString('pt-BR') + ': agora R$ ' + Math.round(total).toLocaleString('pt-BR') +
          ' (voo R$ ' + Math.round(partes.voo).toLocaleString('pt-BR') + ', hotel R$ ' + Math.round(partes.hospedagem).toLocaleString('pt-BR') + ').' + (obs.length ? ' Obs.: ' + obs.join('; ') + '.' : ''));
      }
      a.ultimo = total;
      a.menor = Math.min(num_(a.menor) || total, total);
      gravarJson_(t.sh, it.linha, c);
    } catch (e) { Logger.log('Alerta ' + c.id + ': ' + e); }
  });
}

/* ======================= descobrir destinos ======================= */
var AREAS_ = { 'brasil': '/m/015fr', 'america do sul': '/m/06n3y', 'caribe': '/m/0261m', 'europa': '/m/02j9z', 'america do norte': '/m/059g4' };
var INTERESSES_ = { praia: '/m/0b3yr', natureza: '/g/11bc58l13w', museus: '/m/09cmq', historia: '/m/03g3w', neve: '/m/071k0' };
function semAcento_(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
/** Uma busca no Google Travel Explore: destinos com preço real de voo e hotel a partir da origem. */
function descobrir_(p, texto) {
  if (!prop_('SERPAPI_KEY')) return { ok: false, error: 'Falta a SERPAPI_KEY para descobrir destinos.' };
  var d = p.descobrir || {};
  var adultos = Math.max(1, num_(p.adultos) || 2), criancas = Math.max(0, num_(p.criancas));
  var orc = normOrc_(p.orcamento);
  var origem = (p.origem && p.origem.aeroportos) || 'GRU,CGH,VCP';
  var params = {
    engine: 'google_travel_explore', departure_id: origem.replace(/\s/g, ''), currency: 'BRL', hl: 'pt-br', gl: 'br',
    adults: adultos, children: criancas || '', bags: adultos + criancas, arrival_area_id: AREAS_[semAcento_(d.regiao)] || '', interest: INTERESSES_[semAcento_(d.interesse)] || '',
  };
  if (d.ida && d.volta && d.volta > d.ida && d.ida > hoje_()) { params.type = 1; params.outbound_date = d.ida; params.return_date = d.volta; }
  else {
    if (num_(d.mes) >= 1 && num_(d.mes) <= 12) params.month = num_(d.mes);
    var dur = semAcento_(d.duracao);
    params.travel_duration = /fim de semana/.test(dur) ? 1 : /duas/.test(dur) ? 3 : 2;
  }
  var hit = CacheService.getScriptCache().get(ck_(qs_(params)) + 'x');
  var r = null;
  if (hit) { try { r = JSON.parse(hit); } catch (e) { r = null; } }
  if (!r) {
    var res = serp_(params);
    if (res.error) return { ok: false, error: 'Google Explorar: ' + res.error };
    r = (res.destinations || []).map(function (x) {
      var ida = x.start_date || '', volta = x.end_date || '';
      var noites = ida && volta ? Math.round((new Date(volta) - new Date(ida)) / 864e5) : 0;
      return {
        nome: x.name, pais: x.country || '', aeroporto: x.destination_airport && x.destination_airport.code || '', ida: ida, volta: volta, noites: noites,
        voo: num_(x.flight_price), hotelNoite: num_(x.hotel_price), duracao: num_(x.flight_duration), escalas: num_(x.number_of_stops),
        cia: x.airline || '', foto: x.thumbnail || '', link: x.link || '', lat: x.gps_coordinates && x.gps_coordinates.latitude, lon: x.gps_coordinates && x.gps_coordinates.longitude,
      };
    }).filter(function (x) { return x.voo > 0; });
    try { CacheService.getScriptCache().put(ck_(qs_(params)) + 'x', JSON.stringify(r), CACHE_HORAS * 3600); } catch (e) { /* sem cache */ }
  }
  r.forEach(function (x) { x.vooHotel = x.voo + x.hotelNoite * x.noites; x.cabe = !orc.max || x.vooHotel <= orc.max * 0.75; });
  r.sort(function (a, b) { return (b.cabe - a.cabe) || (a.escalas === 0 ? 0 : 1) - (b.escalas === 0 ? 0 : 1) || a.vooHotel - b.vooHotel; });
  return { ok: true, descobrir: { pedido: texto, criterios: d, origem: (p.origem && p.origem.cidade) || 'São Paulo', adultos: adultos, criancas: criancas, orcamento: orc, destinos: r.slice(0, 12) } };
}

/* ======================= diagnóstico (assistente de configuração) ======================= */
function diagnostico_() {
  var out = { ok: true, gemini: { ok: false, msg: '' }, serpapi: { ok: false, msg: '' }, planilha: { ok: false, msg: '' }, gatilho: { ok: false, msg: '' }, ntfy: { ok: !!prop_('NTFY_TOPIC'), msg: prop_('NTFY_TOPIC') ? 'Tópico configurado' : 'Opcional: só para alertas de preço' } };
  if (!prop_('GEMINI_KEY')) out.gemini.msg = 'Falta a propriedade GEMINI_KEY';
  else { try { gemini_('Responda só com a palavra ok.', false); out.gemini = { ok: true, msg: 'Chave funcionando' }; } catch (e) { out.gemini.msg = String(e.message || e); } }
  if (!prop_('SERPAPI_KEY')) out.serpapi.msg = 'Falta a propriedade SERPAPI_KEY';
  else { var c = cotaSerp_(); out.serpapi = c.ok ? { ok: true, msg: num_(c.restantes) + ' buscas restantes este mês' } : { ok: false, msg: c.error || 'Chave recusada' }; }
  try { cotSheet_(getSs_()); out.planilha = { ok: true, msg: 'Aba cotacoes pronta' }; } catch (e) { out.planilha.msg = String(e.message || e); }
  var tem = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'verificarPrecos'; });
  out.gatilho = tem ? { ok: true, msg: 'Conferência diária às 9h ativa' } : { ok: false, msg: 'Rode a função instalar de novo no Apps Script' };
  return out;
}

/* ======================= chaves pelo app ======================= */
/** O app manda as chaves do Gemini e da SerpApi (protegido pela chave de acesso) e o script guarda nas Propriedades. */
function salvarChaves_(b) {
  var props = PropertiesService.getScriptProperties();
  var g = String(b.gemini || '').trim(), s = String(b.serpapi || '').trim();
  if (g && !/^[\w.\-]{20,}$/.test(g)) return { ok: false, error: 'A chave do Gemini parece incompleta. Copie de novo, sem espaços.' };
  if (s && !/^[a-f0-9]{40,}$/i.test(s)) return { ok: false, error: 'A chave da SerpApi parece incompleta. Copie de novo, sem espaços.' };
  if (g) props.setProperty('GEMINI_KEY', g);
  if (s) props.setProperty('SERPAPI_KEY', s);
  return diagnostico_();
}
