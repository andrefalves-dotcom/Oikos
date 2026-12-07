/**
 * Oikos — backend no Google Apps Script
 * --------------------------------------
 * A planilha onde este script está vira o banco de dados do app.
 * Cada aba guarda um tipo de registro (lancamentos, contas, tarefas…).
 * As colunas da esquerda são para leitura humana; a coluna "json" é a fonte da verdade.
 *
 * Uso:
 *  1. Na planilha: Extensões > Apps Script. Cole este arquivo inteiro em Code.gs.
 *  2. Rode a função instalar() uma vez (autorize). A chave de acesso aparece no log e na aba _Oikos.
 *  3. Implantar > Nova implantação > App da Web. Executar como: Eu. Acesso: Qualquer pessoa.
 *  4. Copie a URL /exec e cole no app (Ajustes > Sincronização), junto com a chave.
 */

var TZ = 'America/Sao_Paulo';
var NTFY_SERVER = 'https://ntfy.sh/';
var COLS = ['contas', 'lancamentos', 'recorrentes', 'investimentos', 'dividas', 'metas',
  'orcamentos', 'tarefas', 'eventos', 'notas', 'gatilhos', 'config'];
var BASE = ['id', 'serverTs', 'updatedAt', 'updatedBy', 'deleted', 'json'];
var VIEW = {
  contas: [['nome', 'Nome'], ['tipo', 'Tipo'], ['instituicao', 'Instituição'], ['dono', 'Titular'], ['saldoInicial', 'Saldo inicial'], ['limite', 'Limite'], ['diaVencimento', 'Vencimento']],
  lancamentos: [['data', 'Data'], ['descricao', 'Descrição'], ['tipo', 'Tipo'], ['valor', 'Valor'], ['categoria', 'Categoria'], ['contaId', 'Conta/cartão'], ['quem', 'Quem'], ['pago', 'Pago'], ['acertado', 'Acertado'], ['parcela', 'Parcela'], ['notas', 'Anotações']],
  recorrentes: [['descricao', 'Descrição'], ['tipo', 'Tipo'], ['valor', 'Valor'], ['dia', 'Dia'], ['categoria', 'Categoria'], ['quem', 'Quem'], ['ativo', 'Ativa']],
  investimentos: [['nome', 'Nome'], ['tipo', 'Tipo'], ['instituicao', 'Instituição'], ['dono', 'Titular'], ['valorAplicado', 'Aplicado'], ['valorAtual', 'Atual'], ['vencimento', 'Vencimento'], ['resgatado', 'Resgatado']],
  dividas: [['nome', 'Nome'], ['credor', 'Credor'], ['saldoDevedor', 'Saldo devedor'], ['valorParcela', 'Parcela'], ['parcelasRestantes', 'Restantes'], ['diaVencimento', 'Dia'], ['quitada', 'Quitada']],
  metas: [['nome', 'Meta'], ['valorAlvo', 'Alvo'], ['valorAtual', 'Guardado'], ['prazo', 'Prazo']],
  orcamentos: [['categoria', 'Categoria'], ['limite', 'Limite mensal']],
  tarefas: [['titulo', 'Tarefa'], ['responsavel', 'Responsável'], ['prazo', 'Prazo'], ['alarme', 'Alarme'], ['prioridade', 'Prioridade'], ['feito', 'Feito'], ['lista', 'Lista']],
  eventos: [['titulo', 'Evento'], ['data', 'Data'], ['hora', 'Hora'], ['local', 'Local'], ['quem', 'Quem'], ['repetir', 'Repete']],
  notas: [['titulo', 'Título'], ['texto', 'Texto'], ['autor', 'Autor'], ['fixada', 'Fixada']],
  gatilhos: [['nome', 'Nome'], ['tipo', 'Tipo'], ['ativo', 'Ativo']],
  config: [],
};
var DEFAULT_CFG = { pessoas: ['André', 'Ana'], ntfyTopic: '', ntfyTopics: {}, ocultarValores: false, diasAntes: [3, 1, 0], horaAviso: 8, resumoDiario: true, appUrl: '' };

