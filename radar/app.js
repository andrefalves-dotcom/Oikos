/* Radar de viagem — controle: rotas, cotação, clima, voz, salvas e ajustes */
(() => {
  const { esc, brl, num, data } = R;
  const main = document.getElementById('main');
  const st = { rota: 'viajar', modo: 'cotacao', cot: R.get('ultima', null), ui: { pac: 1, trocar: '' }, carregando: false, passo: 0, erro: '', pergunta: '', salvas: R.get('salvas', []), marcadas: [], ajustes: {}, rascunho: '', descobrir: null, comparacao: null, vindoDe: '', cfgTela: {} };
  if (!st.cot) st.cot = window.EXEMPLO || null;

  /* ---------- render ---------- */
  function render() {
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === st.rota));
    if (st.rota === 'salvas') main.innerHTML = V.salvas(st.salvas, st.marcadas);
    else if (st.rota === 'ajustes') main.innerHTML = V.ajustes(st.ajustes);
    else if (st.rota === 'configurar') main.innerHTML = V.configurar(st.cfgTela);
    else {
      const q = document.getElementById('q');
      if (q) st.rascunho = q.value;
      main.innerHTML = V.hero(st) +
        (st.carregando ? `<div class="wrap">${V.carregando(st.passo)}</div>` : '') +
        (st.erro ? `<div class="wrap"><div class="alert">${esc(st.erro)}</div></div>` : '') +
        (st.pergunta ? `<div class="wrap"><div class="note"><b>Preciso de um detalhe:</b> ${esc(st.pergunta)}</div></div>` : '') +
        (st.carregando ? '' : st.modo === 'descobrir' && st.descobrir ? V.descobrir(st.descobrir)
          : st.modo === 'comparar' && st.comparacao ? V.comparar(st.comparacao)
          : st.cot ? voltar() + V.resultado(st.cot, st.ui) : '');
      if (st.modo === 'cotacao' && st.cot && !st.carregando) { clima(st.cot); desenharMapa(st.cot); }
    }
    if (cv.aberto) desenharConversa();
  }
  const voltar = () => st.vindoDe === 'comparar' && st.comparacao ? '<div class="wrap" style="padding-top:18px"><button class="btn sm" data-act="voltarModo" data-m="comparar">← Voltar à comparação</button></div>'
    : st.vindoDe === 'descobrir' && st.descobrir ? '<div class="wrap" style="padding-top:18px"><button class="btn sm" data-act="voltarModo" data-m="descobrir">← Voltar aos destinos</button></div>' : '';
  function rota() {
    if (R.lerConvite()) R.toast('Conexão configurada pelo convite', 'ok');
    const r = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'viajar';
    st.rota = ['viajar', 'salvas', 'ajustes', 'configurar'].includes(r) ? r : 'viajar';
    if (st.rota === 'configurar') abrirConfigurar();
    if (st.rota === 'salvas') carregarSalvas();
    if (st.rota === 'ajustes') carregarVozes();
    render();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', rota);

  /* ---------- cotação em etapas: o plano chega primeiro, depois voos e hotéis, por fim os pacotes ---------- */
  async function pipeline(texto, { ajuste = false, unico = false, flex = true, onUpdate = () => {} } = {}) {
    const c = R.cfg();
    const anterior = ajuste && st.cot && !st.cot.exemplo && st.cot.plano ? planoCompacto(st.cot) : null;
    const pl = await R.api('planejar', { texto, origem: c.origem, pessoas: c.pessoas, mala: c.mala !== false, anterior, unico }, 120000);
    if (pl.pergunta || pl.comparar || pl.descobrir) return pl;
    const cot = Object.assign(pl, { voos: null, hoteis: null, pacotes: null, flex: null, avisos: [], trocas: {}, etapas: { voos: 'buscando', hoteis: 'buscando', pacotes: 'esperando' } });
    const plano = cot.plano;
    onUpdate(cot);
    const pv = R.api('voos', { plano }, 280000)
      .then((r) => { cot.voos = r.voos; cot.avisos.push(...(r.avisos || [])); cot.etapas.voos = 'ok'; })
      .catch((e) => { cot.voos = { modo: '', opcoes: [], erro: e.message }; cot.etapas.voos = 'erro'; })
      .then(() => onUpdate(cot));
    const ph = R.api('hoteis', { plano }, 280000)
      .then((r) => { cot.hoteis = r.hoteis; cot.avisos.push(...(r.avisos || [])); cot.etapas.hoteis = 'ok'; })
      .catch((e) => { cot.hoteis = { lista: [], erro: e.message }; cot.etapas.hoteis = 'erro'; })
      .then(() => onUpdate(cot));
    const pf = !flex ? null : pv.then(() => !(cot.voos.opcoes || []).length ? null
      : R.api('flex', { plano, voos: { opcoes: cot.voos.opcoes.map((o) => ({ ida: { escalas: o.ida && o.ida.escalas } })) } }, 150000)
        .then((r) => { cot.flex = r.flex; if (!cot.etapas) onUpdate(cot); }).catch(() => {}));
    await Promise.all([pv, ph]);
    if ((cot.hoteis.lista || []).length) {
      try { cot.pacotes = (await R.api('pacotes', { plano, voos: { opcoes: cot.voos.opcoes || [] }, hoteis: { lista: cot.hoteis.lista } }, 90000)).pacotes; }
      catch (e) { cot.pacotes = []; cot.avisos.push('Não consegui montar os pacotes: ' + e.message); }
    } else cot.pacotes = [];
    cot.avisos = [...new Set(cot.avisos)];
    delete cot.etapas;
    onUpdate(cot);
    if (pf) await pf;
    return cot;
  }

  async function cotar(texto, ajuste = false, opts = {}) {
    texto = String(texto || '').trim();
    if (!texto || st.carregando) return null;
    if (!R.conectado()) { R.toast('Conecte o app primeiro', 'err'); location.hash = '#/configurar'; return null; }
    const c = R.cfg();
    st.carregando = true; st.erro = ''; st.pergunta = ''; st.passo = 0; st.rota = 'viajar';
    if (!opts.unico) st.vindoDe = '';
    if (location.hash !== '#/viajar') history.replaceState(null, '', '#/viajar');
    render();
    document.querySelector('.status')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    let primeira = true;
    try {
      const r = await pipeline(texto, { ajuste, unico: !!opts.unico, flex: c.flex !== false, onUpdate: (cot) => {
        st.carregando = false; st.modo = 'cotacao'; st.cot = cot;
        if (primeira) { primeira = false; st.ui = { pac: 1, trocar: '' }; }
        if (cot.pacotes && cot.pacotes.length < 2) st.ui.pac = 0;
        if (st.rota === 'viajar') render();
        if (cot.etapas && cot.etapas.voos === 'buscando' && cot.etapas.hoteis === 'buscando') document.querySelector('.sum')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } });
      if (r.pergunta) { st.pergunta = r.pergunta; return r; }
      if (r.descobrir) { st.modo = 'descobrir'; st.descobrir = r.descobrir; R.set('descobrir', r.descobrir); st.carregando = false; render(); return r; }
      if (r.comparar) { st.carregando = false; await compararDestinos(r); return r; }
      st.cot = r;
      R.set('ultima', r);
      if (!ajuste && !opts.unico) R.set('recentes', [texto, ...R.get('recentes', []).filter((x) => x !== texto)].slice(0, 5));
      return r;
    } catch (e) {
      st.erro = e.message; return null;
    } finally {
      st.carregando = false;
      render();
    }
  }

  async function compararDestinos(r) {
    st.modo = 'comparar'; st.vindoDe = '';
    const cmp = st.comparacao = { pedido: r.pedido, itens: r.comparar.map((p) => ({ pedido: p, titulo: String(p).split(/,| de \d| em /)[0], cot: null, status: 'Entendendo o pedido…', erro: '' })) };
    render();
    document.querySelector('.sum')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const flex = false; // comparação não gasta busca extra com datas flexíveis
    await Promise.all(cmp.itens.map(async (it) => {
      try {
        const cot = await pipeline(it.pedido, { unico: true, flex, onUpdate: (c) => {
          it.titulo = c.plano.destino.cidade;
          it.status = c.etapas ? (c.etapas.voos !== 'ok' && c.etapas.voos !== 'erro' ? 'Buscando voos…' : c.etapas.hoteis !== 'ok' && c.etapas.hoteis !== 'erro' ? 'Buscando hotéis…' : 'Montando pacotes…') : '';
          if (!c.etapas) it.cot = c;
          if (st.modo === 'comparar' && st.rota === 'viajar') render();
        } });
        if (cot.pergunta) it.erro = cot.pergunta;
        else { it.cot = cot; if (!(cot.pacotes || []).length) it.erro = (cot.hoteis && cot.hoteis.erro) || (cot.voos && cot.voos.erro) || 'Não encontrei pacotes para este destino.'; }
      } catch (e) { it.erro = e.message; }
      if (st.modo === 'comparar' && st.rota === 'viajar') render();
    }));
    R.set('comparacao', cmp);
  }

  const planoCompacto = (cot) => {
    const p = Object.assign({}, cot.plano);
    delete p.roteiro; delete p.dicas;
    return p;
  };

  /* ---------- clima (Open-Meteo: previsão até 16 dias; depois disso, as mesmas datas do ano passado) ---------- */
  const cacheClima = {};
  async function clima(cot) {
    const box = document.getElementById('wx'), fonte = document.getElementById('wxFonte');
    if (!box) return;
    const p = cot.plano;
    const chave = p.destino.cidade + p.ida + p.volta;
    const pinta = (r) => { if (!document.getElementById('wx')) return; box.innerHTML = r.dias.length ? V.dias(r.dias) : '<span class="muted small">Sem dados de tempo para essas datas.</span>'; fonte.textContent = r.fonte; };
    if (cacheClima[chave]) return pinta(cacheClima[chave]);
    try {
      let lat = num(p.destino.lat), lon = num(p.destino.lon);
      if (!lat || !lon) {
        const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=pt&name=' + encodeURIComponent(p.destino.cidade))).json();
        const x = g.results && g.results[0]; if (!x) throw new Error('local');
        lat = x.latitude; lon = x.longitude;
      }
      const limite = new Date(); limite.setDate(limite.getDate() + 15);
      let r;
      if (R.d(p.ida) <= limite) {
        const fim = R.d(p.volta) < limite ? p.volta : R.iso(limite);
        const d = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&start_date=${p.ida}&end_date=${fim}`)).json();
        r = { fonte: 'Previsão Open-Meteo' + (fim !== p.volta ? ' (os últimos dias ainda não têm previsão)' : ''), dias: (d.daily?.time || []).map((t, i) => ({ data: t, codigo: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], prob: d.daily.precipitation_probability_max[i], mm: 0 })) };
      } else {
        const ano = (s) => { const x = R.d(s); x.setFullYear(x.getFullYear() - 1); return R.iso(x); };
        const d = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${ano(p.ida)}&end_date=${ano(p.volta)}`)).json();
        r = { fonte: 'Ainda sem previsão: como foi nas mesmas datas do ano passado (Open-Meteo)', dias: (d.daily?.time || []).map((t, i) => ({ data: t, codigo: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], prob: null, mm: d.daily.precipitation_sum[i] || 0 })) };
      }
      cacheClima[chave] = r; pinta(r);
    } catch (e) { box.innerHTML = '<span class="muted small">Não consegui carregar o tempo agora.</span>'; }
  }

  /* ---------- salvar, compartilhar ---------- */
  function compacta(cot, i) {
    const p = R.pacoteAtual(cot, i);
    const base = Object.assign({}, cot.pacotes[i], { vooId: p.vooId, hotelId: p.hotelId });
    return {
      id: (cot.criadoEm || Date.now()) + '-' + p.tier + (p.alterado ? '-' + R.uid() : ''), salvaEm: Date.now(),
      destino: cot.plano.destino.cidade, ida: cot.plano.ida, volta: cot.plano.volta, pessoas: cot.plano.adultos + cot.plano.criancas,
      pedido: cot.pedido, hotelNome: p.hotel ? p.hotel.nome : '',
      pacote: { nome: p.nome, tier: p.tier, descricao: p.descricao, partes: p.partes, total: p.total, noOrcamento: p.noOrcamento, folga: p.folga },
      cot: { criadoEm: cot.criadoEm, pedido: cot.pedido, plano: cot.plano, voos: Object.assign({}, cot.voos, { opcoes: p.voo ? [p.voo] : [] }), hoteis: Object.assign({}, cot.hoteis, { lista: p.hotel ? [p.hotel] : [] }), pacotes: [base], cambio: cot.cambio, avisos: [], trocas: {} },
    };
  }
  async function salvar() {
    if (!st.cot || st.cot.exemplo) { R.toast('Faça uma cotação de verdade para salvar', 'err'); return; }
    const item = compacta(st.cot, st.ui.pac);
    st.salvas = [item, ...st.salvas.filter((x) => x.id !== item.id)];
    R.set('salvas', st.salvas);
    try { await R.api('salvar', { cotacao: item }); R.toast('Salva na planilha', 'ok'); } catch (e) { R.toast('Salva neste aparelho. Planilha: ' + e.message, 'err'); }
  }
  async function carregarSalvas() {
    if (!R.conectado()) return;
    try { const r = await R.api('listar'); const remotos = r.itens || []; const ids = new Set(remotos.map((x) => x.id)); st.salvas = remotos.concat(st.salvas.filter((x) => !ids.has(x.id))).sort((a, b) => (b.salvaEm || 0) - (a.salvaEm || 0)); R.set('salvas', st.salvas); if (st.rota === 'salvas') render(); } catch (e) { /* fica com a cópia local */ }
  }
  function textoPacote(cot, i) {
    const p = R.pacoteAtual(cot, i), pl = cot.plano;
    const l = (x, r) => x ? `${r}: ${x.cia}, ${x.de} ${R.hora(x.saida)} → ${x.para} ${R.hora(x.chegada)}${x.escalas ? ` (${x.escalas} parada)` : ' (direto)'}` : '';
    return [
      `✈️ ${pl.destino.cidade} · ${data(pl.ida)} a ${data(pl.volta)} · ${pl.adultos + pl.criancas} pessoas`,
      `Pacote ${p.nome}: ${brl(p.total)}${R.orc(cot).inclui_alimentacao ? '' : ` (${brl(p.noOrcamento)} sem alimentação)`}`,
      p.voo ? l(p.voo.ida, 'Ida') : '', p.voo ? l(p.voo.volta, 'Volta') : '', p.voo ? `Voos: ${brl(p.voo.preco)}` : '',
      p.hotel ? `Hotel: ${p.hotel.nome}${p.hotel.estrelas ? ' ' + p.hotel.estrelas + '★' : ''}${p.hotel.nota ? ', nota ' + p.hotel.nota : ''} · ${brl(p.hotel.total)}` : '',
      `Alimentação ${brl(p.partes.alimentacao)} · Transporte ${brl(p.partes.transporte)} · Passeios ${brl(p.partes.passeios)} (estimativas)`,
      'Feito no Radar de viagem',
    ].filter(Boolean).join('\n');
  }
  async function compartilhar() {
    const t = textoPacote(st.cot, st.ui.pac);
    try { if (navigator.share) { await navigator.share({ title: 'Cotação de viagem', text: t }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t); R.toast('Resumo copiado. É só colar no WhatsApp.', 'ok'); } catch (e) { R.toast('Não consegui copiar', 'err'); }
  }

  /* ---------- voz: ouvir e falar ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  R.temReconhecimento = () => !!SR;
  let vozes = [];
  function carregarVozes() {
    if (!('speechSynthesis' in window)) return;
    const pega = () => { vozes = speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang)); st.ajustes.vozes = vozes; if (st.rota === 'ajustes') render(); };
    pega(); speechSynthesis.onvoiceschanged = pega;
  }
  carregarVozes();
  function falar(texto) {
    return new Promise((ok) => {
      if (!('speechSynthesis' in window) || !texto) return ok();
      speechSynthesis.cancel();
      const cfg = R.get('voz', { rate: 1.05, nome: '' });
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR'; u.rate = num(cfg.rate) || 1.05;
      const v = vozes.find((x) => x.name === cfg.nome) || vozes.find((x) => /pt-BR/i.test(x.lang) && /google|natural|luciana|francisca|thalita/i.test(x.name)) || vozes.find((x) => /pt-BR/i.test(x.lang));
      if (v) u.voice = v;
      let feito = false; const fim = () => { if (!feito) { feito = true; ok(); } };
      u.onend = fim; u.onerror = fim;
      setTimeout(fim, 2000 + texto.length * 90); // segurança: alguns aparelhos não disparam onend
      speechSynthesis.speak(u);
    });
  }
  const reais = (n) => Math.round(num(n)).toLocaleString('pt-BR') + ' reais';
  function resumoFalado(cot) {
    if (!cot || !(cot.pacotes || []).length) return 'Não encontrei pacotes para esse pedido. Quer mudar as datas ou o orçamento?';
    const pl = cot.plano, orc = R.orc(cot);
    const partes = cot.pacotes.map((_, i) => {
      const p = R.pacoteAtual(cot, i);
      const v = orc.inclui_alimentacao ? p.total : p.noOrcamento;
      return `${p.nome}, ${reais(v)}${p.hotel ? ', no ' + p.hotel.nome : ''}${p.folga !== null && p.folga < 0 ? ', passando ' + reais(-p.folga) + ' do orçamento' : ''}`;
    });
    return `Encontrei ${cot.pacotes.length} pacotes para ${pl.destino.cidade}${orc.inclui_alimentacao ? '' : ', sem contar alimentação'}. ${partes.join('. ')}. Quer que eu detalhe algum ou ajuste alguma coisa?`;
  }
  function falaPacote(cot, i) {
    const p = R.pacoteAtual(cot, i);
    const l = (x, r) => x ? `${r} pela ${x.cia}, saindo de ${x.de} às ${R.hora(x.saida).replace(':', ' e ')}${x.escalas ? ', com uma parada' : ', voo direto'}` : '';
    return `Pacote ${p.nome}: ${reais(p.total)} no total. ${p.voo ? l(p.voo.ida, 'Ida') + '. ' + l(p.voo.volta, 'Volta') + '. Voos somam ' + reais(p.voo.preco) + '.' : ''} ${p.hotel ? 'Hotel ' + p.hotel.nome + (p.hotel.nota ? ', nota ' + String(p.hotel.nota).replace('.', ' vírgula ') : '') + ', ' + reais(p.hotel.total) + ' pelas ' + cot.plano.noites + ' noites.' : ''}`;
  }

  // ditado simples na caixinha
  let recDitado = null;
  function ditar(btn) {
    if (!SR) { R.toast('Use o microfone do teclado: este navegador não reconhece voz', 'err'); return; }
    if (recDitado) { recDitado.stop(); return; }
    const q = document.getElementById('q');
    const base = q.value.trim();
    const r = new SR(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; q.value = (base + ' ' + t).trim(); };
    r.onend = () => { recDitado = null; btn.classList.remove('on'); };
    r.onerror = (e) => { if (e.error === 'not-allowed') R.toast('Permita o microfone para ditar', 'err'); };
    recDitado = r; btn.classList.add('on'); r.start();
  }

  // modo conversa
  const cv = { aberto: false, estado: 'parado', estadoTxt: '', msgs: [], parcial: '', rec: null, silencios: 0 };
  function desenharConversa() {
    let el = document.getElementById('cvRoot');
    if (!cv.aberto) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'cvRoot'; document.body.appendChild(el); }
    const tinhaFoco = document.activeElement && document.activeElement.id === 'cvTxt';
    const valor = document.getElementById('cvTxt')?.value || '';
    el.innerHTML = V.conversa(cv);
    const m = document.getElementById('cvMsgs'); if (m) m.scrollTop = m.scrollHeight;
    if (tinhaFoco) { const i = document.getElementById('cvTxt'); i.value = valor; i.focus(); }
  }
  const estado = (e) => { cv.estado = e; cv.estadoTxt = { ouvindo: 'Ouvindo…', pensando: 'Pensando…', falando: 'Falando…', cotando: 'Buscando voos e hotéis…', parado: 'Toque no microfone para falar' }[e] || ''; desenharConversa(); };
  async function dizer(texto) { cv.msgs.push({ quem: 'app', texto }); estado('falando'); await falar(texto); }
  async function abrirConversa() {
    cv.aberto = true; cv.msgs = []; cv.silencios = 0;
    desenharConversa();
    await dizer(st.cot && !st.cot.exemplo ? `Estou com a cotação de ${st.cot.plano.destino.cidade} aberta. Quer ajustar algo, saber de algum pacote, ou cotar outra viagem?` : 'Oi! Me diga para onde quer ir, as datas, quantas pessoas e quanto quer gastar.');
    if (cv.aberto) ouvir();
  }
  function fecharConversa() { cv.aberto = false; try { cv.rec && cv.rec.abort(); } catch (e) { /* ok */ } if ('speechSynthesis' in window) speechSynthesis.cancel(); desenharConversa(); }
  function ouvir() {
    if (!cv.aberto) return;
    if (!SR) { estado('parado'); cv.estadoTxt = 'Este navegador não reconhece voz. Digite abaixo.'; desenharConversa(); return; }
    const r = new SR(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false;
    let final = '';
    r.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) final = t; } cv.parcial = t; desenharConversa(); };
    r.onerror = (e) => { if (e.error === 'not-allowed') { cv.estadoTxt = 'Permita o microfone para conversar.'; cv.estado = 'parado'; desenharConversa(); } };
    r.onend = () => {
      cv.rec = null; const t = (final || cv.parcial).trim(); cv.parcial = '';
      if (!cv.aberto) return;
      if (t) { cv.silencios = 0; responder(t); }
      else if (++cv.silencios < 2 && cv.estado === 'ouvindo') ouvir();
      else estado('parado');
    };
    cv.rec = r; estado('ouvindo');
    try { r.start(); } catch (e) { estado('parado'); }
  }
  function contextoVoz(cot) {
    if (!cot || cot.exemplo) return null;
    const pl = cot.plano;
    return {
      destino: pl.destino.cidade, ida: pl.ida, volta: pl.volta, pessoas: pl.adultos + pl.criancas, orcamento: pl.orcamento, pacoteNaTela: cot.pacotes[st.ui.pac] && cot.pacotes[st.ui.pac].nome,
      pacotes: cot.pacotes.map((_, i) => { const p = R.pacoteAtual(cot, i); return { nome: p.nome, total: p.total, semAlimentacao: p.noOrcamento, folga: p.folga, partes: p.partes,
        ida: p.voo && p.voo.ida && { cia: p.voo.ida.cia, de: p.voo.ida.de, saida: p.voo.ida.saida, escalas: p.voo.ida.escalas }, volta: p.voo && p.voo.volta && { cia: p.voo.volta.cia, saida: p.voo.volta.saida, escalas: p.voo.volta.escalas },
        hotel: p.hotel && { nome: p.hotel.nome, estrelas: p.hotel.estrelas, nota: p.hotel.nota, diaria: p.hotel.diaria, comodidades: p.hotel.comodidades } }; }),
      passeios: (pl.passeios || []).map((x) => x.nome + (x.preco ? ' (' + x.preco + ' por pessoa)' : '')), clima: pl.clima_tipico, dicas: (pl.dicas || []).map((d) => d.titulo + ': ' + d.texto),
    };
  }
  async function responder(texto) {
    cv.msgs.push({ quem: 'eu', texto }); estado('pensando');
    if (!R.conectado()) { await dizer('Antes, conecte o app ao seu backend em Ajustes.'); return estado('parado'); }
    let r;
    try { r = await R.api('conversar', { fala: texto, contexto: contextoVoz(st.cot), historico: cv.msgs.slice(-7, -1) }, 60000); }
    catch (e) { await dizer('Tive um problema: ' + e.message); return cv.aberto && ouvir(); }
    if (!cv.aberto) return;
    if (r.acao === 'nova' || r.acao === 'ajustar') {
      await dizer(r.fala || 'Certo, vou buscar.');
      estado('cotando');
      const res = await cotar(r.pedido || texto, r.acao === 'ajustar');
      if (!cv.aberto) return;
      if (res && res.pergunta) await dizer(res.pergunta);
      else if (res && res.descobrir) { const d = res.descobrir.destinos || []; await dizer(d.length ? `Achei ${d.length} destinos. Os mais em conta: ${d.slice(0, 3).map((x) => x.nome + ', voo e hotel por ' + reais(x.vooHotel)).join('; ')}. Quer que eu monte os pacotes de algum?` : 'Não achei destinos com esses critérios. Quer tentar outro mês?'); }
      else if (res && res.comparar && st.comparacao) { const ok = st.comparacao.itens.filter((x) => x.cot && (x.cot.pacotes || []).length); await dizer(ok.length ? ok.map((x) => { const i = x.cot.pacotes.findIndex((p) => p.tier === 'ideal'); const p = R.pacoteAtual(x.cot, i >= 0 ? i : 0); return x.cot.plano.destino.cidade + ': o ' + p.nome + ' sai por ' + reais(p.total); }).join('. ') + '. Quer ver os detalhes de algum?' : 'Não consegui cotar esses destinos.'); }
      else if (st.erro) await dizer('Não deu certo: ' + st.erro);
      else await dizer(resumoFalado(st.cot));
    } else if (r.acao === 'escolher' && st.cot) {
      const i = st.cot.pacotes.findIndex((p) => p.nome.toLowerCase().startsWith(String(r.pacote || '').toLowerCase().slice(0, 4)));
      if (i >= 0) { st.ui.pac = i; st.ui.trocar = ''; render(); document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth' }); await dizer(falaPacote(st.cot, i)); }
      else await dizer(r.fala);
    } else await dizer(r.fala);
    if (cv.aberto) ouvir();
  }

  /* ---------- mapa (Leaflet + OpenStreetMap/CARTO, carregado só quando precisa) ---------- */
  let mapaObj = null, leafletP = null;
  const carregarLeaflet = () => window.L ? Promise.resolve() : (leafletP = leafletP || new Promise((ok, no) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(l);
    const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; sc.onload = ok; sc.onerror = () => { leafletP = null; no(); }; document.head.appendChild(sc);
  }));
  async function desenharMapa(cot) {
    const el = document.getElementById('mapa');
    if (!el) return;
    try { await carregarLeaflet(); } catch (e) { el.innerHTML = '<p class="small muted" style="padding:16px">Sem conexão para carregar o mapa.</p>'; return; }
    if (!document.body.contains(el)) return;
    if (mapaObj) { try { mapaObj.remove(); } catch (e) { /* ok */ } mapaObj = null; }
    const m = mapaObj = L.map(el, { scrollWheelZoom: false, zoomControl: true });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '© OpenStreetMap · © CARTO' }).addTo(m);
    const pts = [];
    const add = (lat, lon, cor, r, rot, pop, cls) => {
      lat = num(lat); lon = num(lon); if (!lat || !lon) return;
      const mk = L.circleMarker([lat, lon], { radius: r, color: '#fff', weight: 2, fillColor: cor, fillOpacity: 1 }).addTo(m);
      if (pop) mk.bindPopup(pop);
      if (rot) mk.bindTooltip(esc(rot), { permanent: true, direction: 'top', className: 'rot ' + (cls || ''), offset: [0, -r] });
      pts.push([lat, lon]);
    };
    const pl = cot.plano;
    (pl.pontos || []).forEach((p) => add(p.lat, p.lon, '#ffb547', 6, p.nome, '<b>' + esc(p.nome) + '</b><br>' + esc(p.tipo || ''), ''));
    (pl.passeios || []).forEach((p) => add(p.lat, p.lon, '#9a8ac2', 5, '', '<b>' + esc(p.nome) + '</b><br>' + esc(p.tipo || '') + (num(p.preco) ? ' · ' + brl(p.preco) + ' por pessoa' : '')));
    const dosPac = {};
    (cot.pacotes || []).forEach((_, i) => { const p = R.pacoteAtual(cot, i); if (p.hotel) dosPac[p.hotel.id] = (dosPac[p.hotel.id] ? dosPac[p.hotel.id] + ' · ' : '') + p.nome; });
    const pop = (h) => `<b>${esc(h.nome)}</b><br>${h.estrelas ? h.estrelas + '★ · ' : ''}${h.nota ? 'nota ' + String(h.nota).replace('.', ',') + ' · ' : ''}${brl(h.total)}${R.perto(cot, h) ? '<br>a ' + esc(R.perto(cot, h).txt) : ''}`;
    ((cot.hoteis && cot.hoteis.lista) || []).filter((h) => !dosPac[h.id]).forEach((h) => add(h.lat, h.lon, '#1b7f86', 5, '', pop(h)));
    ((cot.hoteis && cot.hoteis.lista) || []).filter((h) => dosPac[h.id]).forEach((h) => add(h.lat, h.lon, '#ff5d4a', 8, dosPac[h.id], pop(h), 'pac'));
    if (pts.length > 1) m.fitBounds(pts, { padding: [36, 36], maxZoom: 14 });
    else if (pts.length) m.setView(pts[0], 13);
    else if (num(pl.destino.lat)) m.setView([pl.destino.lat, pl.destino.lon], 11);
  }

  /* ---------- meta no Oikos (mesmo endereço: o Radar lê a conexão que o Oikos já guardou neste aparelho) ---------- */
  async function guardarOikos() {
    const cot = st.cot;
    if (!cot || cot.exemplo) { R.toast('Faça uma cotação de verdade primeiro', 'err'); return; }
    let ol = null; try { ol = JSON.parse(localStorage.getItem('oikos.local') || 'null'); } catch (e) { ol = null; }
    if (!ol || !ol.url || !ol.key) { R.toast('Abra o Oikos neste aparelho e conecte a sincronização dele primeiro', 'err'); return; }
    const k = R.chaveCot(cot), feitas = R.get('oikosMetas', {});
    const p = R.pacoteAtual(cot, st.ui.pac), pl = cot.plano;
    if (feitas[k]) { R.toast('Esta viagem já tem uma meta no Oikos. Ajuste o valor por lá.', 'ok'); return; }
    const agora = Date.now();
    const rec = {
      id: 'me' + agora.toString(36) + Math.random().toString(36).slice(2, 8), nome: `Viagem: ${pl.destino.cidade} (${data(pl.ida)})`, valorAlvo: Math.round(p.total), valorAtual: 0,
      prazo: pl.ida, dono: 'Ambos', cor: 'sky', createdAt: agora, updatedAt: agora, updatedBy: ol.user || '',
      notas: `Pacote ${p.nome} do Radar de viagem: ${p.hotel ? p.hotel.nome : ''}${p.voo && p.voo.ida ? ' · voo ' + p.voo.ida.cia : ''}. ${pl.noites} noites, ${pl.adultos + pl.criancas} pessoas. Cotado em ${new Date().toLocaleDateString('pt-BR')}.`,
    };
    try {
      const res = await fetch(ol.url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'sync', key: ol.key, user: ol.user || '', since: agora, records: [{ col: 'metas', rec }] }) });
      const d = await res.json();
      if (!d.ok) throw new Error(d.error === 'unauthorized' ? 'chave do Oikos recusada' : d.error);
      feitas[k] = rec.id; R.set('oikosMetas', feitas);
      R.toast(`Meta de ${brl(rec.valorAlvo)} criada no Oikos`, 'ok');
    } catch (e) { R.toast('Oikos: ' + (e.message || 'sem conexão'), 'err'); }
  }

  /* ---------- configuração guiada ---------- */
  function abrirConfigurar() {
    if (!st.cfgTela.codigo) fetch('backend/Code.gs?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.ok ? r.text() : '').then((t) => { st.cfgTela.codigo = t; }).catch(() => {});
    if (R.conectado() && !st.cfgTela.diag && !st.cfgTela.testando) diagnostico();
  }
  async function diagnostico() {
    st.cfgTela.testando = true; st.cfgTela.diagMsg = '<span class="dot"></span>Testando as chaves…'; if (st.rota === 'configurar') render();
    try { const d = await R.api('diagnostico', {}, 60000); st.cfgTela.diag = d; st.cfgTela.diagMsg = ''; }
    catch (e) { st.cfgTela.diag = null; st.cfgTela.diagMsg = '<span class="dot err"></span>' + esc(e.message); }
    st.cfgTela.testando = false;
    if (st.rota === 'configurar') render();
  }

  /* ---------- eventos ---------- */
  document.addEventListener('submit', async (e) => {
    const f = e.target; e.preventDefault();
    if (f.id === 'fBusca') cotar(document.getElementById('q').value);
    else if (f.id === 'fAjuste') { const v = document.getElementById('qAjuste').value; if (v.trim()) cotar(v, true); }
    else if (f.id === 'fCv') { const i = document.getElementById('cvTxt'); const v = i.value.trim(); if (v) { i.value = ''; try { cv.rec && cv.rec.abort(); } catch (x) { /* ok */ } if ('speechSynthesis' in window) speechSynthesis.cancel(); responder(v); } }
    else if (f.id === 'fConexao') {
      R.saveCfg({ url: document.getElementById('cUrl').value.trim(), key: document.getElementById('cKey').value.trim() });
      st.ajustes.status = '<span class="dot"></span>Testando…'; render();
      try { const r = await R.api('ping', {}, 30000); st.ajustes.status = `<span class="dot ok"></span>Conectado. Gemini ${r.apis.gemini ? 'ok' : 'SEM CHAVE'} · SerpApi ${r.apis.serpapi ? 'ok' : 'SEM CHAVE'}.`; st.cfgTela.diagMsg = ''; if (st.cot && st.cot.exemplo) { st.cot = null; } }
      catch (x) { st.ajustes.status = '<span class="dot err"></span>' + esc(x.message); st.cfgTela.diagMsg = '<span class="dot err"></span>' + esc(x.message); st.cfgTela.diag = null; }
      render();
      if (st.rota === 'configurar' && R.conectado() && !st.cfgTela.diagMsg) diagnostico();
    } else if (f.id === 'fPadrao') {
      R.saveCfg({ origem: document.getElementById('pOrigem').value.trim() || 'São Paulo', pessoas: Math.max(1, num(document.getElementById('pPessoas').value) || 2), flex: document.getElementById('pFlex').checked, mala: document.getElementById('pMala').checked, parcelas: Math.min(24, Math.max(1, num(document.getElementById('pParcelas').value) || 10)) });
      R.toast('Padrões salvos', 'ok');
    } else if (f.id === 'fChaves') {
      const g = document.getElementById('kGemini').value.trim(), k = document.getElementById('kSerp').value.trim();
      if (!g && !k) { R.toast('Cole pelo menos uma das chaves', 'err'); return; }
      st.cfgTela.diagMsg = '<span class="dot"></span>Guardando e testando…'; render();
      try { st.cfgTela.diag = await R.api('chaves', { gemini: g, serpapi: k }, 60000); st.cfgTela.diagMsg = ''; R.toast('Chaves guardadas no seu script', 'ok'); }
      catch (x) { st.cfgTela.diagMsg = '<span class="dot err"></span>' + esc(x.message); }
      render();
    } else if (f.id === 'fNtfy') {
      const t = document.getElementById('nTopic').value.trim();
      if (t && !/^[\w-]{6,64}$/.test(t)) { R.toast('Use só letras, números, - ou _ (6 a 64)', 'err'); return; }
      R.saveCfg({ ntfy: t });
      try { await R.api('config', { ntfy: t, appUrl: location.origin + location.pathname }, 30000); R.toast(t ? 'Tópico salvo. Assine "' + t + '" no app ntfy.' : 'Alertas desligados', 'ok'); } catch (x) { R.toast(x.message, 'err'); }
    } else if (f.id === 'fVoz') {
      R.set('voz', { nome: document.getElementById('vNome').value, rate: num(document.getElementById('vRate').value) || 1.05 });
      R.toast('Voz salva', 'ok');
    }
  });

  document.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-q]');
    if (chip) { const q = document.getElementById('q'); q.value = chip.dataset.q; q.focus(); return; }
    const aj = e.target.closest('[data-ajuste]');
    if (aj) { cotar(aj.dataset.ajuste, true); return; }
    if (e.target.closest('#btnMic')) { ditar(e.target.closest('#btnMic')); return; }
    if (e.target.closest('#btnConversa')) { abrirConversa(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    const cot = st.cot;
    if (act === 'pac') { st.ui.pac = num(b.dataset.i); st.ui.trocar = ''; render(); document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (act === 'trocar') { st.ui.trocar = st.ui.trocar === b.dataset.o ? '' : b.dataset.o; render(); document.getElementById('detalhe')?.scrollIntoView({ block: 'start' }); }
    else if (act === 'usarVoo' || act === 'usarHotel') {
      cot.trocas = cot.trocas || {}; cot.trocas[st.ui.pac] = Object.assign({}, cot.trocas[st.ui.pac], act === 'usarVoo' ? { vooId: id } : { hotelId: id });
      if (!cot.exemplo) R.set('ultima', cot);
      st.ui.trocar = ''; render(); document.getElementById('detalhe')?.scrollIntoView({ block: 'start' }); R.toast('Pacote atualizado', 'ok');
    } else if (act === 'desfazer') { delete cot.trocas[st.ui.pac]; R.set('ultima', cot); render(); }
    else if (act === 'salvar') salvar();
    else if (act === 'compartilhar') compartilhar();
    else if (act === 'check') {
      const all = R.get('checks', {}), k = R.chaveCot(cot); all[k] = all[k] || {}; all[k][b.dataset.i] = b.checked; R.set('checks', all);
      const sec = b.closest('section'); if (sec) { const y = window.scrollY; sec.outerHTML = V.checklist(cot); window.scrollTo(0, y); }
    }
    else if (act === 'oikos') guardarOikos();
    else if (act === 'montarDestino') {
      const d = st.descobrir, x = d && d.destinos[num(b.dataset.i)]; if (!x) return;
      st.vindoDe = 'descobrir';
      cotar(`${x.nome}${x.pais && !/brasil/i.test(x.pais) ? ', ' + x.pais : ''} de ${x.ida} a ${x.volta} saindo de ${d.origem}, ${d.adultos} adultos${d.criancas ? ' e ' + d.criancas + ' crianças' : ''}${d.orcamento && d.orcamento.max ? ', orçamento até R$ ' + d.orcamento.max : ''}`, false, { unico: true });
    }
    else if (act === 'abrirComparado') { const it = st.comparacao && st.comparacao.itens[num(b.dataset.i)]; if (it && it.cot) { st.cot = it.cot; st.modo = 'cotacao'; st.vindoDe = 'comparar'; st.ui = { pac: it.cot.pacotes.length > 1 ? 1 : 0, trocar: '' }; render(); window.scrollTo(0, 0); document.querySelector('.sum')?.scrollIntoView({ block: 'start' }); } }
    else if (act === 'voltarModo') { st.modo = b.dataset.m; st.vindoDe = ''; render(); document.querySelector('.sum')?.scrollIntoView({ block: 'start' }); }
    else if (act === 'copiarCodigo') { if (!st.cfgTela.codigo) { R.toast('Carregando o código, toque de novo em 2 segundos', 'err'); abrirConfigurar(); return; } try { await navigator.clipboard.writeText(st.cfgTela.codigo); R.toast('Código copiado (' + Math.round(st.cfgTela.codigo.length / 1000) + ' mil caracteres). Cole no Apps Script.', 'ok'); } catch (x) { R.toast('Não consegui copiar; abra backend/Code.gs no GitHub', 'err'); } }
    else if (act === 'copiarTxt') { try { await navigator.clipboard.writeText(b.dataset.t); R.toast('Copiado: ' + b.dataset.t, 'ok'); } catch (x) { R.toast('Não consegui copiar', 'err'); } }
    else if (act === 'diagnostico') diagnostico();
    else if (act === 'whatsapp') { const u = 'https://wa.me/?text=' + encodeURIComponent(textoPacote(st.cot, st.ui.pac)); const w = window.open(u, '_blank'); if (!w) location.href = u; }
    else if (act === 'alerta') {
      const x = st.salvas.find((s) => s.id === id); if (!x) return;
      const ligar = !(x.alerta && x.alerta.ativo);
      if (ligar && !R.cfg().ntfy) { R.toast('Configure o tópico do ntfy em Ajustes primeiro', 'err'); location.hash = '#/ajustes'; return; }
      b.disabled = true;
      try {
        await R.api('salvar', { cotacao: x }); // garante que está na planilha
        const r = await R.api('alerta', { id, ativo: ligar });
        x.alerta = r.alerta; R.set('salvas', st.salvas); render();
        R.toast(ligar ? 'Alerta ligado: confiro todo dia às 9h' : 'Alerta desligado', 'ok');
      } catch (err) { b.disabled = false; R.toast(err.message, 'err'); }
    }
    else if (act === 'sugerirTopico') { document.getElementById('nTopic').value = 'radar-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6); }
    else if (act === 'testePush') { try { await R.api('testePush', {}, 30000); R.toast('Teste enviado. Confira o app ntfy.', 'ok'); } catch (err) { R.toast(err.message, 'err'); } }
    else if (act === 'falarResumo') falar(resumoFalado(cot));
    else if (act === 'falarPacote') falar(falaPacote(cot, st.ui.pac));
    else if (act === 'marcar') { st.marcadas = b.checked ? [...st.marcadas, id].slice(-3) : st.marcadas.filter((x) => x !== id); render(); }
    else if (act === 'abrirSalva') { const x = st.salvas.find((s) => s.id === id); if (x) { st.cot = JSON.parse(JSON.stringify(x.cot)); st.ui = { pac: 0, trocar: '' }; location.hash = '#/viajar'; } }
    else if (act === 'excluirSalva') {
      st.salvas = st.salvas.filter((s) => s.id !== id); st.marcadas = st.marcadas.filter((s) => s !== id); R.set('salvas', st.salvas); render();
      try { await R.api('excluir', { id }); } catch (x) { R.toast('Excluída aqui; na planilha: ' + x.message, 'err'); }
    } else if (act === 'convite') {
      const c = R.cfg(); if (!c.url || !c.key) { R.toast('Conecte primeiro', 'err'); return; }
      const link = location.origin + location.pathname + '#/conectar?u=' + encodeURIComponent(c.url) + '&k=' + encodeURIComponent(c.key);
      try { await navigator.clipboard.writeText(link); R.toast('Link copiado. Mande só para quem pode usar sua cota.', 'ok'); } catch (x) { R.toast('Não consegui copiar', 'err'); }
    } else if (act === 'cota') {
      st.ajustes.cota = 'Consultando…'; render();
      try { const r = await R.api('cota', {}, 30000); st.ajustes.cota = `${num(r.restantes).toLocaleString('pt-BR')} buscas restantes${r.porMes ? ' de ' + num(r.porMes).toLocaleString('pt-BR') + ' por mês' : ''}${r.plano ? ' · plano ' + r.plano : ''}.`; }
      catch (x) { st.ajustes.cota = x.message; }
      render();
    } else if (act === 'testarVoz') { R.set('voz', { nome: document.getElementById('vNome').value, rate: num(document.getElementById('vRate').value) || 1.05 }); falar('Oi! Eu sou a voz do Radar de viagem. Para onde vamos?'); }
    else if (act === 'fecharConversa') fecharConversa();
    else if (act === 'orb') { if (cv.estado === 'ouvindo') { try { cv.rec.stop(); } catch (x) { /* ok */ } } else { if ('speechSynthesis' in window) speechSynthesis.cancel(); cv.silencios = 0; ouvir(); } }
  });

  /* ---------- início ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (st.cot && st.cot.exemplo && R.conectado()) st.cot = null;
  st.descobrir = R.get('descobrir', null); st.comparacao = R.get('comparacao', null);
  rota();
})();
