/* Oikos — núcleo: utilitários, dados locais, sincronização e cálculos */
'use strict';
const N = (window.N = window.N || {});
N.VERSION = '1.0.0';
N.COLS = ['contas', 'lancamentos', 'recorrentes', 'investimentos', 'dividas', 'metas',
  'orcamentos', 'tarefas', 'eventos', 'notas', 'gatilhos', 'config'];

/* ---------- utilitários ---------- */
N.$ = (s, r = document) => r.querySelector(s);
N.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
N.uid = (p = 'x') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
N.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
N.num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
N.round2 = (v) => Math.round(N.num(v) * 100) / 100;
N.money = (v, opts = {}) => {
  const s = N.num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return opts.sign && N.num(v) > 0 ? '+' + s : s;
};
N.moneyShort = (v) => {
  const n = N.num(v), a = Math.abs(n);
  if (a >= 1e6) return 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (a >= 1e4) return 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return N.money(n);
};
N.parseMoney = (s) => {
  if (typeof s === 'number') return s;
  s = String(s ?? '').replace(/[R$\s]/g, '').trim();
  if (!s) return 0;
  const neg = /^-/.test(s) || /^\(.*\)$/.test(s);
  s = s.replace(/[()\-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? (neg ? -n : n) : 0;
};
N.pct = (v, d = 0) => (N.num(v) * 100).toLocaleString('pt-BR', { maximumFractionDigits: d }) + '%';
const pad = (n) => String(n).padStart(2, '0');
N.ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
N.today = () => N.ymd(new Date());
N.nowLocal = () => { const d = new Date(); return N.ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
N.parseDate = (s) => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
N.parseDT = (s) => { if (!s) return null; const [a, b = '00:00'] = String(s).split('T'); const d = N.parseDate(a); const [h, mi] = b.split(':').map(Number); d.setHours(h || 0, mi || 0, 0, 0); return d; };
N.ym = (s) => String(s || N.today()).slice(0, 7);
N.curYM = () => N.ym(N.today());
N.addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
N.addDays = (s, n) => { const d = N.parseDate(s); d.setDate(d.getDate() + n); return N.ymd(d); };
N.daysBetween = (a, b) => Math.round((N.parseDate(b) - N.parseDate(a)) / 86400000);
N.daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
N.dateInMonth = (ym, day) => ym + '-' + pad(Math.min(Math.max(1, Number(day) || 1), N.daysInMonth(ym)));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
N.MESES = MESES; N.MESES_C = MESES_C; N.DIAS = DIAS;
N.monthLabel = (ym, short) => { const [y, m] = ym.split('-').map(Number); return short ? MESES_C[m - 1] + '/' + String(y).slice(2) : MESES[m - 1] + ' de ' + y; };
N.fmtDate = (s, mode = 'short') => {
  if (!s) return '';
  const d = N.parseDate(s);
  if (mode === 'rel') {
    const diff = N.daysBetween(N.today(), s);
    if (diff === 0) return 'hoje';
    if (diff === 1) return 'amanhã';
    if (diff === -1) return 'ontem';
    if (diff > 1 && diff < 7) return DIAS[d.getDay()];
  }
  if (mode === 'long') return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
  if (mode === 'full') return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  return d.getDate() + ' ' + MESES_C[d.getMonth()];
};
N.fmtDT = (s) => { if (!s) return ''; const [a, b] = String(s).split('T'); return N.fmtDate(a, 'rel') + (b ? ' às ' + b.slice(0, 5) : ''); };
N.hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
N.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
N.norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- armazenamento local ---------- */
const LS = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('storage', e); } },
};
N.LS = LS;
N.local = Object.assign({ user: '', url: '', key: '', theme: 'auto', lastPull: 0, lastSync: 0, localNotify: false, notified: {} }, LS.get('oikos.local', {}));
N.saveLocal = (patch) => { Object.assign(N.local, patch || {}); LS.set('oikos.local', N.local); };

N.db = LS.get('oikos.db', {});
N.COLS.forEach((c) => { if (!N.db[c] || typeof N.db[c] !== 'object') N.db[c] = {}; });
N.pending = LS.get('oikos.pending', {});
const persistNow = () => { LS.set('oikos.db', N.db); LS.set('oikos.pending', N.pending); };
const persist = N.debounce(persistNow, 150);
N.persistNow = persistNow;