/* ======================= instalação ======================= */
function instalar() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('APP_KEY');
  if (!key) { key = Utilities.getUuid().replace(/-/g, '') .slice(0, 28); props.setProperty('APP_KEY', key); }
  var ss = getSs_();
  COLS.forEach(function (c) { getTable_(ss, c); });
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'verificarAlertas') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('verificarAlertas').timeBased().everyMinutes(5).create();
  var info = ss.getSheetByName('_Oikos') || ss.insertSheet('_Oikos', 0);
  info.clear();
  info.getRange(1, 1, 6, 2).setValues([
    ['Oikos — banco de dados do app', ''],
    ['Chave de acesso (cole no app):', key],
    ['Próximo passo:', 'Implantar > Nova implantação > App da Web (Executar como: Eu · Acesso: Qualquer pessoa) e copie a URL /exec.'],
    ['Importante:', 'Não renomeie as abas nem a coluna "json". Para editar dados, prefira o app.'],
    ['Avisos push:', 'O gatilho verificarAlertas roda a cada 5 minutos e envia avisos pelo ntfy.'],
    ['Segurança:', 'Quem tiver a URL + a chave lê e altera os dados. Para trocar a chave, rode trocarChave().'],
  ]);
  info.getRange('A1').setFontWeight('bold').setFontSize(14);
  info.getRange('B2').setFontWeight('bold').setBackground('#def1ee');
  info.setColumnWidth(1, 220); info.setColumnWidth(2, 640);
  Logger.log('Pronto! Chave de acesso: ' + key);
  return key;
}
function trocarChave() {
  PropertiesService.getScriptProperties().deleteProperty('APP_KEY');
  var k = instalar();
  Logger.log('Nova chave: ' + k + ' — atualize nos aparelhos (Ajustes > Sincronização > Alterar conexão).');
}
function getSs_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Oikos — dados');
  props.setProperty('SS_ID', ss.getId());
  return ss;
}

