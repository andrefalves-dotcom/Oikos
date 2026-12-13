/* Radar de viagem — controle: rotas, cotação, clima, voz, salvas e ajustes */
(() => {
  const { esc, brl, num, data } = R;
  const main = document.getElementById('main');
  const st = { rota: 'viajar', cot: R.get('ultima', null), ui: { pac: 1, trocar: '' }, carregando: false, passo: 0, erro: '', pergunta: '', salvas: R.get('salvas', []), marcadas: [], ajustes: {}, rascunho: '' };
  if (!st.cot) st.cot = window.EXEMPLO || null;

  /* ---------- render ---------- */
  function render() {
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === st.rota));
    if (st.rota === 'salvas') main.innerHTML = V.salvas(st.salvas, st.marcadas);
    else if (st.rota === 'ajustes') main.innerHTML = V.ajustes(st.ajustes);
    else {
      const q = document.getElementById('q');
      if (q) st.rascunho = q.value;
      main.innerHTML = V.hero(st) +
        (st.carregando ? `<div class="wrap">${V.carregando(st.passo)}</div>` : '') +
        (st.erro ? `<div class="wrap"><div class="alert">${esc(st.erro)}</div></div>` : '') +
        (st.pergunta ? `<div class="wrap"><div class="note"><b>Preciso de um detalhe:</b> ${esc(st.pergunta)}</div></div>` : '') +
        (st.cot && !st.carregando ? V.resultado(st.cot, st.ui) : '');
      if (st.cot && !st.carregando) clima(st.cot);
    }
    if (cv.aberto) desenharConversa();
  }
  function rota() {
    if (R.lerConvite()) R.toast('Conexão configurada pelo convite', 'ok');
    const r = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'viajar';
    st.rota = ['viajar', 'salvas', 'ajustes'].includes(r) ? r : 'viajar';
    if (st.rota === 'salvas') carregarSalvas();
    if (st.rota === 'ajustes') carregarVozes();
    render();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', rota);

  /* ---------- cotação ---------- */
  let timerPassos;
  async function cotar(texto, ajuste = false) {
    texto = String(texto || '').trim();
    if (!texto || st.carregando) return null;
    if (!R.conectado()) { R.toast('Conecte o backend em Ajustes para cotar', 'err'); location.hash = '#/ajustes'; return null; }
    const c = R.cfg();
    st.carregando = true; st.erro = ''; st.pergunta = ''; st.passo = 0; st.rota = 'viajar';
    if (location.hash !== '#/viajar') history.replaceState(null, '', '#/viajar');
    render();
    document.querySelector('.status')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    clearInterval(timerPassos);
    timerPassos = setInterval(() => { if (st.passo < 3) { st.passo++; const s = document.querySelector('.status'); if (s) s.outerHTML = V.carregando(st.passo); } }, 6000);
    try {
      const anterior = ajuste && st.cot && !st.cot.exemplo ? planoCompacto(st.cot) : null;
      const r = await R.api('cotar', { texto, origem: c.origem, pessoas: c.pessoas, flex: c.flex !== false, anterior }, 300000);
      if (r.pergunta) { st.pergunta = r.pergunta; return r; }
      r.trocas = {};
      st.cot = r; st.ui = { pac: (r.pacotes || []).length > 1 ? 1 : 0, trocar: '' };
      R.set('ultima', r);
      if (!ajuste) R.set('recentes', [texto, ...R.get('recentes', []).filter((x) => x !== texto)].slice(0, 5));
      return r;
    } catch (e) {
      st.erro = e.message; return null;
    } finally {
      clearInterval(timerPassos);
      st.carregando = false;
      render();
      if (!st.erro && st.cot) document.querySelector('.sum')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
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
      else if (st.erro) await dizer('Não deu certo: ' + st.erro);
      else await dizer(resumoFalado(st.cot));
    } else if (r.acao === 'escolher' && st.cot) {
      const i = st.cot.pacotes.findIndex((p) => p.nome.toLowerCase().startsWith(String(r.pacote || '').toLowerCase().slice(0, 4)));
      if (i >= 0) { st.ui.pac = i; st.ui.trocar = ''; render(); document.getElementById('detalhe')?.scrollIntoView({ behavior: 'smooth' }); await dizer(falaPacote(st.cot, i)); }
      else await dizer(r.fala);
    } else await dizer(r.fala);
    if (cv.aberto) ouvir();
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
      try { const r = await R.api('ping', {}, 30000); st.ajustes.status = `<span class="dot ok"></span>Conectado. Gemini ${r.apis.gemini ? 'ok' : 'SEM CHAVE'} · SerpApi ${r.apis.serpapi ? 'ok' : 'SEM CHAVE'}.`; if (st.cot && st.cot.exemplo) { st.cot = null; } }
      catch (x) { st.ajustes.status = '<span class="dot err"></span>' + esc(x.message); }
      render();
    } else if (f.id === 'fPadrao') {
      R.saveCfg({ origem: document.getElementById('pOrigem').value.trim() || 'São Paulo', pessoas: Math.max(1, num(document.getElementById('pPessoas').value) || 2), flex: document.getElementById('pFlex').checked });
      R.toast('Padrões salvos', 'ok');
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
  rota();
})();
