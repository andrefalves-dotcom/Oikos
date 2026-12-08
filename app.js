/* Oikos — app: rotas, ações, relógio, clima, notificações, importação e instalação */
'use strict';
(function () {
  const N = window.N;
  const esc = N.esc;
  const VIEWS = ['painel', 'lancamentos', 'contas', 'investimentos', 'dividas', 'metas', 'planejamento', 'tarefas', 'agenda', 'notas', 'alertas', 'ajustes'];
  const TITLES = { painel: 'Início', lancamentos: 'Lançamentos', contas: 'Contas', investimentos: 'Investimentos', dividas: 'Dívidas', metas: 'Metas', planejamento: 'Planejamento', tarefas: 'Tarefas', agenda: 'Agenda', notas: 'Anotações', alertas: 'Alertas', ajustes: 'Ajustes' };

  /* ---------- tema ---------- */
  N.applyTheme = () => {
    const t = N.local.theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#101b1d' : '#f3f7f6';
  };

  /* ---------- render ---------- */
  let renderQueued = false, deferred = false;
  const typing = () => { const a = document.activeElement; return a && a.closest && a.closest('#main') && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a.value; };
  N.render = (force) => {
    if (!force && typing()) { deferred = true; return; }
    deferred = false;
    const v = VIEWS.includes(N.state.view) ? N.state.view : 'painel';
    const main = N.$('#main');
    try { main.innerHTML = N.views[v](); } catch (e) { console.error(e); main.innerHTML = `<div class="empty"><h4>Ops, algo deu errado nesta tela.</h4><p>${esc(e.message)}</p></div>`; }
    N.$$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === v || (a.dataset.nav === 'mais' && !['painel', 'lancamentos', 'tarefas'].includes(v))));
    document.title = (v === 'painel' ? '' : TITLES[v] + ' · ') + 'Oikos';
    if (v === 'painel') { N.renderWeather(); tickClock(); }
    if (N.refocus) { const el = N.$(N.refocus); if (el) el.focus(); N.refocus = null; }
  };
  const queueRender = () => { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; N.render(); }); };
  N.on('change', queueRender);
  document.addEventListener('focusout', () => setTimeout(() => { if (deferred && !typing()) N.render(); }, 50));

  const route = () => {
    const h = location.hash;
    if (h.startsWith('#convite=')) { aceitarConvite(h.slice(9)); return; }
    const v = h.replace(/^#\/?/, '') || 'painel';
    const changed = v !== N.state.view;
    N.state.view = VIEWS.includes(v) ? v : 'painel';
    N.render(true);
    if (changed) window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', route);
  N.goto = (v) => { if (location.hash === '#/' + v) route(); else location.hash = '#/' + v; };

  /* ---------- indicador de sincronização ---------- */
  const syncUI = () => {
    const s = N.syncState, b = N.$('#syncBtn'); if (!b) return;
    const st = !N.isConnected() ? 'local' : s.status;
    b.className = 'sync-btn s-' + st;
    b.innerHTML = N.icon(st === 'local' || st === 'error' || st === 'offline' ? 'cloudOff' : st === 'syncing' ? 'refresh' : 'cloud', 18) + `<span>${{ local: 'Só neste aparelho', syncing: 'Sincronizando', ok: 'Sincronizado', error: 'Erro ao sincronizar', offline: 'Sem internet', idle: 'Conectado' }[st] || ''}</span>`;
    b.title = s.error || '';
  };
  N.on('sync', () => { syncUI(); if (N.state.view === 'ajustes') queueRender(); });

  /* ---------- relógio ---------- */
  const tickClock = () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const hm = N.$('[data-clock="hm"]'); if (!hm) return;
    hm.textContent = p(d.getHours()) + ':' + p(d.getMinutes());
    N.$('[data-clock="s"]').textContent = ':' + p(d.getSeconds());
    const dl = N.$('[data-clock="d"]'); const txt = N.fmtDate(N.today(), 'long') + ' de ' + d.getFullYear(); if (dl.textContent !== txt) dl.textContent = txt.charAt(0).toUpperCase() + txt.slice(1);
  };
  setInterval(tickClock, 1000);

  /* ---------- clima (Open-Meteo, sem chave) ---------- */
  const WMO = (c) => {
    if (c === 0) return ['sol', 'Céu limpo']; if (c === 1) return ['sol', 'Predomínio de sol']; if (c === 2) return ['parcial', 'Parcialmente nublado']; if (c === 3) return ['nuvem', 'Nublado'];
    if (c === 45 || c === 48) return ['neblina', 'Neblina']; if (c >= 51 && c <= 57) return ['chuva', 'Garoa']; if (c >= 61 && c <= 67) return ['chuva', c >= 65 ? 'Chuva forte' : 'Chuva'];
    if (c >= 71 && c <= 77) return ['neve', 'Neve']; if (c >= 80 && c <= 82) return ['chuva', 'Pancadas de chuva']; if (c >= 85 && c <= 86) return ['neve', 'Neve']; if (c >= 95) return ['tempestade', 'Tempestade'];
    return ['nuvem', '—'];
  };
  let wxLoading = false;
  N.renderWeather = async (force) => {
    const box = N.$('#weather'); if (!box) return;
    const c = N.cfg(); const key = c.lat + ',' + c.lon;
    let cache = N.LS.get('oikos.wx', null);
    const fresh = cache && cache.key === key && Date.now() - cache.t < 30 * 60 * 1000;
    if (cache && cache.key === key) drawWeather(box, cache.data, c);
    if (fresh && !force) return;
    if (wxLoading) return; wxLoading = true;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=6`;
      const r = await fetch(url); const data = await r.json();
      if (!data.current) throw new Error('sem dados');
      N.LS.set('oikos.wx', { t: Date.now(), key, data });
      const b2 = N.$('#weather'); if (b2) drawWeather(b2, data, c);
    } catch (e) {
      if (!cache) box.innerHTML = `<div class="wx-loading">${N.weatherIcon('nuvem', 36)}<span>Sem previsão agora</span></div>`;
    } finally { wxLoading = false; }
  };
  const drawWeather = (box, d, c) => {
    const [ic, desc] = WMO(d.current.weather_code);
    const days = d.daily.time.slice(1, 6).map((t, i) => { const [di] = WMO(d.daily.weather_code[i + 1]); return `<div class="wx-day" data-tip="${N.fmtDate(t, 'long')}<br>${WMO(d.daily.weather_code[i + 1])[1]} · chuva ${d.daily.precipitation_probability_max[i + 1] ?? 0}%"><small>${N.DIAS[N.parseDate(t).getDay()].slice(0, 3)}</small>${N.weatherIcon(di, 22)}<b>${Math.round(d.daily.temperature_2m_max[i + 1])}°</b><span>${Math.round(d.daily.temperature_2m_min[i + 1])}°</span></div>`; }).join('');
    box.innerHTML = `<div class="wx-now">${N.weatherIcon(ic === 'sol' && !d.current.is_day ? 'nuvem' : ic, 46)}<div><b class="wx-t">${Math.round(d.current.temperature_2m)}°</b><span class="wx-d">${desc}</span><small>${esc(c.cidade)} · sensação ${Math.round(d.current.apparent_temperature)}° · ${Math.round(d.current.relative_humidity_2m)}% umidade</small><small>Hoje ${Math.round(d.daily.temperature_2m_min[0])}° a ${Math.round(d.daily.temperature_2m_max[0])}° · chuva ${d.daily.precipitation_probability_max[0] ?? 0}%</small></div></div><div class="wx-days">${days}</div>`;
  };

  /* ---------- notificações locais (com o app aberto) ---------- */
  const showNotif = async (title, body, tag) => {
    N.toast(title + ' — ' + body, 'info');
    if (!N.local.localNotify || !('Notification' in window) || Notification.permission !== 'granted') return;
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); else new Notification(title, { body, tag }); } catch (e) { /* ignora */ }
  };
  N.alarmTimeEvento = (e, dia) => { if (e.lembrete === '' || e.lembrete === undefined || e.lembrete === null) return null; const base = N.parseDT(dia + 'T' + (e.hora || '09:00')); return new Date(base.getTime() - N.num(e.lembrete) * 60000); };
  const checkAlarms = () => {
    const now = Date.now(), win = 5 * 60 * 1000, notified = N.local.notified || {};
    const fire = (key, title, body) => { if (notified[key]) return; notified[key] = now; showNotif(title, body, key); };
    N.all('tarefas').forEach((t) => { if (t.feito || !t.alarme) return; const at = N.parseDT(t.alarme).getTime(); if (at <= now && now - at < win) fire('t|' + t.id + '|' + t.alarme, 'Lembrete', t.titulo); });
    N.all('lancamentos').forEach((l) => { if (l.pago || !l.alarme) return; const at = N.parseDT(l.alarme).getTime(); if (at <= now && now - at < win) fire('l|' + l.id + '|' + l.alarme, 'Lembrete de conta', l.descricao + ' · ' + N.money(N.valorL(l))); });
    [N.today(), N.addDays(N.today(), 1), N.addDays(N.today(), 2)].forEach((dia) => N.all('eventos').forEach((e) => { if (!N.eventoNoDia(e, dia)) return; const at = N.alarmTimeEvento(e, dia); if (at && at.getTime() <= now && now - at.getTime() < win) fire('e|' + e.id + '|' + dia, e.titulo, (e.hora ? e.hora + ' · ' : '') + N.fmtDate(dia, 'rel') + (e.local ? ' · ' + e.local : '')); }));
    Object.keys(notified).forEach((k) => { if (now - notified[k] > 4 * 86400000) delete notified[k]; });
    N.saveLocal({ notified });
  };
  setInterval(checkAlarms, 30000);

  /* ---------- utilidades de arquivo ---------- */
  const pickFile = (accept, fn) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); };
  const download = (name, content, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  const loadScript = (src) => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não consegui carregar o leitor de planilhas (precisa de internet).')); document.head.appendChild(s); });
  const copy = async (txt) => { try { await navigator.clipboard.writeText(txt); return true; } catch (e) { return false; } };

  /* ---------- importação de planilha ---------- */
  const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
  const parseDateAny = (v) => {
    if (v instanceof Date && !isNaN(v)) return N.ymd(new Date(v.getTime() + 12 * 3600000));
    if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
    const s = String(v || '').trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/))) { let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
    return '';
  };
  N.importarPlanilha = (file) => (async () => {
    await loadScript(XLSX_URL);
    const wb = window.XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const pickSheet = () => new Promise((res) => { if (wb.SheetNames.length === 1) return res(wb.SheetNames[0]); N.menu('Qual aba importar?', wb.SheetNames.map((n) => ({ icon: 'grid', label: n, fn: () => res(n) }))); });
    const sheetName = await pickSheet();
    const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: '' }).filter((r) => r.some((c) => String(c).trim() !== ''));
    if (!rows.length) { N.toast('A aba está vazia', 'err'); return; }
    let h = rows.findIndex((r) => r.filter((c) => typeof c === 'string' && c.trim() && isNaN(N.parseMoney(c) || NaN)).length >= 2);
    if (h < 0 || h > 15) h = 0;
    const headers = rows[h].map((c, i) => String(c).trim() || 'Coluna ' + (i + 1));
    const data = rows.slice(h + 1);
    const guess = (re) => { const i = headers.findIndex((x) => re.test(N.norm(x))); return i >= 0 ? String(i) : ''; };
    const colOpts = headers.map((x, i) => ({ v: String(i), l: x }));
    const g = { colData: guess(/data|dia|date/), colDesc: guess(/descri|histor|estabelec|item|lancamento|compra|nome|o que/), colValor: guess(/valor|r\$|preco|total|amount|quanto/), colCat: guess(/categ/), colQuem: guess(/quem|pessoa|respons|portador|usuario/), colParc: guess(/parcela/) };
    const cards = N.all('contas').filter((c) => N.isCartao(c));
    const sample = data.slice(0, 3).map((r) => '<tr>' + headers.map((_, i) => `<td>${esc(r[i] instanceof Date ? N.ymd(r[i]) : r[i])}</td>`).join('') + '</tr>').join('');
    N.form({
      title: 'Importar “' + file.name + '”', wide: true,
      intro: `<p>${data.length} linhas encontradas na aba <b>${esc(sheetName)}</b>. Confira quais colunas são o quê:</p><div class="tbl-wrap"><table class="tbl small"><thead><tr>${headers.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${sample}</tbody></table></div>`,
      value: Object.assign({ tipo: 'despesa', quem: N.me(), contaId: cards[0] ? cards[0].id : '', pago: false, acertado: false }, g),
      fields: [
        { name: 'colData', label: 'Coluna da data', type: 'select', options: colOpts, empty: '— escolha —', third: true, required: true },
        { name: 'colDesc', label: 'Coluna da descrição', type: 'select', options: colOpts, empty: '— escolha —', third: true, required: true },
        { name: 'colValor', label: 'Coluna do valor', type: 'select', options: colOpts, empty: '— escolha —', third: true, required: true },
        { name: 'colCat', label: 'Categoria (opcional)', type: 'select', options: colOpts, empty: '— nenhuma —', third: true },
        { name: 'colQuem', label: 'Quem (opcional)', type: 'select', options: colOpts, empty: '— nenhuma —', third: true },
        { name: 'colParc', label: 'Parcela (opcional)', type: 'select', options: colOpts, empty: '— nenhuma —', third: true },
        { name: 'tipo', label: 'As linhas são', type: 'seg', options: [{ v: 'despesa', l: 'Despesas' }, { v: 'receita', l: 'Receitas' }, { v: 'sinal', l: 'Pelo sinal (negativo = despesa)' }] },
        { name: 'contaId', label: 'Lançar na conta/cartão', type: 'select', empty: '— sem conta —', options: () => N.all('contas').map((c) => ({ v: c.id, l: c.nome })), half: true },
        { name: 'quem', label: 'Quem gastou (padrão)', type: 'seg', options: [...N.pessoas(), 'Ambos'].map((p) => ({ v: p, l: p })), half: true },
        { name: 'pago', type: 'toggle', text: 'Marcar como pagos', half: true },
        { name: 'acertado', type: 'toggle', text: 'Marcar como já acertados', half: true },
      ],
      saveLabel: 'Importar',
      onSave: (x) => {
        const seen = {}; const recs = []; let skip = 0;
        data.forEach((r) => {
          const dt = parseDateAny(r[+x.colData]); let val = typeof r[+x.colValor] === 'number' ? r[+x.colValor] : N.parseMoney(r[+x.colValor]);
          const desc = String(r[+x.colDesc] ?? '').trim();
          if (!dt || !val || !desc) { skip++; return; }
          let tipo = x.tipo; if (tipo === 'sinal') tipo = val < 0 ? 'despesa' : 'receita';
          val = Math.abs(val);
          const base = dt + '|' + desc + '|' + val; seen[base] = (seen[base] || 0) + 1;
          const quemCol = x.colQuem !== '' ? String(r[+x.colQuem]).trim() : '';
          const quem = N.pessoas().find((p) => N.norm(p) === N.norm(quemCol)) || (/ambos|nos|casal/.test(N.norm(quemCol)) ? 'Ambos' : x.quem);
          const rec = { id: 'imp_' + N.hash(base + '|' + seen[base]), tipo, descricao: desc, valor: N.round2(val), data: dt, contaId: x.contaId, quem, pago: !!x.pago, categoria: x.colCat !== '' ? String(r[+x.colCat]).trim() : '', importado: file.name };
          if (x.colParc !== '' && r[+x.colParc]) rec.parcela = String(r[+x.colParc]);
          if (x.acertado) rec.acertado = true;
          if (!N.db.lancamentos[rec.id]) recs.push(rec);
        });
        N.saveMany('lancamentos', recs);
        N.toast(`${recs.length} lançamentos importados${skip ? ` · ${skip} linhas ignoradas` : ''}${data.length - skip - recs.length > 0 ? ` · ${data.length - skip - recs.length} já existiam` : ''}`, 'ok');
        if (recs.length) { N.state.mes = N.ym(recs[0].data); N.goto('lancamentos'); }
      },
    });
  })().catch((e) => N.toast(e.message || String(e), 'err'));

  /* ---------- convite ---------- */
  const aceitarConvite = async (code) => {
    history.replaceState(null, '', location.pathname + '#/painel');
    let d; try { d = JSON.parse(decodeURIComponent(escape(atob(code)))); } catch (e) { N.toast('Convite inválido', 'err'); route(); return; }
    const ok = await N.confirm(`Conectar este aparelho ao Oikos compartilhado${d.p ? ' como ' + d.p : ''}? Os dados que já existem aqui serão juntados aos do casal.`, 'Conectar');
    if (!ok) { route(); return; }
    Object.keys(N.db).forEach((col) => Object.values(N.db[col]).forEach((r) => { N.pending[col + '|' + r.id] = r.updatedAt || Date.now(); }));
    N.saveLocal({ url: d.u, key: d.k, user: d.p || N.local.user, lastPull: 0 });
    N.persistNow();
    await N.sync(true);
    N.state.view = 'painel'; N.render(true); syncUI();
    N.toast('Bem-vindo(a) ao Oikos!', 'ok');
  };

  /* ---------- ações (data-act) ---------- */
  const A = (N.act = {});
  const g = (col, id) => N.get(col, id);
  A.goto = (d) => N.goto(d.v);
  A.novo = () => N.novoMenu();
  A.mais = () => N.menu('Mais', [
    { icon: 'calendar', label: 'Agenda', fn: () => N.goto('agenda') },
    { icon: 'bank', label: 'Contas e cartões', fn: () => N.goto('contas') }, { icon: 'trend', label: 'Investimentos', fn: () => N.goto('investimentos') },
    { icon: 'debt', label: 'Dívidas', fn: () => N.goto('dividas') }, { icon: 'target', label: 'Metas', fn: () => N.goto('metas') },
    { icon: 'pie', label: 'Planejamento', fn: () => N.goto('planejamento') }, { icon: 'note', label: 'Anotações', fn: () => N.goto('notas') },
    { icon: 'zap', label: 'Alertas e gatilhos', fn: () => N.goto('alertas') }, { icon: 'sliders', label: 'Ajustes', fn: () => N.goto('ajustes') },
  ]);
  A.expand = (d) => { N.state.open[d.id] = !N.state.open[d.id]; N.render(true); };
  A.pago = (d) => N.togglePago(d.id);
  A.filho = (d) => N.toggleSub(d.id, +d.i, 'filhos', 'lancamentos');
  A.tarefa = (d) => N.toggleTarefa(d.id);
  A.sub = (d) => N.toggleSub(d.id, +d.i);
  A.novoLanc = () => N.forms.lancamento(null, N.state.view === 'lancamentos' && N.state.mes !== N.curYM() ? { data: N.state.mes + '-01' } : {});
  A.editLanc = (d) => N.forms.lancamento(g('lancamentos', d.id));
  A.dupLanc = (d) => { const l = g('lancamentos', d.id); const c = Object.assign({}, l); ['id', 'createdAt', 'updatedAt', 'recorrenteId', 'grupo', 'parcela', 'pagoEm', 'acertadoEm', 'importado'].forEach((k) => delete c[k]); c.pago = false; c.acertado = false; c.data = N.today(); N.forms.lancamento(null, c); };
  A.mes = (d) => { N.state.mes = +d.d === 0 ? N.curYM() : N.addMonths(N.state.mes, +d.d); N.render(true); };
  A.limparFiltros = () => { N.state.f = { q: '', tipo: '', quem: '', conta: '', cat: '', status: '' }; N.saveUI(); N.render(true); };
  A.novaConta = () => N.forms.conta();
  A.novoCartao = () => N.forms.conta(null, { tipo: 'cartao' });
  A.editConta = (d) => N.forms.conta(g('contas', d.id));
  A.ajustarSaldo = (d) => N.ajustarSaldo(d.id);
  A.pagarFatura = (d) => N.pagarFatura(d.id);
  A.verConta = (d) => { N.state.f = { q: '', tipo: '', quem: '', conta: d.id, cat: '', status: '' }; N.goto('lancamentos'); };
  A.verAcerto = (d) => { N.state.f = { q: '', tipo: '', quem: '', conta: d.id, cat: '', status: 'acertar' }; N.goto('lancamentos'); };
  A.acertar = (d) => N.acertar(d.k);
  A.pagarAcerto = (d) => N.pagarAcerto(d.k);
  A.acertadoItem = (d) => { const l = N.get('lancamentos', d.id); if (l) N.save('lancamentos', { id: l.id, acertado: !l.acertado, acertadoEm: !l.acertado ? N.today() : '' }); };
  A.transferir = () => N.forms.lancamento(null, { tipo: 'transferencia' });
  A.novoInv = () => N.forms.investimento(); A.editInv = (d) => N.forms.investimento(g('investimentos', d.id));
  A.invAtualizar = (d) => N.invAtualizar(d.id); A.invAportar = (d) => N.invAportar(d.id); A.invResgatar = (d) => N.invResgatar(d.id);
  A.novaDivida = () => N.forms.divida(); A.editDivida = (d) => N.forms.divida(g('dividas', d.id)); A.pagarDivida = (d) => N.dividaPagar(d.id);
  A.novaMeta = () => N.forms.meta(); A.editMeta = (d) => N.forms.meta(g('metas', d.id)); A.metaAportar = (d) => N.metaAportar(d.id);
  A.editOrc = (d) => N.editarOrcamento(d.c);
  A.novaRec = () => N.forms.recorrente(); A.editRec = (d) => N.forms.recorrente(g('recorrentes', d.id));
  A.novaTarefa = () => N.forms.tarefa(null, N.state.tQuem ? { responsavel: N.state.tQuem } : {}); A.editTarefa = (d) => N.forms.tarefa(g('tarefas', d.id));
  A.tTab = (d) => { N.state.tTab = d.v; N.saveUI(); N.render(true); };
  A.tQuem = (d) => { N.state.tQuem = d.v; N.saveUI(); N.render(true); };
  A.novoEvento = (d) => N.forms.evento(null, d.d ? { data: d.d } : {}); A.editEvento = (d) => N.forms.evento(g('eventos', d.id));
  A.agMes = (d) => { N.state.agMes = +d.d === 0 ? N.curYM() : N.addMonths(N.state.agMes, +d.d); if (+d.d === 0) N.state.agDia = N.today(); N.render(true); };
  A.agDia = (d) => { N.state.agDia = d.v; N.render(true); if (innerWidth < 900) setTimeout(() => N.$('.day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  A.novaNota = () => N.forms.nota(); A.editNota = (d) => N.forms.nota(g('notas', d.id));
  A.novoGat = () => N.forms.gatilho(); A.editGat = (d) => N.forms.gatilho(g('gatilhos', d.id));
  A.setUser = (d) => { N.saveLocal({ user: d.v }); N.render(true); };
  A.setTheme = (d) => { N.saveLocal({ theme: d.v }); N.applyTheme(); N.render(true); };
  A.syncNow = () => N.sync(true);
  A.instalar = async () => { if (!N.installEvt) return; N.installEvt.prompt(); await N.installEvt.userChoice; N.installEvt = null; N.render(true); };

  A.cfgNomes = () => { const p = N.pessoas(); N.form({ title: 'Nomes', value: { a: p[0], b: p[1] }, fields: [{ name: 'a', label: 'Pessoa 1', required: true, half: true }, { name: 'b', label: 'Pessoa 2', required: true, half: true }], onSave: (x) => { const old = N.pessoas(); N.saveCfg({ pessoas: [x.a, x.b] }); if (old.includes(N.local.user)) N.saveLocal({ user: [x.a, x.b][old.indexOf(N.local.user)] }); } }); };
  A.cfgCats = () => { const c = N.cfg(); N.form({ title: 'Categorias e listas', value: { d: c.catDespesa.join('\n'), r: c.catReceita.join('\n'), t: c.listasTarefa.join('\n') }, fields: [{ name: 'd', label: 'Categorias de despesa (uma por linha)', type: 'textarea', rows: 8, half: true }, { name: 'r', label: 'Categorias de receita', type: 'textarea', rows: 8, half: true }, { name: 't', label: 'Listas de tarefas', type: 'textarea', rows: 4 }], onSave: (x) => { const sp = (s) => s.split('\n').map((t) => t.trim()).filter(Boolean); N.saveCfg({ catDespesa: sp(x.d), catReceita: sp(x.r), listasTarefa: sp(x.t) }); } }); };
  A.cfgCidade = async () => {
    const nome = await N.promptValor('Cidade do clima', 'Cidade', N.cfg().cidade, 'text'); if (!nome) return;
    try { const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=pt&name=' + encodeURIComponent(nome)); const d = await r.json(); const x = d.results && d.results[0]; if (!x) { N.toast('Cidade não encontrada', 'err'); return; } N.saveCfg({ cidade: x.name + (x.admin1 ? ' – ' + x.admin1 : ''), lat: +x.latitude.toFixed(3), lon: +x.longitude.toFixed(3) }); N.toast('Cidade atualizada', 'ok'); } catch (e) { N.toast('Sem conexão para buscar a cidade', 'err'); }
  };
  A.geoCidade = () => { if (!navigator.geolocation) return N.toast('Localização indisponível', 'err'); navigator.geolocation.getCurrentPosition((p) => { N.saveCfg({ cidade: 'Sua localização', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }); N.toast('Localização salva', 'ok'); }, () => N.toast('Permissão de localização negada', 'err')); };

  A.cfgSync = () => N.form({
    title: 'Conectar ao Google Planilhas', value: { url: N.local.url, key: N.local.key },
    intro: 'Cole a URL do app da web do Apps Script e a chave que apareceu ao rodar <b>instalar()</b>. O passo a passo está no LEIA-ME (parte 2).',
    fields: [{ name: 'url', label: 'URL do app da web', placeholder: 'https://script.google.com/macros/s/…/exec', required: true }, { name: 'key', label: 'Chave de acesso', required: true }],
    onSave: (x) => {
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(x.url)) { N.toast('A URL precisa começar com https://script.google.com/', 'err'); return false; }
      const novo = x.url !== N.local.url;
      N.saveLocal({ url: x.url, key: x.key, lastPull: novo ? 0 : N.local.lastPull });
      if (novo) { Object.keys(N.db).forEach((col) => Object.values(N.db[col]).forEach((r) => { N.pending[col + '|' + r.id] = r.updatedAt || Date.now(); })); N.persistNow(); }
      syncUI();
      N.sync(true).then((ok) => { if (ok) N.render(true); });
    },
  });
  A.convite = async () => {
    const outro = N.pessoas().find((p) => p !== N.me()) || '';
    const code = btoa(unescape(encodeURIComponent(JSON.stringify({ u: N.local.url, k: N.local.key, p: outro }))));
    const link = location.origin + location.pathname + '#convite=' + code;
    const txt = `Oi${outro ? ', ' + outro : ''}! Abre esse link no celular e no computador para entrar no nosso Oikos (finanças, tarefas e agenda da casa): ${link}`;
    if (navigator.share) { try { await navigator.share({ title: 'Oikos', text: txt }); return; } catch (e) { /* cancelado */ } }
    const ok = await copy(txt);
    N.modal(`<p>${ok ? 'Copiei a mensagem com o link. É só colar no WhatsApp.' : 'Copie o link abaixo e envie:'}</p><textarea class="copy-box" rows="5" readonly>${esc(txt)}</textarea><p class="warn-box">${N.icon('alert', 15)} O link contém a chave de acesso aos dados de vocês. Mande só para ${esc(outro || 'a pessoa')}, por mensagem privada.</p>`, { title: 'Convite' });
  };
  A.cfgPush = () => {
    const c = N.cfg();
    const sug = c.ntfyTopic || 'oikos-' + Array.from(crypto.getRandomValues(new Uint8Array(10))).map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
    const p = N.pessoas();
    N.form({
      title: 'Push pelo ntfy', value: { topic: sug, a: (c.ntfyTopics || {})[p[0]] || '', b: (c.ntfyTopics || {})[p[1]] || '', ocultar: c.ocultarValores, appUrl: c.appUrl || (location.protocol.startsWith('http') ? location.origin + location.pathname : '') },
      intro: `1. Instale o app <b>ntfy</b> (Play Store / App Store; no PC use <a href="https://ntfy.sh/app" target="_blank" rel="noopener">ntfy.sh/app</a>).<br>2. No ntfy, toque em <b>+</b> e assine o tópico abaixo (servidor ntfy.sh).<br>O nome do tópico funciona como senha: quem souber o nome vê os avisos. Mantenha o nome aleatório.`,
      fields: [
        { name: 'topic', label: 'Tópico do casal', required: true },
        { name: 'a', label: `Tópico só de ${p[0]} (opcional)`, half: true, hint: 'Para tarefas e alarmes só dele/dela.' },
        { name: 'b', label: `Tópico só de ${p[1]} (opcional)`, half: true },
        { name: 'appUrl', label: 'Endereço do app (para abrir ao tocar no aviso)', placeholder: 'https://seu-usuario.github.io/oikos/' },
        { name: 'ocultar', type: 'toggle', text: 'Ocultar valores (R$) nas notificações' },
      ],
      onSave: (x) => { if (!/^[\w-]{6,64}$/.test(x.topic)) { N.toast('Use só letras, números, - e _ (mín. 6)', 'err'); return false; } N.saveCfg({ ntfyTopic: x.topic, ntfyTopics: { [p[0]]: x.a, [p[1]]: x.b }, ocultarValores: x.ocultar, appUrl: x.appUrl }); N.toast('Push configurado. Envie um teste!', 'ok'); },
    });
  };
  A.testePush = async () => {
    const c = N.cfg();
    try {
      if (N.isConnected()) { await N.sync(); await N.callServer({ action: 'testPush' }); N.toast('Teste enviado pelo servidor — confira o ntfy', 'ok'); return; }
      await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic: c.ntfyTopic, title: 'Oikos', message: 'Teste de notificação feito por ' + N.me() + ' 🌿', icon: location.origin + location.pathname + 'icons/icon-192.png', click: location.origin + location.pathname }) });
      N.toast('Teste enviado direto do aparelho — confira o ntfy', 'ok');
    } catch (e) { N.toast('Falhou: ' + e.message, 'err'); }
  };
  A.cfgAvisos = () => { const c = N.cfg(); N.form({ title: 'Avisos automáticos', value: { dias: c.diasAntes, hora: c.horaAviso, resumo: c.resumoDiario, atividade: c.avisosAtividade !== false }, fields: [{ name: 'atividade', type: 'toggle', text: 'Avisar na hora quando alguém lançar um gasto, pagar uma conta ou fizer um Pix entre vocês' }, { name: 'dias', label: 'Avisar contas a vencer', type: 'chips', options: [{ v: 7, l: '7 dias antes' }, { v: 3, l: '3 dias antes' }, { v: 2, l: '2 dias antes' }, { v: 1, l: '1 dia antes' }, { v: 0, l: 'No dia' }] }, { name: 'hora', label: 'Horário dos avisos e do resumo', type: 'number', min: 5, max: 22, half: true }, { name: 'resumo', type: 'toggle', text: 'Resumo do dia (agenda, tarefas, vencimentos)', half: true }], onSave: (x) => N.saveCfg({ diasAntes: x.dias, horaAviso: Math.min(22, Math.max(5, N.num(x.hora) || 8)), resumoDiario: x.resumo, avisosAtividade: x.atividade }) }); };
  A.localNotify = async () => {
    if (N.local.localNotify) { N.saveLocal({ localNotify: false }); N.render(true); return; }
    if (!('Notification' in window)) { N.toast('Este navegador não suporta notificações', 'err'); return; }
    const p = await Notification.requestPermission();
    if (p === 'granted') { N.saveLocal({ localNotify: true }); N.toast('Notificações ligadas neste aparelho', 'ok'); } else N.toast('Permissão negada', 'err');
    N.render(true);
  };
  A.importarPlanilha = () => pickFile('.xlsx,.xls,.xlsm,.csv,.ods', N.importarPlanilha);
  A.exportCSV = () => {
    const ls = N.all('lancamentos').sort((a, b) => a.data.localeCompare(b.data));
    const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const lines = [['Data', 'Descrição', 'Tipo', 'Valor', 'Categoria', 'Conta', 'Quem', 'Pago', 'Acertado', 'Parcela', 'Itens', 'Anotações'].join(';')];
    ls.forEach((l) => lines.push([N.fmtDate(l.data, 'full'), q(l.descricao), l.tipo, N.valorL(l).toFixed(2).replace('.', ','), q(l.categoria), q((N.db.contas[l.contaId] || {}).nome), q(l.quem), l.pago ? 'sim' : 'não', l.acertado ? 'sim' : '', q(l.parcela), q((l.filhos || []).map((f) => f.descricao + (f.valor ? ' ' + N.money(f.valor) : '')).join(' | ')), q(l.notas)].join(';')));
    download('oikos-lancamentos-' + N.today() + '.csv', '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  };
  A.backup = () => download('oikos-backup-' + N.today() + '.json', JSON.stringify(N.exportar(), null, 1), 'application/json');
  A.restaurar = () => pickFile('.json,application/json', async (f) => { try { const n = N.importarBackup(JSON.parse(await f.text())); N.toast(n + ' registros restaurados', 'ok'); } catch (e) { N.toast('Arquivo inválido', 'err'); } });
  A.resetLocal = async () => {
    const ok = await N.confirm(N.isConnected() ? 'Apagar os dados guardados neste aparelho? Os dados na planilha do Google continuam lá e voltam na próxima conexão.' : 'Apagar TODOS os dados deste aparelho? Sem sincronização, isso não tem volta. Faça um backup antes.', 'Apagar', true);
    if (!ok) return;
    ['oikos.db', 'oikos.pending', 'oikos.local', 'oikos.ui', 'oikos.wx'].forEach((k) => localStorage.removeItem(k));
    location.reload();
  };

  /* delegação de eventos */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = A[el.dataset.act]; if (!fn) return;
    e.preventDefault(); fn(el.dataset, el, e);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const t = e.target;
    if (t.dataset.quick) {
      const v = t.value.trim(); if (!v) return;
      if (t.dataset.quick === 'tarefa') N.save('tarefas', { titulo: v, prazo: N.today(), responsavel: N.me(), prioridade: 'media' });
      else N.save('tarefas', { titulo: v, responsavel: N.state.tQuem || N.me(), prioridade: 'media' });
      t.value = ''; N.refocus = `[data-quick="${t.dataset.quick}"]`; N.render(true);
    } else if (t.dataset.addfilho) {
      const v = t.value.trim(); if (!v) return;
      const m = v.match(/^(.*?)\s+(?:R\$\s*)?(-?\d[\d.]*(?:,\d{1,2})?)$/);
      N.addSub(t.dataset.addfilho, m ? m[1] : v, 'filhos', 'lancamentos', m ? N.parseMoney(m[2]) : 0);
      N.refocus = `[data-addfilho="${t.dataset.addfilho}"]`; t.value = ''; N.render(true);
    } else if (t.dataset.addsub) {
      const v = t.value.trim(); if (!v) return;
      N.addSub(t.dataset.addsub, v); N.refocus = `[data-addsub="${t.dataset.addsub}"]`; t.value = ''; N.render(true);
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.filter === 'q') { N.state.f.q = t.value; N.saveUI(); const box = N.$('#lanc-list'); if (box) box.innerHTML = N.lancList(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.filter && t.dataset.filter !== 'q') { N.state.f[t.dataset.filter] = t.value; N.saveUI(); N.render(true); }
    if (t.hasAttribute('data-tlista')) { N.state.tLista = t.value; N.render(true); }
  });

  /* ---------- primeira abertura ---------- */
  const onboarding = () => {
    const p = N.pessoas();
    const m = N.modal(`<div class="welcome"><div class="logo-big">${document.querySelector('.brand-mark')?.outerHTML || ''}</div><h2>Bem-vindos ao Oikos</h2><p class="muted small"><i>oikos</i> (οἶκος): “casa” em grego, a raiz de <i>economia</i>.</p><p>Finanças, planos, tarefas e agenda da casa — num lugar só, para os dois.</p><p class="muted small">Quem está usando este aparelho?</p><div class="who">${p.map((x) => `<button class="btn primary big ${N.pcls(x)}" data-who="${esc(x)}">${esc(x)}</button>`).join('')}</div><p class="muted small">Recebeu um link de convite? Abra o link — ele já conecta tudo.</p></div>`, { title: '' });
    m.body.querySelectorAll('[data-who]').forEach((b) => b.onclick = () => { N.saveLocal({ user: b.dataset.who }); m.close(); N.render(true); });
  };

  /* ---------- inicialização ---------- */
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); N.installEvt = e; if (N.state.view === 'ajustes') queueRender(); });
  window.addEventListener('online', () => N.sync());
  window.addEventListener('offline', () => N.setSyncState('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { N.sync(); N.gerarRecorrentes(); queueRender(); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', N.applyTheme);
  setInterval(() => { if (document.visibilityState === 'visible') N.sync(); }, 60000);
  let lastDay = N.today();
  setInterval(() => { if (N.today() !== lastDay) { lastDay = N.today(); N.gerarRecorrentes(); queueRender(); } }, 60000);

  document.addEventListener('DOMContentLoaded', () => {
    N.applyTheme();
    syncUI();
    N.gerarRecorrentes();
    const convite = location.hash.startsWith('#convite=');
    route();
    if (!N.local.user && !convite) onboarding();
    N.sync();
    setTimeout(checkAlarms, 3000);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
  });
})();