/* ======================= web app ======================= */
function doGet() { return json_({ ok: true, app: 'Oikos', msg: 'Backend do Oikos no ar. Use pelo app.' }); }
function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'json inválido' }); }
  var key = PropertiesService.getScriptProperties().getProperty('APP_KEY');
  if (!key || !body || body.key !== key) { Utilities.sleep(400); return json_({ ok: false, error: 'unauthorized' }); }
  try {
    if (body.action === 'sync') return json_(sync_(body));
    if (body.action === 'ping') return json_({ ok: true, serverTime: Date.now() });
    if (body.action === 'testPush') return json_(testPush_(body.user));
    if (body.action === 'checkNow') { verificarAlertas(); return json_({ ok: true }); }
    return json_({ ok: false, error: 'ação desconhecida' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ======================= tabelas ======================= */
function headerFor_(col) { return (VIEW[col] || []).map(function (v) { return v[1]; }).concat(BASE); }
function getTable_(ss, col) {
  var sh = ss.getSheetByName(col);
  var header = headerFor_(col);
  if (!sh) {
    sh = ss.insertSheet(col);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#e3edeb');
    sh.setFrozenRows(1);
    var o = (VIEW[col] || []).length;
    sh.getRange(1, o + 1, 1, BASE.length).setFontColor('#8a9b9d');
  }
  var lastRow = sh.getLastRow(), lastCol = Math.max(sh.getLastColumn(), 1);
  var vals = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var cur = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var o2 = (VIEW[col] || []).length;
  var t = { sh: sh, col: col, header: header, o: o2, rows: [], index: {}, dirty: false };
  if (cur.join('|') !== header.join('|')) {
    // versão diferente da planilha: reconstrói a partir da coluna json
    var ji = cur.indexOf('json'), si = cur.indexOf('serverTs');
    vals.forEach(function (r) {
      if (ji < 0 || !r[ji]) return;
      try { var rec = JSON.parse(r[ji]); t.rows.push(rowFor_(col, rec, Number(r[si]) || Date.now(), {})); } catch (e) { /* linha inválida */ }
    });
    sh.clear();
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#e3edeb');
    sh.setFrozenRows(1);
    t.dirty = true;
  } else {
    t.rows = vals;
  }
  t.rows.forEach(function (r, i) { if (r[o2]) t.index[String(r[o2])] = i; });
  return t;
}
function flush_(t) {
  if (!t.dirty) return;
  var w = t.header.length;
  var rows = t.rows.map(function (r) { var x = r.slice(0, w); while (x.length < w) x.push(''); return x; });
  if (rows.length) t.sh.getRange(2, 1, rows.length, w).setValues(rows);
  var extra = t.sh.getLastRow() - 1 - rows.length;
  if (extra > 0) t.sh.getRange(rows.length + 2, 1, extra, w).clearContent();
  t.dirty = false;
}
function safeCell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'boolean') return v ? 'sim' : '';
  if (typeof v === 'number') return v;
  var s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmula
  return s.length > 4000 ? s.slice(0, 4000) + '…' : s;
}
var CONTA_NOMES_ = {};
function rowFor_(col, rec, serverTs) {
  var view = (VIEW[col] || []).map(function (v) {
    var k = v[0], val = rec[k];
    if (k === 'contaId' && val && CONTA_NOMES_[val]) val = CONTA_NOMES_[val];
    if (col === 'lancamentos' && k === 'valor' && !Number(val) && rec.filhos) val = (rec.filhos || []).reduce(function (s, f) { return s + (Number(f.valor) || 0); }, 0);
    return safeCell_(val);
  });
  var js = JSON.stringify(rec);
  if (js.length > 49000) throw new Error('Registro muito grande: ' + rec.id);
  return view.concat([String(rec.id), serverTs, Number(rec.updatedAt) || serverTs, rec.updatedBy || '', rec.deleted ? true : false, js]);
}
function recOf_(t, r) { try { return JSON.parse(r[t.o + 5]); } catch (e) { return null; } }

/* ======================= sincronização ======================= */
function sync_(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = getSs_(), now = Date.now(), since = Number(body.since) || 0;
    var incoming = {};
    (body.records || []).forEach(function (x) {
      if (!x || COLS.indexOf(x.col) < 0 || !x.rec || !x.rec.id) return;
      (incoming[x.col] = incoming[x.col] || []).push(x.rec);
    });
    var tables = {};
    COLS.forEach(function (c) { tables[c] = getTable_(ss, c); });
    // nomes das contas para a coluna legível
    CONTA_NOMES_ = {};
    tables.contas.rows.forEach(function (r) { var rec = recOf_(tables.contas, r); if (rec) CONTA_NOMES_[rec.id] = rec.nome; });
    (incoming.contas || []).forEach(function (rec) { CONTA_NOMES_[rec.id] = rec.nome; });

    var accepted = {};
    COLS.forEach(function (c) {
      var t = tables[c];
      (incoming[c] || []).forEach(function (rec) {
        var i = t.index[rec.id];
        if (i !== undefined) {
          var curUpd = Number(t.rows[i][t.o + 2]) || 0;
          if ((Number(rec.updatedAt) || 0) < curUpd) return; // o servidor tem versão mais nova
          t.rows[i] = rowFor_(c, rec, now);
        } else {
          t.index[rec.id] = t.rows.length;
          t.rows.push(rowFor_(c, rec, now));
        }
        accepted[c + '|' + rec.id] = true;
        t.dirty = true;
      });
      flush_(t);
    });

    var out = [];
    COLS.forEach(function (c) {
      var t = tables[c];
      t.rows.forEach(function (r) {
        if ((Number(r[t.o + 1]) || 0) < since) return;
        if (accepted[c + '|' + r[t.o]]) return;
        var rec = recOf_(t, r);
        if (rec) out.push({ col: c, rec: rec });
      });
    });
    return { ok: true, serverTime: now, records: out };
  } finally {
    lock.releaseLock();
  }
}
function readAll_() {
  var ss = getSs_(), db = {};
  COLS.forEach(function (c) {
    db[c] = {};
    var t = getTable_(ss, c);
    t.rows.forEach(function (r) { var rec = recOf_(t, r); if (rec && !rec.deleted) db[c][rec.id] = rec; });
    flush_(t);
  });
  return db;
}

