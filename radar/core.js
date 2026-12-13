/* Radar de viagem — núcleo: configuração, conexão com o Apps Script, formatação e utilidades */
(() => {
  const R = (window.R = {});

  /* armazenamento local */
  R.get = (k, d = null) => { try { const v = localStorage.getItem('radar.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  R.set = (k, v) => { try { localStorage.setItem('radar.' + k, JSON.stringify(v)); } catch (e) { /* sem espaço */ } };

  /* configuração */
  const CFG0 = { url: '', key: '', origem: 'São Paulo', pessoas: 2, flex: true, ntfy: '', mala: true, parcelas: 10 };
  R.cfg = () => Object.assign({}, CFG0, R.get('cfg', {}));
  R.saveCfg = (patch) => R.set('cfg', Object.assign(R.cfg(), patch));
  R.conectado = () => { const c = R.cfg(); return !!(c.url && c.key); };

  /* convite: #/conectar?u=...&k=... (gerado em Ajustes) */
  R.lerConvite = () => {
    const m = location.hash.match(/^#\/conectar\?(.*)$/);
    if (!m) return false;
    const q = new URLSearchParams(m[1]);
    if (q.get('u') && q.get('k')) { R.saveCfg({ url: q.get('u'), key: q.get('k') }); history.replaceState(null, '', '#/ajustes'); return true; }
    return false;
  };

  /* chamada ao backend (text/plain evita o preflight de CORS do Apps Script) */
  /* o celular congela a página quando você troca de app; se a chamada cair por isso, ela é refeita ao voltar */
  let saiu = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) saiu = Date.now(); });
  const voltar = () => new Promise((ok) => { if (!document.hidden) return ok(); const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); ok(); } }; document.addEventListener('visibilitychange', f); });
  R.api = async (action, payload = {}, timeoutMs = 120000, tentativa = 1) => {
    const inicio = Date.now();
    try { return await R.api1(action, payload, timeoutMs); }
    catch (e) {
      if (tentativa < 3 && e.rede && (saiu >= inicio || document.hidden)) { await voltar(); return R.api(action, payload, timeoutMs, tentativa + 1); }
      throw e;
    }
  };
  R.api1 = async (action, payload = {}, timeoutMs = 120000) => {
    const c = R.cfg();
    if (!c.url || !c.key) throw new Error('Conecte o app ao seu backend em Ajustes.');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(c.url, {
        method: 'POST', redirect: 'follow', signal: ctl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ action, key: c.key }, payload)),
      });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error === 'unauthorized' ? 'Chave de acesso inválida. Confira em Ajustes.' : (d.error || 'Erro no backend'));
      return d;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Demorou demais. Tente de novo.');
      if (e instanceof TypeError) { const x = new Error('A conexão caiu no meio da cotação. Deixe o Radar aberto na tela até os pacotes aparecerem e tente de novo.'); x.rede = true; throw x; }
      throw e;
    } finally { clearTimeout(t); }
  };

  /* formatação */
  R.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  R.num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  R.brl = (n) => R.num(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  R.d = (s) => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  R.data = (s, o = { day: 'numeric', month: 'short' }) => { const d = R.d(s); return d ? d.toLocaleDateString('pt-BR', o) : ''; };
  R.iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  R.hoje = () => R.iso(new Date());
  R.dur = (min) => { min = R.num(min); if (!min) return ''; const h = Math.floor(min / 60), m = min % 60; return (h ? h + 'h' : '') + (m ? String(m).padStart(h ? 2 : 1, '0') + (h ? '' : 'min') : ''); };
  R.hora = (t) => { const m = String(t || '').match(/(\d{1,2}:\d{2})\s*$/); return m ? m[1].padStart(5, '0') : ''; };
  R.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  R.httpsOnly = (u) => (/^https:\/\//.test(String(u || '')) ? String(u) : '');

  /* avisos rápidos */
  let tt;
  R.toast = (msg, tipo = '') => {
    const el = document.getElementById('toast');
    el.textContent = msg; el.className = 'toast on ' + tipo;
    clearTimeout(tt); tt = setTimeout(() => { el.className = 'toast'; }, 3200);
  };

  /* pacote com trocas feitas pelo usuário (voo/hotel) */
  R.voo = (cot, id) => (cot.voos && cot.voos.opcoes || []).find((v) => v.id === id) || null;
  R.hotel = (cot, id) => (cot.hoteis && cot.hoteis.lista || []).find((h) => h.id === id) || null;
  R.orc = (cot) => { const o = (cot.plano && cot.plano.orcamento) || {}; return { min: R.num(o.min), max: R.num(o.max), inclui_alimentacao: o.inclui_alimentacao !== false }; };
  R.pacoteAtual = (cot, i) => {
    const base = cot.pacotes && cot.pacotes[i];
    if (!base) return null;
    const tr = (cot.trocas && cot.trocas[i]) || {};
    const vooId = tr.vooId || base.vooId;
    const hotelId = tr.hotelId || base.hotelId;
    const v = R.voo(cot, vooId), h = R.hotel(cot, hotelId);
    const partes = Object.assign({}, base.partes, { voo: v ? v.preco : R.num(base.partes.voo), bagagem: v ? R.num(v.bagagem) : R.num(base.partes.bagagem), hospedagem: h ? h.total : R.num(base.partes.hospedagem) });
    const total = Object.values(partes).reduce((s, x) => s + R.num(x), 0);
    const orc = R.orc(cot);
    const noOrcamento = total - (orc.inclui_alimentacao ? 0 : R.num(partes.alimentacao));
    return Object.assign({}, base, { vooId, hotelId, voo: v, hotel: h, partes, total, noOrcamento, folga: orc.max ? orc.max - noOrcamento : null, alterado: !!(tr.vooId || tr.hotelId) });
  };

  /* parcelamento: só a conta (total ÷ parcelas); se há juros depende do site */
  R.parcela = (total) => { const n = Math.max(1, R.num(R.cfg().parcelas) || 10); return n > 1 ? `ou ${n}x de ${R.brl(Math.ceil(R.num(total) / n))}` : ''; };

  /* distância em linha reta (km) e o ponto-chave mais perto de um hotel */
  R.km = (a, b, c, d) => { const r = (x) => x * Math.PI / 180; const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  R.perto = (cot, h) => {
    const ps = ((cot.plano && cot.plano.pontos) || []).filter((p) => R.num(p.lat) && R.num(p.lon));
    if (!h || !R.num(h.lat) || !ps.length) return null;
    const m = ps.map((p) => ({ nome: p.nome, tipo: p.tipo, km: R.km(R.num(h.lat), R.num(h.lon), R.num(p.lat), R.num(p.lon)) })).sort((a, b) => a.km - b.km)[0];
    m.txt = (m.km < 1 ? Math.max(50, Math.round(m.km * 1000 / 50) * 50) + ' m' : m.km.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' km') + ' de ' + m.nome;
    return m;
  };

  /* chave estável de uma cotação (checklist, meta no Oikos) */
  R.chaveCot = (cot) => cot && cot.plano ? [cot.plano.destino.cidade, cot.plano.ida, cot.plano.volta].join('|') : '';

  R.PARTES = [
    ['voo', 'Voo', '#0b4f5c'], ['bagagem', 'Mala despachada', '#3d7fb0'], ['hospedagem', 'Hospedagem', '#ff5d4a'], ['alimentacao', 'Alimentação', '#5fb3a8'],
    ['transporte', 'Transporte local', '#ffb547'], ['passeios', 'Passeios', '#9a8ac2'], ['outros', 'Outros', '#c9b79c'],
  ];
})();