/* eventos simples */
const listeners = {};
N.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); };
N.emit = (ev, data) => (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });

N.all = (col, withDeleted) => Object.values(N.db[col] || {}).filter((r) => withDeleted || !r.deleted);
N.get = (col, id) => { const r = (N.db[col] || {})[id]; return r && !r.deleted ? r : null; };
N.save = (col, rec, opts = {}) => {
  const now = Date.now();
  const cur = N.db[col][rec.id] || {};
  const out = Object.assign({}, cur, rec);
  if (!out.id) out.id = N.uid(col.slice(0, 2));
  if (!out.createdAt) out.createdAt = now;
  out.updatedAt = Math.max(now, (cur.updatedAt || 0) + 1);
  out.updatedBy = N.local.user || '';
  N.db[col][out.id] = out;
  N.pending[col + '|' + out.id] = out.updatedAt;
  persist();
  if (!opts.silent) N.emit('change', { col, rec: out });
  N.scheduleSync();
  return out;
};
N.saveMany = (col, recs) => { recs.forEach((r) => N.save(col, r, { silent: true })); N.emit('change', { col }); };
N.del = (col, id, opts) => { const r = N.db[col][id]; if (!r) return; N.save(col, { id, deleted: true }, opts); };

/* ---------- configuração compartilhada ---------- */
N.DEFAULT_CFG = {
  id: 'shared',
  pessoas: ['André', 'Ana'],
  cidade: 'São Paulo', lat: -23.55, lon: -46.63,
  ntfyTopic: '', ntfyTopics: {}, ocultarValores: false,
  diasAntes: [3, 1, 0], horaAviso: 8, resumoDiario: true, appUrl: '',
  catDespesa: ['Mercado', 'Alimentação fora', 'Casa', 'Contas da casa', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Vestuário', 'Assinaturas', 'Presentes', 'Doações', 'Pets', 'Viagem', 'Outros'],
  catReceita: ['Salário', 'Freela', 'Rendimentos', 'Reembolso', 'Presente', 'Outros'],
  listasTarefa: ['Casa', 'Finanças', 'Compras', 'Trabalho', 'Pessoal'],
};
N.cfg = () => Object.assign({}, N.DEFAULT_CFG, N.db.config.shared && !N.db.config.shared.deleted ? N.db.config.shared : {});
N.saveCfg = (patch) => N.save('config', Object.assign({}, N.cfg(), patch, { id: 'shared' }));
N.pessoas = () => N.cfg().pessoas.filter(Boolean);
N.me = () => N.local.user || N.pessoas()[0];

/* ---------- sincronização com Google Planilhas (Apps Script) ---------- */
N.syncState = { status: 'idle', error: '' };
let syncing = false, syncAgain = false, syncTimer = null;
N.isConnected = () => !!(N.local.url && N.local.key);
N.scheduleSync = () => { if (!N.isConnected()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => N.sync(), 1500); };
N.setSyncState = (status, error = '') => { N.syncState = { status, error }; N.emit('sync', N.syncState); };

N.callServer = async (payload) => {
  const res = await fetch(N.local.url, {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(Object.assign({ key: N.local.key, user: N.me(), v: N.VERSION }, payload)),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error('Resposta inesperada do servidor. Confira a URL do Apps Script e se a implantação está como "Qualquer pessoa".'); }
  if (!data.ok) throw new Error(data.error === 'unauthorized' ? 'Chave de acesso incorreta.' : (data.error || 'Erro no servidor'));
  return data;
};

N.sync = async (manual) => {
  if (!N.isConnected()) return false;
  if (!navigator.onLine) { N.setSyncState('offline'); return false; }
  if (syncing) { syncAgain = true; return false; }
  syncing = true; N.setSyncState('syncing');
  try {
    const keys = Object.keys(N.pending);
    const sent = {};
    const records = [];
    keys.forEach((k) => {
      const i = k.indexOf('|'); const col = k.slice(0, i), id = k.slice(i + 1);
      const rec = N.db[col] && N.db[col][id];
      if (rec) { records.push({ col, rec }); sent[k] = rec.updatedAt; }
    });
    const data = await N.callServer({ action: 'sync', since: N.local.lastPull || 0, records });
    keys.forEach((k) => { if (N.pending[k] !== undefined && sent[k] !== undefined && N.pending[k] <= sent[k]) delete N.pending[k]; });
    let changed = false;
    (data.records || []).forEach(({ col, rec }) => {
      if (!N.db[col] || !rec || !rec.id) return;
      const cur = N.db[col][rec.id];
      if (!cur || (rec.updatedAt || 0) > (cur.updatedAt || 0)) { N.db[col][rec.id] = rec; changed = true; }
    });
    N.saveLocal({ lastPull: data.serverTime, lastSync: Date.now() });
    persistNow();
    N.setSyncState('ok');
    if (changed) N.emit('change', { remote: true });
    if (manual) N.toast && N.toast('Sincronizado', 'ok');
    return true;
  } catch (e) {
    console.warn('sync', e);
    N.setSyncState('error', e.message || String(e));
    if (manual) N.toast && N.toast('Falha ao sincronizar: ' + (e.message || e), 'err');
    return false;
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; setTimeout(() => N.sync(), 300); }
  }
};

/* ---------- cálculos financeiros ---------- */
N.TIPOS_CONTA = { corrente: 'Conta corrente', poupanca: 'Poupança', cartao: 'Cartão de crédito', carteira: 'Dinheiro', beneficio: 'Vale/benefício', outra: 'Outra' };
N.TIPOS_INV = ['Tesouro Direto', 'CDB', 'LCI/LCA', 'Poupança', 'Fundos', 'Ações', 'FIIs', 'Previdência', 'Cripto', 'Reserva de emergência', 'Outros'];

N.valorL = (l) => {
  const v = N.num(l.valor);
  if (v) return v;
  return (l.filhos || []).reduce((s, f) => s + N.num(f.valor), 0);
};
N.isCartao = (c) => c && c.tipo === 'cartao';

N.saldoConta = (conta) => {
  let s = N.num(conta.saldoInicial);
  N.all('lancamentos').forEach((l) => {
    if (!l.pago) return;
    const v = N.valorL(l);
    if (l.tipo === 'receita' && l.contaId === conta.id) s += v;
    else if (l.tipo === 'despesa' && l.contaId === conta.id) s -= v;
    else if (l.tipo === 'ajuste' && l.contaId === conta.id) s += v;
    else if (l.tipo === 'transferencia') {
      if (l.contaId === conta.id) s -= v;
      if (l.contaDestinoId === conta.id) s += v;
    }
  });
  return N.round2(s);
};
/* fatura = gastos já lançados até hoje; parcelas futuras ficam no "comprometido" */
N.faturaAberta = (card, ate) => N.round2(N.all('lancamentos').reduce((s, l) => {
  if (l.contaId !== card.id || l.pago) return s;
  if (ate !== null && l.data > (ate || N.today())) return s;
  if (l.tipo === 'despesa') return s + N.valorL(l);
  if (l.tipo === 'receita') return s - N.valorL(l);
  return s;
}, 0));
N.comprometido = (card) => N.faturaAberta(card, null);
N.resumoPatrimonio = () => {
  const contas = N.all('contas').filter((c) => !c.arquivada);
  let liquido = 0, faturas = 0;
  contas.forEach((c) => { if (N.isCartao(c)) faturas += N.comprometido(c); else liquido += N.saldoConta(c); });
  const investido = N.all('investimentos').filter((i) => !i.resgatado).reduce((s, i) => s + N.num(i.valorAtual), 0);
  const aplicado = N.all('investimentos').filter((i) => !i.resgatado).reduce((s, i) => s + N.num(i.valorAplicado), 0);
  const dividas = N.all('dividas').filter((d) => !d.quitada).reduce((s, d) => s + N.num(d.saldoDevedor), 0);
  return { liquido: N.round2(liquido), faturas: N.round2(faturas), investido: N.round2(investido), aplicado: N.round2(aplicado), dividas: N.round2(dividas), patrimonio: N.round2(liquido + investido - dividas - faturas) };
};

N.lancMes = (ym) => N.all('lancamentos').filter((l) => N.ym(l.data) === ym);
N.resumoMes = (ym) => {
  const r = { receitas: 0, despesas: 0, recebido: 0, pago: 0, pendentes: 0, porCat: {} };
  N.lancMes(ym).forEach((l) => {
    const v = N.valorL(l);
    if (l.tipo === 'receita') { r.receitas += v; if (l.pago) r.recebido += v; }
    if (l.tipo === 'despesa') {
      r.despesas += v; if (l.pago) r.pago += v; else r.pendentes++;
      const c = l.categoria || 'Outros'; r.porCat[c] = (r.porCat[c] || 0) + v;
    }
  });
  r.saldo = r.receitas - r.despesas;
  return r;
};
N.orcamentoLimite = (cat) => { const o = N.all('orcamentos').find((x) => x.categoria === cat); return o ? N.num(o.limite) : 0; };

/* Gastos de uma pessoa no cartão da outra que ainda não foram acertados */
N.acertos = () => {
  const out = {};
  const cards = N.all('contas').filter((c) => N.isCartao(c) && c.dono);
  const fimMes = N.dateInMonth(N.curYM(), 31);
  N.all('lancamentos').forEach((l) => {
    if ((l.tipo !== 'despesa' && l.tipo !== 'acerto') || l.acertado || !l.quem || l.data > fimMes) return;
    const card = cards.find((c) => c.id === l.contaId);
    if (!card || card.dono === l.quem || card.dono === 'Ambos' || l.quem === 'Ambos') return;
    const k = l.quem + '→' + card.dono + '|' + card.id;
    if (!out[k]) out[k] = { de: l.quem, para: card.dono, cartao: card, total: 0, gastos: 0, pagos: 0, nGastos: 0, itens: [] };
    if (l.tipo === 'acerto') out[k].pagos += N.valorL(l); else { out[k].gastos += N.valorL(l); out[k].nGastos++; }
    out[k].itens.push(l);
  });
  return Object.values(out).map((a) => Object.assign(a, { gastos: N.round2(a.gastos), pagos: N.round2(a.pagos), total: N.round2(a.gastos - a.pagos) }));
};

/* Vencimentos: lançamentos não pagos + parcelas de dívidas + faturas */
N.proximaData = (dia, fromStr) => {
  const from = fromStr || N.today();
  let ym = N.ym(from);
  let d = N.dateInMonth(ym, dia);
  if (d < from) d = N.dateInMonth(N.addMonths(ym, 1), dia);
  return d;
};
N.vencimentos = (dias = 30) => {
  const hoje = N.today(), lim = N.addDays(hoje, dias);
  const out = [];
  N.all('lancamentos').forEach((l) => {
    if (l.pago || l.tipo === 'transferencia' || l.tipo === 'ajuste') return;
    const conta = l.contaId && N.get('contas', l.contaId);
    if (N.isCartao(conta) && l.tipo === 'despesa') return; // entra na fatura
    if (l.data <= lim) out.push({ kind: 'lanc', id: l.id, data: l.data, titulo: l.descricao, valor: N.valorL(l), tipo: l.tipo, atrasado: l.data < hoje, ref: l });
  });
  N.all('dividas').forEach((d) => {
    if (d.quitada || !d.diaVencimento) return;
    const data = N.proximaData(d.diaVencimento);
    const pagoMes = (d.pagamentos || []).some((p) => N.ym(p.data) === N.ym(data));
    if (!pagoMes && data <= lim) out.push({ kind: 'divida', id: d.id, data, titulo: 'Parcela · ' + d.nome, valor: N.num(d.valorParcela), tipo: 'despesa', ref: d });
  });
  N.all('contas').forEach((c) => {
    if (!N.isCartao(c) || c.arquivada || !c.diaVencimento) return;
    const fat = N.faturaAberta(c);
    if (fat <= 0) return;
    const data = N.proximaData(c.diaVencimento);
    if (data <= lim) out.push({ kind: 'fatura', id: c.id, data, titulo: 'Fatura · ' + c.nome, valor: fat, tipo: 'despesa', ref: c });
  });
  return out.sort((a, b) => a.data.localeCompare(b.data));
};

/* Recorrentes: gera o lançamento do mês com id determinístico (não duplica entre aparelhos) */
N.gerarRecorrentes = () => {
  const ymNow = N.curYM();
  const meses = [ymNow, N.addMonths(ymNow, 1)];
  let n = 0;
  N.all('recorrentes').forEach((r) => {
    if (r.ativo === false) return;
    meses.forEach((ym) => {
      if (r.inicio && ym < N.ym(r.inicio)) return;
      if (r.fim && ym > N.ym(r.fim)) return;
      const id = 'rc_' + r.id + '_' + ym;
      if (N.db.lancamentos[id]) return;
      N.save('lancamentos', {
        id, recorrenteId: r.id, descricao: r.descricao, valor: N.num(r.valor), tipo: r.tipo || 'despesa',
        categoria: r.categoria || '', contaId: r.contaId || '', quem: r.quem || '', data: N.dateInMonth(ym, r.dia),
        pago: false, notas: r.notas || '',
      }, { silent: true });
      n++;
    });
  });
  if (n) N.emit('change', { col: 'lancamentos' });
  return n;
};

/* Projeção dos próximos meses */
N.projecao = (meses = 6) => {
  const base = N.resumoPatrimonio().liquido;
  const ymNow = N.curYM();
  let acumulado = base;
  const out = [];
  for (let i = 0; i < meses; i++) {
    const ym = N.addMonths(ymNow, i);
    let rec = 0, desp = 0;
    const idsLanc = new Set();
    N.lancMes(ym).forEach((l) => {
      if (l.recorrenteId) idsLanc.add(l.recorrenteId);
      if (i === 0 && l.pago) return; // já está no saldo
      if (l.tipo === 'receita') rec += N.valorL(l);
      if (l.tipo === 'despesa') desp += N.valorL(l);
    });
    N.all('recorrentes').forEach((r) => {
      if (r.ativo === false || idsLanc.has(r.id)) return;
      if (r.inicio && ym < N.ym(r.inicio)) return;
      if (r.fim && ym > N.ym(r.fim)) return;
      if (r.tipo === 'receita') rec += N.num(r.valor); else desp += N.num(r.valor);
    });
    if (i > 0) N.all('dividas').forEach((d) => { if (!d.quitada && N.num(d.parcelasRestantes) >= i + 1) desp += N.num(d.valorParcela); });
    acumulado += rec - desp;
    out.push({ ym, receitas: N.round2(rec), despesas: N.round2(desp), saldo: N.round2(rec - desp), acumulado: N.round2(acumulado) });
  }
  return out;
};

/* Ocorrências de eventos (com repetição) */
N.eventoNoDia = (ev, dia) => {
  if (!ev.data) return false;
  if (ev.data === dia) return true;
  if (dia < ev.data) return false;
  if (ev.ate && dia > ev.ate) return false;
  const a = N.parseDate(ev.data), b = N.parseDate(dia);
  switch (ev.repetir) {
    case 'semanal': return a.getDay() === b.getDay();
    case 'mensal': return a.getDate() === b.getDate() || (a.getDate() > N.daysInMonth(N.ym(dia)) && b.getDate() === N.daysInMonth(N.ym(dia)));
    case 'anual': return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
    case 'diario': return true;
    default: return false;
  }
};
N.itensDoDia = (dia) => {
  const eventos = N.all('eventos').filter((e) => N.eventoNoDia(e, dia)).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
  const tarefas = N.all('tarefas').filter((t) => t.prazo === dia);
  const venc = N.vencimentosNoDia(dia);
  return { eventos, tarefas, venc };
};
N.vencimentosNoDia = (dia) => {
  const out = [];
  N.all('lancamentos').forEach((l) => {
    if (l.data !== dia || l.tipo === 'transferencia' || l.tipo === 'ajuste') return;
    const conta = l.contaId && N.get('contas', l.contaId);
    if (N.isCartao(conta)) return;
    out.push({ kind: 'lanc', titulo: l.descricao, valor: N.valorL(l), tipo: l.tipo, pago: l.pago, ref: l });
  });
  N.all('dividas').forEach((d) => { if (!d.quitada && d.diaVencimento && N.dateInMonth(N.ym(dia), d.diaVencimento) === dia) out.push({ kind: 'divida', titulo: 'Parcela · ' + d.nome, valor: N.num(d.valorParcela), tipo: 'despesa', ref: d }); });
  N.all('contas').forEach((c) => { if (N.isCartao(c) && !c.arquivada && c.diaVencimento && N.dateInMonth(N.ym(dia), c.diaVencimento) === dia) out.push({ kind: 'fatura', titulo: 'Fatura · ' + c.nome, valor: N.faturaAberta(c), tipo: 'despesa', ref: c }); });
  return out;
};

/* Gatilhos: avaliação local (o servidor repete a mesma lógica para o push) */
N.TIPOS_GATILHO = {
  orcamento: 'Gasto da categoria passar de % do orçamento',
  gastoMes: 'Gasto total do mês passar de um valor',
  saldo: 'Saldo de uma conta ficar abaixo de um valor',
  fatura: 'Fatura de um cartão passar de um valor',
  meta: 'Uma meta for atingida',
};
N.avaliarGatilhos = () => {
  const ym = N.curYM(); const res = N.resumoMes(ym); const out = [];
  N.all('gatilhos').forEach((g) => {
    if (g.ativo === false) return;
    let hit = null;
    if (g.tipo === 'orcamento') {
      const lim = N.orcamentoLimite(g.categoria), gasto = res.porCat[g.categoria] || 0;
      if (lim > 0 && gasto / lim >= N.num(g.percentual || 80) / 100) hit = `${g.categoria}: ${N.pct(gasto / lim)} do orçamento (${N.money(gasto)} de ${N.money(lim)})`;
    } else if (g.tipo === 'gastoMes') {
      if (res.despesas >= N.num(g.valor)) hit = `Gastos do mês chegaram a ${N.money(res.despesas)} (limite ${N.money(g.valor)})`;
    } else if (g.tipo === 'saldo') {
      const c = N.get('contas', g.contaId);
      if (c) { const s = N.saldoConta(c); if (s < N.num(g.valor)) hit = `${c.nome} está com ${N.money(s)} (mínimo ${N.money(g.valor)})`; }
    } else if (g.tipo === 'fatura') {
      const c = N.get('contas', g.contaId);
      if (c) { const f = N.faturaAberta(c); if (f >= N.num(g.valor)) hit = `Fatura ${c.nome} em ${N.money(f)} (aviso em ${N.money(g.valor)})`; }
    } else if (g.tipo === 'meta') {
      const m = N.get('metas', g.metaId);
      if (m && N.metaAtual(m) >= N.num(m.valorAlvo) && N.num(m.valorAlvo) > 0) hit = `Meta "${m.nome}" atingida!`;
    }
    if (hit) out.push({ gatilho: g, msg: g.nome ? g.nome + ' — ' + hit : hit });
  });
  return out;
};

N.metaAtual = (m) => {
  const vinc = N.all('investimentos').filter((i) => i.metaId === m.id && !i.resgatado).reduce((s, i) => s + N.num(i.valorAtual), 0);
  return N.round2(N.num(m.valorAtual) + vinc);
};
N.metaMensal = (m) => {
  const falta = N.num(m.valorAlvo) - N.metaAtual(m);
  if (falta <= 0 || !m.prazo) return 0;
  const [y1, m1] = N.curYM().split('-').map(Number), [y2, m2] = N.ym(m.prazo).split('-').map(Number);
  const meses = Math.max(1, (y2 - y1) * 12 + (m2 - m1));
  return N.round2(falta / meses);
};

/* backup */
N.exportar = () => ({ app: 'Oikos', versao: N.VERSION, exportadoEm: new Date().toISOString(), dados: N.db });
N.importarBackup = (obj) => {
  const dados = obj && obj.dados ? obj.dados : obj;
  let n = 0;
  N.COLS.forEach((c) => Object.values((dados || {})[c] || {}).forEach((rec) => {
    if (!rec || !rec.id) return;
    const cur = N.db[c][rec.id];
    if (!cur || (rec.updatedAt || 0) > (cur.updatedAt || 0)) { N.db[c][rec.id] = rec; N.pending[c + '|' + rec.id] = rec.updatedAt || Date.now(); n++; }
  }));
  persistNow(); N.emit('change', {}); N.scheduleSync();
  return n;
};