/* ======================= datas e valores ======================= */
function pad_(n) { return (n < 10 ? '0' : '') + n; }
function ymdUTC_(d) { return d.getUTCFullYear() + '-' + pad_(d.getUTCMonth() + 1) + '-' + pad_(d.getUTCDate()); }
function pd_(s) { var p = String(s).slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], (+p[1] || 1) - 1, +p[2] || 1)); }
function addDays_(s, n) { var d = pd_(s); d.setUTCDate(d.getUTCDate() + n); return ymdUTC_(d); }
function daysBetween_(a, b) { return Math.round((pd_(b) - pd_(a)) / 86400000); }
function ym_(s) { return String(s).slice(0, 7); }
function addMonths_(ym, n) { var p = ym.split('-'); var d = new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)); return d.getUTCFullYear() + '-' + pad_(d.getUTCMonth() + 1); }
function dim_(ym) { var p = ym.split('-'); return new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate(); }
function dateInMonth_(ym, day) { return ym + '-' + pad_(Math.min(Math.max(1, Number(day) || 1), dim_(ym))); }
function proximaData_(dia, hoje) { var d = dateInMonth_(ym_(hoje), dia); if (d < hoje) d = dateInMonth_(addMonths_(ym_(hoje), 1), dia); return d; }
function parseLocal_(s) { try { return Utilities.parseDate(String(s).slice(0, 16), TZ, "yyyy-MM-dd'T'HH:mm"); } catch (e) { return null; } }
function fmt_(d, f) { return Utilities.formatDate(d, TZ, f); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function money_(v, ocultar) {
  if (ocultar) return 'R$ •••';
  var n = Math.round(num_(v) * 100) / 100, s = Math.abs(n).toFixed(2).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-' : '') + 'R$ ' + s[0] + ',' + s[1];
}
var DIAS_ = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function quando_(data, hoje) {
  var diff = daysBetween_(hoje, data);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff < 0) return 'venceu há ' + (-diff) + (diff === -1 ? ' dia' : ' dias');
  return 'em ' + diff + ' dias (' + DIAS_[pd_(data).getUTCDay()] + ', ' + data.slice(8, 10) + '/' + data.slice(5, 7) + ')';
}

/* ======================= cálculos (espelham o app) ======================= */
function all_(db, col) { return Object.keys(db[col] || {}).map(function (k) { return db[col][k]; }); }
function valorL_(l) { var v = num_(l.valor); if (v) return v; return (l.filhos || []).reduce(function (s, f) { return s + num_(f.valor); }, 0); }
function isCartao_(c) { return c && c.tipo === 'cartao'; }
function saldoConta_(db, conta) {
  var s = num_(conta.saldoInicial);
  all_(db, 'lancamentos').forEach(function (l) {
    if (!l.pago) return; var v = valorL_(l);
    if (l.tipo === 'receita' && l.contaId === conta.id) s += v;
    else if (l.tipo === 'despesa' && l.contaId === conta.id) s -= v;
    else if (l.tipo === 'ajuste' && l.contaId === conta.id) s += v;
    else if (l.tipo === 'transferencia') { if (l.contaId === conta.id) s -= v; if (l.contaDestinoId === conta.id) s += v; }
  });
  return Math.round(s * 100) / 100;
}
function faturaAberta_(db, card, hoje) {
  return Math.round(all_(db, 'lancamentos').reduce(function (s, l) {
    if (l.contaId !== card.id || l.pago) return s;
    if (hoje && l.data > hoje) return s;
    if (l.tipo === 'despesa') return s + valorL_(l);
    if (l.tipo === 'receita') return s - valorL_(l);
    return s;
  }, 0) * 100) / 100;
}
function resumoMes_(db, ym) {
  var r = { despesas: 0, porCat: {} };
  all_(db, 'lancamentos').forEach(function (l) {
    if (ym_(l.data) !== ym || l.tipo !== 'despesa') return;
    var v = valorL_(l); r.despesas += v; var c = l.categoria || 'Outros'; r.porCat[c] = (r.porCat[c] || 0) + v;
  });
  return r;
}
function orcLimite_(db, cat) { var o = all_(db, 'orcamentos').filter(function (x) { return x.categoria === cat; })[0]; return o ? num_(o.limite) : 0; }
function metaAtual_(db, m) { return num_(m.valorAtual) + all_(db, 'investimentos').filter(function (i) { return i.metaId === m.id && !i.resgatado; }).reduce(function (s, i) { return s + num_(i.valorAtual); }, 0); }
function eventoNoDia_(ev, dia) {
  if (!ev.data) return false; if (ev.data === dia) return true; if (dia < ev.data) return false; if (ev.ate && dia > ev.ate) return false;
  var a = pd_(ev.data), b = pd_(dia);
  switch (ev.repetir) {
    case 'semanal': return a.getUTCDay() === b.getUTCDay();
    case 'mensal': return a.getUTCDate() === b.getUTCDate() || (a.getUTCDate() > dim_(ym_(dia)) && b.getUTCDate() === dim_(ym_(dia)));
    case 'anual': return a.getUTCDate() === b.getUTCDate() && a.getUTCMonth() === b.getUTCMonth();
    case 'diario': return true;
    default: return false;
  }
}

