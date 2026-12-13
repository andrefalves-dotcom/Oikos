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
function cotar_(b) {
  if (!prop_('GEMINI_KEY')) return { ok: false, error: 'Falta a GEMINI_KEY nas Propriedades do script.' };
  var texto = String(b.texto || '').slice(0, 2000);
  if (!texto.trim()) return { ok: false, error: 'Pedido vazio.' };

  // 1. o Gemini entende o pedido e monta o plano
  var plano = planejar_(texto, b);
  if (plano.pergunta && !(plano.destino && plano.destino.cidade)) return { ok: true, pergunta: plano.pergunta };
  if (!plano.destino || !plano.destino.cidade) return { ok: false, error: 'Não entendi o destino. Tente: "Florianópolis de 08/01 a 15/01 saindo de SP, 2 pessoas, até R$ 7.000".' };
  if (!plano.ida || !plano.volta || plano.volta <= plano.ida) return { ok: false, error: 'Não entendi as datas. Diga ida e volta, por exemplo: de 08/01 a 15/01.' };
  if (plano.ida < hoje_()) return { ok: false, error: 'A data de ida (' + plano.ida + ') já passou.' };
  plano.noites = Math.round((new Date(plano.volta) - new Date(plano.ida)) / 864e5);
  plano.adultos = Math.max(1, num_(plano.adultos) || num_(b.pessoas) || 2);
  plano.criancas = Math.max(0, num_(plano.criancas));
  plano.orcamento = normOrc_(plano.orcamento);

  var temSerp = !!prop_('SERPAPI_KEY');
  var avisos = [];
  if (!temSerp) avisos.push('Sem SERPAPI_KEY: voos e hotéis não foram buscados.');

  var est = plano.estimativas || {};
  var flexLigado = b.flex !== false;

  // 2. voos (regras de voo direto, horários e aeroporto preferido em opcoesVoo_)
  var voos = { modo: '', opcoes: [], url: '', urlVolta: '', erro: '', insights: null, encontrados: 0 };
  var usaVoo = plano.voo && plano.voo.usar !== false && plano.origem && plano.origem.aeroportos && plano.destino.aeroportos;
  if (temSerp && usaVoo) voos = opcoesVoo_(plano, avisos);
  else if (!usaVoo) voos.erro = 'Trajeto sem voo (' + (plano.voo && plano.voo.motivo || 'melhor ir por terra') + ').';

  // 3. hotéis: uma busca geral; buscas extras só quando falta opção de luxo ou opção que caiba no orçamento
  var hoteis = { lista: [], url: '', erro: '' };
  if (temSerp) {
    hoteis = buscarHoteis_(plano);
    if (!hoteis.lista.some(ehLuxo_)) juntarHoteis_(hoteis, buscarHoteis_(plano, { hotel_class: '4,5', sort_by: 8 }));
    if (plano.orcamento.max) {
      var menorVoo = voos.opcoes.length ? Math.min.apply(null, voos.opcoes.map(function (o) { return o.preco; })) : 0;
      var teto = Math.floor((plano.orcamento.max - menorVoo - extrasOrc_(est, 0, plano.orcamento)) / plano.noites);
      var temBarato = hoteis.lista.some(function (h) { return h.diaria <= teto && (!h.nota || h.nota >= 3.8); });
      if (teto >= 120 && !temBarato) juntarHoteis_(hoteis, buscarHoteis_(plano, { max_price: teto, sort_by: 3 }));
      if (teto < 120) avisos.push('O orçamento fica apertado para hospedagem depois do voo e dos gastos básicos.');
    }
  }

  // 4. pacotes Econômico / Ideal / Luxo
  var pacotes = montarPacotes_(plano, voos.opcoes, hoteis.lista);

  // 5. datas flexíveis ±3 dias (1 busca a mais)
  var flex = null;
  if (temSerp && usaVoo && flexLigado && voos.opcoes.length) { try { flex = buscarFlex_(plano, voos); } catch (e) { flex = null; } }

  // 6. câmbio
  var cambio = null;
  var moeda = plano.moeda && String(plano.moeda.codigo || '').toUpperCase();
  if (moeda && moeda !== 'BRL') cambio = buscarCambio_(moeda);

  return { ok: true, criadoEm: Date.now(), pedido: texto, plano: plano, voos: voos, hoteis: hoteis, pacotes: pacotes, flex: flex, cambio: cambio, avisos: avisos };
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
    '{"pergunta":"só se for impossível saber o destino; senão vazio",\n' +
    '"origem":{"cidade":"","pais":"Brasil","aeroportos":"todos os aeroportos úteis da cidade, códigos IATA de AEROPORTO separados por vírgula (São Paulo = GRU,CGH,VCP)","preferido":"código IATA se a pessoa preferir um aeroporto (Cumbica/Guarulhos = GRU, Congonhas = CGH, Viracopos = VCP); senão vazio"},\n' +
    '"destino":{"cidade":"","estado_ou_regiao":"","pais":"","aeroportos":"códigos IATA de aeroporto, até 2","lat":0,"lon":0,"resumo":"1-2 frases"},\n' +
    '"ida":"AAAA-MM-DD","volta":"AAAA-MM-DD","adultos":0,"criancas":0,"idades_criancas":[],\n' +
    '"orcamento":{"min":0,"max":0,"inclui_alimentacao":true},\n' +
    '"voo":{"usar":true,"motivo":"","so_diretos":false,\n' +
    '  "ida":{"janelas":[[h_ini,h_fim]],"nao_antes":null,"nao_depois":null},\n' +
    '  "volta":{"janelas":[[h_ini,h_fim]],"nao_antes":null,"nao_depois":null}},\n' +
    '"hotel":{"busca":"texto para o Google Hotéis, ex.: hotéis e pousadas em Florianópolis, SC (bairro só se o pedido citar)","estrelas_min":0,"observacao":""},\n' +
    '"moeda":{"codigo":"ISO 4217 do destino","nome":""},\n' +
    '"estimativas":{"alimentacao":[econ,conforto],"transporte":[econ,conforto],"passeios":[econ,conforto],"outros":[econ,conforto]},\n' +
    '"passeios":[{"nome":"","tipo":"","duracao":"","preco":0,"dica":""}],\n' +
    '"roteiro":[{"dia":"Dia 1 · qui 08/01","plano":""}],\n' +
    '"clima_tipico":"",\n' +
    '"dicas":[{"titulo":"","texto":""}],\n' +
    '"carro":{"recomendado":false,"motivo":""},\n' +
    '"seguro":{"obrigatorio":false,"texto":""},\n' +
    '"premissas":"o que você assumiu por falta de informação"}\n\n' +
    'Regras:\n' +
    '- Datas sem ano = próxima ocorrência a partir de hoje.\n' +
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
    var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelos[i] + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg }),
    });
    var code = res.getResponseCode();
    if (code === 200) {
      var d = JSON.parse(res.getContentText());
      var parts = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts || [];
      return parts.map(function (p) { return p.text || ''; }).join('');
    }
    ultimoErro = code + ' ' + res.getContentText().slice(0, 200);
    if (code === 429) throw new Error('Limite do plano grátis do Gemini atingido. Espere um minuto e tente de novo.');
    if ((code === 400 || code === 401 || code === 403) && /API key/i.test(ultimoErro)) throw new Error('GEMINI_KEY inválida. Confira nas Propriedades do script.');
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
  var o = { engine: 'google_flights', departure_id: de.replace(/\s/g, ''), arrival_id: para.replace(/\s/g, ''), outbound_date: data, adults: p.adultos, children: p.criancas || '', currency: 'BRL', hl: 'pt-br', gl: 'br' };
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
  if (tier === 'eco') return o.preco * (1 + 0.5 * o.pen);
  if (tier === 'ideal') return o.preco * (1 + 1.5 * o.pen) * (dir ? 1 : 1.25);
  return o.pen * 10 + (dir ? 0 : 5) + ((o.ida && o.ida.duracao || 0) + (o.volta && o.volta.duracao || 0)) / 60 + o.preco / 100000;
}
function montarPacotes_(p, opcoes, hoteis) {
  if (!hoteis.length) return [];
  var est = p.estimativas || {};
  var orc = p.orcamento;
  var nivel = { eco: 0, ideal: 0.5, luxo: 1 };
  var noOrc = function (o, h, tier) { return (o ? o.preco : 0) + h.total + extrasOrc_(est, nivel[tier], orc); };
  var cabe = function (t) { return !orc.max || t <= orc.max; };
  var vs = opcoes.length ? opcoes : [null];
  var ord = function (tier) { return vs.slice().sort(function (a, b) { return scoreVoo_(a, tier) - scoreVoo_(b, tier); }); };
  var querHostel = /hostel|albergue/i.test((p.hotel && p.hotel.busca || '') + ' ' + (p.hotel && p.hotel.observacao || ''));
  var semHostel = function (h) { return querHostel || !/hostel|albergue/i.test(h.nome + ' ' + h.tipo); };
  var base = hoteis.filter(semHostel);
  if (!base.length) base = hoteis;

  // Ideal (decidido primeiro, para o Econômico nunca sair melhor que ele):
  // voos diretos nos horários pedidos + hotel muito bem avaliado, cabendo no orçamento
  var combos = [];
  ord('ideal').slice(0, 8).forEach(function (o) { base.forEach(function (h) { combos.push({ o: o, h: h, t: noOrc(o, h, 'ideal') }); }); });
  var ref = orc.max || Math.max.apply(null, combos.map(function (c) { return c.t; }).concat([1]));
  var bom = function (c) { return num_(c.h.nota) >= 4.2 || num_(c.h.estrelas) >= 4; };
  var pool = combos.filter(function (c) { return cabe(c.t) && bom(c); });
  if (!pool.length) pool = combos.filter(function (c) { return cabe(c.t); });
  if (!pool.length) pool = combos;
  var sc = function (c) { return qualHotel_(c.h) - 0.45 * c.t / ref - 0.6 * (c.o ? c.o.pen : 0); };
  var pI = pool.sort(function (a, b) { return sc(b) - sc(a); })[0];
  var qIdeal = pI ? qualHotel_(pI.h) : 0;

  // Econômico: voo mais em conta (respeitando horários) + hotel bem avaliado (3,8+) mais barato que o do Ideal
  var oE = ord('eco')[0];
  var outros = base.filter(function (h) { return !pI || h.id !== pI.h.id; });
  var candE = outros.filter(function (h) { return (!h.nota || h.nota >= 3.8) && (!pI || h.total < pI.h.total); });
  if (!candE.length) candE = outros.filter(function (h) { return !pI || h.total < pI.h.total; });
  if (!candE.length) candE = outros;
  var hE = candE.slice().sort(function (a, b) { return a.total - b.total; })[0];

  // Luxo: hotel melhor que o do Ideal e o voo mais confortável; se nada couber, o luxo mais acessível, mostrando quanto passa
  var oL = ord('luxo')[0];
  var usados = {}; if (pI) usados[pI.h.id] = true; if (hE) usados[hE.id] = true;
  var livres = base.filter(function (h) { return !usados[h.id]; });
  var candL = livres.filter(function (h) { return ehLuxo_(h) && qualHotel_(h) > qIdeal; });
  if (!candL.length) candL = livres.filter(function (h) { return qualHotel_(h) > qIdeal; });
  if (!candL.length) candL = livres;
  var lista = candL.map(function (h) { return { h: h, t: noOrc(oL, h, 'luxo') }; }).sort(function (a, b) { return qualHotel_(b.h) - qualHotel_(a.h) || a.t - b.t; });
  var dentro = lista.filter(function (c) { return cabe(c.t); });
  var pL = dentro[0] || lista.slice().sort(function (a, b) { return a.t - b.t; })[0];

  var pacotes = [];
  if (hE) pacotes.push(fmtPacote_('Econômico', 'eco', 'O menor custo, sem abrir mão de lugar bem avaliado.', oE, hE, est, orc));
  if (pI) pacotes.push(fmtPacote_('Ideal', 'ideal', bom(pI) ? 'Voo direto no horário que você pediu e hotel muito bem avaliado, dentro do orçamento.' : 'O melhor equilíbrio que coube no orçamento.', pI.o, pI.h, est, orc));
  if (pL) pacotes.push(fmtPacote_('Luxo', 'luxo', dentro.length || !orc.max ? 'O hotel mais sofisticado que coube, com os voos mais confortáveis.' : 'Nenhum luxo coube no orçamento: este é o mais acessível, para você ver quanto passa.', oL, pL.h, est, orc));
  return pacotes;
}
function fmtPacote_(nome, tier, descr, o, h, est, orc) {
  var i = tier === 'eco' ? 0 : tier === 'ideal' ? 0.5 : 1;
  var partes = { voo: o ? o.preco : 0, hospedagem: h.total };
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
    type: 1, date_range_start: ini, date_range_end: fim, round_trip_days: p.noites, adults: p.adultos, children: p.criancas || '',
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