/* ======================= avisos push ======================= */
function verificarAlertas() {
  var db = readAll_();
  var cfg = {}; Object.keys(DEFAULT_CFG).forEach(function (k) { cfg[k] = DEFAULT_CFG[k]; });
  var shared = db.config.shared || {}; Object.keys(shared).forEach(function (k) { cfg[k] = shared[k]; });
  if (!cfg.ntfyTopic) return;
  var log = sentLog_();
  var now = new Date(), nowMs = now.getTime(), hoje = fmt_(now, 'yyyy-MM-dd'), hora = Number(fmt_(now, 'H')), mes = hoje.slice(0, 7);
  var horaAviso = num_(cfg.horaAviso) || 8, janela = hora >= horaAviso && hora < 22;
  var oc = !!cfg.ocultarValores;
  var queue = [];
  var push = function (key, para, title, message, opts) { if (log.has(key)) return; queue.push({ key: key, para: para || 'Ambos', title: title, message: message, opts: opts || {} }); };
  var JANELA_MS = 6 * 3600 * 1000;

  // 1) alarmes de tarefas e lembretes de lançamentos
  all_(db, 'tarefas').forEach(function (t) {
    if (t.feito || !t.alarme) return; var at = parseLocal_(t.alarme); if (!at) return;
    if (at.getTime() <= nowMs && nowMs - at.getTime() < JANELA_MS) push('alarme|' + t.id + '|' + t.alarme, t.responsavel, '⏰ ' + t.titulo, (t.prazo ? 'Prazo: ' + quando_(t.prazo, hoje) : 'Lembrete de tarefa') + ((t.subtarefas || []).length ? ' · ' + t.subtarefas.filter(function (s) { return !s.feito; }).length + ' subtarefa(s) pendente(s)' : ''), { tags: ['alarm_clock'], priority: 4 });
  });
  all_(db, 'lancamentos').forEach(function (l) {
    if (l.pago || !l.alarme) return; var at = parseLocal_(l.alarme); if (!at) return;
    if (at.getTime() <= nowMs && nowMs - at.getTime() < JANELA_MS) push('alarme|' + l.id + '|' + l.alarme, l.quem, '💸 ' + l.descricao, money_(valorL_(l), oc) + ' · vence ' + quando_(l.data, hoje), { tags: ['money_with_wings'], priority: 4 });
  });
  // 2) lembretes de eventos
  [hoje, addDays_(hoje, 1), addDays_(hoje, 2), addDays_(hoje, 3)].forEach(function (dia) {
    all_(db, 'eventos').forEach(function (e) {
      if (e.lembrete === '' || e.lembrete === undefined || e.lembrete === null || !eventoNoDia_(e, dia)) return;
      var base = parseLocal_(dia + 'T' + (e.hora || '09:00')); if (!base) return;
      var at = base.getTime() - num_(e.lembrete) * 60000;
      if (at <= nowMs && nowMs - at < JANELA_MS) push('evento|' + e.id + '|' + dia, e.quem, '📅 ' + e.titulo, quando_(dia, hoje).replace(/^./, function (c) { return c.toUpperCase(); }) + (e.hora ? ' às ' + e.hora : '') + (e.local ? ' · ' + e.local : ''), { tags: ['calendar'], priority: 4 });
    });
  });

  if (janela) {
    // 3) vencimentos
    var dias = (cfg.diasAntes || []).map(Number), itens = [];
    var addVenc = function (key, para, txt, data) { var diff = daysBetween_(hoje, data); if (dias.indexOf(diff) < 0 && !(diff < 0 && diff >= -3 && dias.indexOf(0) >= 0)) return; var k = 'venc|' + key + '|' + data + '|' + diff; if (log.has(k)) return; itens.push({ key: k, para: para, txt: txt + ' — ' + quando_(data, hoje), diff: diff }); };
    all_(db, 'lancamentos').forEach(function (l) {
      if (l.pago || l.tipo === 'transferencia' || l.tipo === 'ajuste' || !l.data) return;
      var conta = l.contaId && db.contas[l.contaId]; if (isCartao_(conta)) return;
      addVenc(l.id, l.quem, (l.tipo === 'receita' ? '⬆ ' : '') + l.descricao + ' ' + money_(valorL_(l), oc), l.data);
    });
    all_(db, 'dividas').forEach(function (d) {
      if (d.quitada || !d.diaVencimento) return; var data = proximaData_(d.diaVencimento, hoje);
      var pago = (d.pagamentos || []).some(function (p) { return ym_(p.data) === ym_(data); }); if (pago) return;
      addVenc('div' + d.id, d.dono, 'Parcela ' + d.nome + ' ' + money_(d.valorParcela, oc), data);
    });
    all_(db, 'contas').forEach(function (c) {
      if (!isCartao_(c) || c.arquivada || !c.diaVencimento) return; var f = faturaAberta_(db, c, hoje); if (f <= 0) return;
      addVenc('fat' + c.id, c.dono, 'Fatura ' + c.nome + ' ' + money_(f, oc), proximaData_(c.diaVencimento, hoje));
    });
    if (itens.length) {
      itens.sort(function (a, b) { return a.diff - b.diff; });
      var urg = itens.some(function (i) { return i.diff <= 0; });
      queue.push({ keys: itens.map(function (i) { return i.key; }), para: 'Ambos', title: itens.length === 1 ? '🧾 Conta a vencer' : '🧾 ' + itens.length + ' contas a vencer', message: itens.map(function (i) { return '• ' + i.txt; }).join('\n'), opts: { tags: ['receipt'], priority: urg ? 4 : 3 } });
    }

    // 4) gatilhos personalizados
    var res = resumoMes_(db, mes);
    all_(db, 'gatilhos').forEach(function (g) {
      if (g.ativo === false) return;
      var hit = null, key = 'gat|' + g.id + '|' + hoje;
      if (g.tipo === 'orcamento') {
        var lim = orcLimite_(db, g.categoria), gasto = res.porCat[g.categoria] || 0;
        if (lim > 0 && gasto / lim >= num_(g.percentual || 80) / 100) { hit = g.categoria + ' chegou a ' + Math.round(gasto / lim * 100) + '% do orçamento (' + money_(gasto, oc) + ' de ' + money_(lim, oc) + ')'; key = 'gat|' + g.id + '|' + mes; }
      } else if (g.tipo === 'gastoMes') {
        if (res.despesas >= num_(g.valor)) { hit = 'Gastos do mês chegaram a ' + money_(res.despesas, oc); key = 'gat|' + g.id + '|' + mes; }
      } else if (g.tipo === 'saldo') {
        var c = db.contas[g.contaId]; if (c) { var s = saldoConta_(db, c); if (s < num_(g.valor)) hit = c.nome + ' está com ' + money_(s, oc) + ' (mínimo ' + money_(g.valor, oc) + ')'; }
      } else if (g.tipo === 'fatura') {
        var cc = db.contas[g.contaId]; if (cc) { var f = faturaAberta_(db, cc, hoje); if (f >= num_(g.valor)) hit = 'Fatura ' + cc.nome + ' em ' + money_(f, oc); }
      } else if (g.tipo === 'meta') {
        var m = db.metas[g.metaId]; if (m && num_(m.valorAlvo) > 0 && metaAtual_(db, m) >= num_(m.valorAlvo)) { hit = 'Meta "' + m.nome + '" atingida! 🎉'; key = 'gat|' + g.id + '|meta'; }
      }
      if (hit) push(key, g.para, '⚡ ' + (g.nome || 'Alerta do Oikos'), hit, { tags: ['zap'], priority: 4 });
    });

    // 5) resumo do dia
    if (cfg.resumoDiario) {
      var evs = all_(db, 'eventos').filter(function (e) { return eventoNoDia_(e, hoje); }).sort(function (a, b) { return String(a.hora || '').localeCompare(String(b.hora || '')); });
      var tar = all_(db, 'tarefas').filter(function (t) { return !t.feito && t.prazo && t.prazo <= hoje; });
      var vh = all_(db, 'lancamentos').filter(function (l) { return !l.pago && l.data === hoje && (l.tipo === 'despesa' || l.tipo === 'receita') && !isCartao_(db.contas[l.contaId]); });
      var linhas = [];
      evs.forEach(function (e) { linhas.push('📅 ' + (e.hora ? e.hora + ' ' : '') + e.titulo); });
      if (tar.length) linhas.push('✅ ' + tar.length + ' tarefa(s) para hoje ou atrasada(s): ' + tar.slice(0, 4).map(function (t) { return t.titulo; }).join(', ') + (tar.length > 4 ? '…' : ''));
      if (vh.length) linhas.push('🧾 ' + vh.length + ' conta(s) vencendo hoje: ' + money_(vh.reduce(function (s, l) { return s + valorL_(l); }, 0), oc));
      if (linhas.length) push('resumo|' + hoje, 'Ambos', '☀️ Seu dia — ' + DIAS_[pd_(hoje).getUTCDay()] + ', ' + hoje.slice(8, 10) + '/' + hoje.slice(5, 7), linhas.join('\n'), { tags: ['sunny'], priority: 3 });
    }
  }

  queue.forEach(function (q) {
    var topics = topicsFor_(cfg, q.para);
    var ok = false;
    topics.forEach(function (tp) { ok = ntfy_(tp, q.title, q.message, q.opts, cfg) || ok; });
    if (ok) (q.keys || [q.key]).forEach(function (k) { log.add(k); });
  });
  log.save();
}
function topicsFor_(cfg, para) {
  var per = cfg.ntfyTopics || {};
  if (para && para !== 'Ambos' && per[para]) return [per[para]];
  return [cfg.ntfyTopic];
}
function ntfy_(topic, title, message, opts, cfg) {
  if (!topic) return false;
  var payload = { topic: topic, title: title, message: message, tags: opts.tags || [], priority: opts.priority || 3 };
  if (cfg && cfg.appUrl) payload.click = cfg.appUrl;
  try {
    var r = UrlFetchApp.fetch(NTFY_SERVER, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true });
    return r.getResponseCode() < 300;
  } catch (e) { return false; }
}
function testPush_(user) {
  var db = readAll_(), cfg = db.config.shared || {};
  if (!cfg.ntfyTopic) return { ok: false, error: 'Configure o tópico do ntfy no app primeiro.' };
  var topics = [cfg.ntfyTopic];
  Object.keys(cfg.ntfyTopics || {}).forEach(function (p) { if (cfg.ntfyTopics[p] && topics.indexOf(cfg.ntfyTopics[p]) < 0) topics.push(cfg.ntfyTopics[p]); });
  var ok = topics.map(function (t) { return ntfy_(t, '🌿 Oikos funcionando', 'Teste pedido por ' + (user || 'alguém') + '. Os avisos de contas, alarmes e gatilhos chegarão aqui.', { tags: ['seedling'] }, cfg); });
  return ok.some(Boolean) ? { ok: true } : { ok: false, error: 'O ntfy não respondeu.' };
}

/* registro dos avisos já enviados (não repetir) */
function sentLog_() {
  var ss = getSs_(), sh = ss.getSheetByName('_enviados');
  if (!sh) { sh = ss.insertSheet('_enviados'); sh.getRange(1, 1, 1, 2).setValues([['chave', 'enviado em']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  var last = sh.getLastRow();
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, 2).getValues() : [];
  var set = {}; vals.forEach(function (r) { set[r[0]] = true; });
  var novos = [];
  return {
    has: function (k) { return !!set[k]; },
    add: function (k) { if (!set[k]) { set[k] = true; novos.push([k, new Date()]); } },
    save: function () {
      if (novos.length) sh.getRange(sh.getLastRow() + 1, 1, novos.length, 2).setValues(novos);
      var total = sh.getLastRow() - 1;
      if (total > 3000) sh.deleteRows(2, total - 2000);
    },
  };
}
