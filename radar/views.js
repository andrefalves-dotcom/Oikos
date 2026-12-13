/* Radar de viagem — telas (HTML gerado a partir dos dados; tudo que vem de fora passa por R.esc) */
(() => {
  const { esc, brl, num, data, dur, hora, httpsOnly } = R;
  const V = (window.V = {});

  const ICON = {
    mic: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    talk: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h2M8 8v8M12 5v14M16 8v8M20 11v2"/></svg>',
    plane: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 13.5 21 6l-4.5 14-4.5-5.5z"/><path d="M12 14.5 21 6"/></svg>',
    bed: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.6"/></svg>',
    car: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M4 17v-4l2-5h12l2 5v4"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/></svg>',
    shield: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    bag: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7" width="16" height="13" rx="2.5"/><path d="M9 7V5a3 3 0 0 1 6 0v2M4 12h16"/></svg>',
  };
  V.ICON = ICON;

  const ARTE = `<svg class="art" viewBox="0 0 600 440" role="img" aria-label="Avião cruzando o céu do entardecer sobre o mar">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".62" stop-color="#ffc98a"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b7f86"/><stop offset="1" stop-color="#0b4f5c"/></linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset="1" stop-color="#ffb547"/></linearGradient>
    <clipPath id="c"><rect width="600" height="440" rx="24"/></clipPath></defs>
    <g clip-path="url(#c)"><rect width="600" height="440" fill="url(#sky)"/><circle cx="400" cy="262" r="92" fill="url(#glow)"/>
    <path d="M0 210 Q90 196 160 214 T330 206 T470 216 T600 204 V270 H0Z" fill="#f59f7c" opacity=".55"/><path d="M0 236 Q120 222 240 236 T600 230 V280 H0Z" fill="#e98a72" opacity=".6"/>
    <rect y="262" width="600" height="178" fill="url(#sea)"/><g fill="#ffe2a8" opacity=".75"><rect x="352" y="276" width="96" height="4" rx="2"/><rect x="368" y="292" width="64" height="4" rx="2"/><rect x="380" y="308" width="40" height="3" rx="1.5"/></g>
    <g fill="#fff" opacity=".9"><path d="M60 92c8-18 34-20 44-6 14-8 34 0 34 16H48c0-6 4-10 12-10z"/><path d="M470 60c6-12 24-13 31-4 10-5 23 0 23 11h-62c0-4 3-7 8-7z" opacity=".8"/></g>
    <path d="M70 170 C170 150 250 120 330 112" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round" opacity=".85"/>
    <g transform="translate(338 104) rotate(-14)"><path d="M-50 0 Q-50 -9 -38 -9 H38 Q54 -9 60 0 Q54 9 38 9 H-38 Q-50 9 -50 0Z" fill="#fff"/><path d="M-38 3 H48 Q54 6 52 9 H-38Z" fill="#d7e7ea"/><path d="M-6 -6 L-26 -38 H-14 L18 -6Z" fill="#ff5d4a"/><path d="M-6 6 L-20 30 H-10 L16 6Z" fill="#e2453a"/><path d="M-44 -4 L-54 -26 H-46 L-32 -6Z" fill="#ff5d4a"/><g fill="#0b4f5c"><circle cx="0" cy="-2" r="2.4"/><circle cx="10" cy="-2" r="2.4"/><circle cx="20" cy="-2" r="2.4"/><circle cx="30" cy="-2" r="2.4"/></g></g>
    <path d="M-10 440 Q40 360 150 352 Q230 350 260 440Z" fill="#f2d3a2"/><path d="M-10 440 Q40 372 150 366 Q210 366 236 440Z" fill="#e6bd84"/>
    <g fill="none" stroke="#3b2a1e" stroke-width="7" stroke-linecap="round"><path d="M112 362 Q104 300 122 236"/><path d="M168 362 Q176 316 162 270"/></g>
    <g fill="#0f5e55"><path d="M122 236 q-40 -8 -62 14 q34 -6 62 -14z"/><path d="M122 236 q36 -22 70 -6 q-38 -2 -70 6z"/><path d="M122 236 q-18 -34 -50 -34 q28 12 50 34z"/><path d="M122 236 q14 -36 46 -40 q-26 16 -46 40z"/><path d="M162 270 q-34 -4 -52 14 q28 -6 52 -14z"/><path d="M162 270 q30 -18 58 -4 q-32 -2 -58 4z"/><path d="M162 270 q12 -30 40 -32 q-22 14 -40 32z"/></g></g></svg>`;

  const EXEMPLOS = [
    'Floripa de 08/01 a 15/01 saindo de Cumbica, 2 pessoas, uns 6 a 7 mil sem contar alimentação. Ida cedo ou tarde da noite, volta no fim da tarde, nunca depois das 22h',
    'Uma semana em Porto de Galinhas em fevereiro, casal, até R$ 9 mil',
    '5 dias em Buenos Aires em março, 2 adultos, hotel em Palermo',
    'Praia no Nordeste em fevereiro, uma semana, casal, até R$ 8 mil',
    'Floripa ou Porto de Galinhas de 08/01 a 15/01, 2 pessoas, até 7 mil?',
  ];

  /* ---------- Viajar ---------- */
  V.hero = (st) => `
  <section class="hero ${st.cot && !st.cot.exemplo ? 'compacto' : ''}"><div class="wrap">
    <div>
      <h1>Para onde vamos?</h1>
      <p class="lead">Diga destino, datas, quantas pessoas, quanto quer gastar e o horário que prefere voar. O Radar busca voos e hotéis com preço real e monta três pacotes: Econômico, Ideal e Luxo. Sem destino certo? Peça "praia em janeiro até 7 mil". Em dúvida entre dois? "Floripa ou Porto de Galinhas?"</p>
      ${R.conectado() ? '' : '<a class="setup" href="#/configurar"><b>Falta conectar o app.</b> Configure em uns 15 minutos, com o passo a passo →</a>'}
      <form class="box" id="fBusca">
        <label for="q" class="hide">Seu pedido de viagem</label>
        <textarea id="q" placeholder="Ex.: Floripa de 08/01 a 15/01 saindo de Cumbica, 2 pessoas, uns 6 a 7 mil sem alimentação">${esc(st.rascunho || '')}</textarea>
        <div class="row">
          <span class="meta">Saindo de ${esc(R.cfg().origem)} · ${num(R.cfg().pessoas)} pessoas, se você não disser</span>
          <button type="button" class="mic" id="btnMic" aria-label="Ditar o pedido" title="Ditar">${ICON.mic}</button>
          <button type="button" class="mic" id="btnConversa" aria-label="Conversar por voz" title="Conversar por voz">${ICON.talk}</button>
          <button class="btn pri" id="btnCotar" type="submit">Cotar viagem</button>
        </div>
      </form>
      <div class="chips" id="chips">${[...new Set(R.get('recentes', []).slice(0, 2).concat(EXEMPLOS))].slice(0, 4).map((t) => `<button type="button" class="chip" data-q="${esc(t)}">${esc(t.length > 90 ? t.slice(0, 88) + '…' : t)}</button>`).join('')}</div>
    </div>
    ${ARTE}
  </div></section>`;

  V.carregando = (passo) => {
    const P = ['Entendendo o pedido', 'Buscando voos', 'Buscando hotéis', 'Montando pacotes'];
    return `<div class="status"><div class="spin" aria-hidden="true"></div><strong>Montando sua cotação…</strong><div class="steps">${P.map((p, i) => `<span class="step ${i < passo ? 'done' : i === passo ? 'now' : ''}">${p}</span>`).join('')}</div></div>`;
  };

  const barra = (partes, total) => `<div class="bar">${R.PARTES.filter(([k]) => num(partes[k]) > 0).map(([k, n, c]) => `<span style="width:${(num(partes[k]) / total * 100).toFixed(1)}%;background:${c}" title="${n}"></span>`).join('')}</div>`;
  const legenda = (partes) => `<div class="leg">${R.PARTES.filter(([k]) => num(partes[k]) > 0).map(([k, n, c]) => `<div><i style="background:${c}"></i>${n}<b>${brl(partes[k])}</b></div>`).join('')}</div>`;

  const resumoVoo = (o) => {
    if (!o) return 'Sem voo (trajeto por terra)';
    const t = (l) => l ? `${esc(l.de)} ${hora(l.saida)}${l.escalas ? ' · ' + l.escalas + ' parada' : ''}` : '';
    return `Ida ${t(o.ida)}${o.volta ? ' · Volta ' + t(o.volta) : ''}`;
  };

  V.pacCard = (cot, i, sel) => {
    const p = R.pacoteAtual(cot, i);
    const orc = R.orc(cot);
    const h = p.hotel;
    const pct = orc.max ? Math.min(p.noOrcamento / orc.max * 100, 100) : 0;
    const fol = p.folga === null ? '' : p.folga >= 0 ? `<span class="fol">Sobram ${brl(p.folga)} do orçamento</span>` : `<span class="fol neg">Passa ${brl(-p.folga)} do orçamento</span>`;
    return `<button class="pac ${sel ? 'on' : ''}" data-act="pac" data-i="${i}" aria-pressed="${sel}">
      <span class="nome">${esc(p.nome)}${p.alterado ? ' · personalizado' : ''}</span>
      <span class="total">${brl(orc.inclui_alimentacao ? p.total : p.noOrcamento)}</span>
      <span class="small muted">${orc.inclui_alimentacao ? 'Viagem completa' : 'Sem alimentação · com ela, ' + brl(p.total)} · ${R.parcela(orc.inclui_alimentacao ? p.total : p.noOrcamento)}</span>
      ${orc.max ? `<div class="orc"><div class="track"><div class="fill ${p.folga < 0 ? 'over' : ''}" style="width:${pct.toFixed(0)}%"></div></div></div>` : ''}
      ${fol}
      <span class="linha"><span class="ic">${ICON.plane}</span><span>${resumoVoo(p.voo)}${p.voo ? '<br><b>' + brl(p.voo.preco + num(p.voo.bagagem)) + '</b>' + (num(p.voo.bagagem) ? ' <span class="muted">com mala</span>' : '') : ''}</span></span>
      ${h ? `<span class="linha">${httpsOnly(h.foto) ? `<img src="${esc(h.foto)}" alt="" loading="lazy">` : `<span class="ic">${ICON.bed}</span>`}<span><b>${esc(h.nome)}</b><br>${h.estrelas ? h.estrelas + '★ · ' : ''}${h.nota ? 'nota ' + String(h.nota).replace('.', ',') + ' · ' : ''}${brl(h.total)}${R.perto(cot, h) ? '<br><span class="muted">a ' + esc(R.perto(cot, h).txt) + '</span>' : ''}</span></span>` : ''}
      ${p.aviso ? `<span class="small" style="color:var(--coral-ink)">${esc(p.aviso)}</span>` : ''}
      <span class="small muted">${esc(p.descricao)}</span>
    </button>`;
  };

  V.leg = (l, rot) => !l ? '' : `
    <div class="seg"><b style="color:var(--ink)">${rot} · ${esc(data(l.saida, { weekday: 'short', day: 'numeric', month: 'short' }))}</b></div>
    <div class="route">${esc(l.de)} ${hora(l.saida)}<i></i>${esc(l.para)} ${hora(l.chegada)}</div>
    <div class="seg">${esc(l.cia)} · ${l.escalas ? l.escalas + ' parada' + (l.escalas > 1 ? 's' : '') + ' (' + l.conexoes.map((c) => esc(c.aeroporto) + ' ' + dur(c.duracao)).join(', ') + ')' : 'direto'} · ${dur(l.duracao)}${l.segmentos[0] && l.segmentos[0].voo ? ' · ' + esc(l.segmentos.map((s) => s.voo).join(' / ')) : ''}</div>
    ${l.motivo ? `<div class="pill c">${esc(l.motivo)}</div>` : ''}`;

  V.vooCard = (cot, o, opts = {}) => `
    <div class="card ${opts.sel ? 'sel' : ''}">
      ${V.leg(o.ida, 'Ida')}${o.volta ? '<hr style="border:0;border-top:1px dashed var(--line);margin:4px 0;width:100%">' + V.leg(o.volta, 'Volta') : ''}
      <div class="price">${brl(o.preco)} <small>${cot.voos.modo === 'trechos' ? 'ida + volta, total para ' + (cot.plano.adultos + cot.plano.criancas) + ' pessoas' : 'ida e volta, total do grupo'}</small></div>
      ${num(o.bagagem) ? `<div class="k">+ ${brl(o.bagagem)} de mala despachada (1 por pessoa, ida e volta · estimativa). Mala de mão já incluída.</div>` : (cot.voos.mala && cot.voos.mala.despachar === false ? '<div class="k">Só mala de mão (incluída no preço).</div>' : '')}
      ${o.pen > 0.3 ? '<span class="pill c">Fora do horário preferido</span>' : o.pen === 0 ? '<span class="pill">No horário que você pediu</span>' : ''}
      ${opts.trocar ? `<div class="foot"><button class="btn sm ${opts.sel ? '' : 'sea'}" data-act="usarVoo" data-id="${esc(o.id)}" ${opts.sel ? 'disabled' : ''}>${opts.sel ? 'No pacote' : 'Usar este voo'}</button></div>` : ''}
    </div>`;

  const linkHotel = (cot, h) => {
    const p = cot.plano;
    const pax = p.adultos + p.criancas;
    const ls = [];
    if (httpsOnly(h.link)) ls.push(['Site do hotel', h.link]);
    (h.fontes || []).forEach((f) => { if (httpsOnly(f.link)) ls.push([f.fonte + (f.diaria ? ' · ' + brl(f.diaria) : ''), f.link]); });
    ls.push(['Booking', `https://www.booking.com/searchresults.pt-br.html?ss=${encodeURIComponent(h.nome + ', ' + p.destino.cidade)}&checkin=${p.ida}&checkout=${p.volta}&group_adults=${p.adultos}&no_rooms=1`]);
    ls.push(['Mapa', h.lat ? `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.nome + ', ' + p.destino.cidade)}`]);
    return ls.slice(0, 5).map(([t, u]) => `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('');
  };

  V.hotelCard = (cot, h, opts = {}) => `
    <div class="card ${opts.sel ? 'sel' : ''}">
      ${httpsOnly(h.foto) ? `<img class="hfoto" src="${esc(h.foto)}" alt="" loading="lazy">` : ''}
      <span class="pill">${esc(h.tipo || 'Hospedagem')}${h.estrelas ? ' · ' + h.estrelas + '★' : ''}</span>
      <h4>${esc(h.nome)}</h4>
      ${h.nota ? `<div class="k">Nota ${String(h.nota).replace('.', ',')} · ${num(h.avaliacoes).toLocaleString('pt-BR')} avaliações</div>` : ''}
      <div class="price">${brl(h.total)} <small>${cot.plano.noites} noites · ${brl(h.diaria)}/noite</small></div>
      ${R.perto(cot, h) ? `<div class="k">A ${esc(R.perto(cot, h).txt)} (em linha reta)</div>` : ''}
      ${h.comodidades && h.comodidades.length ? `<div class="k">${h.comodidades.slice(0, 5).map(esc).join(' · ')}</div>` : ''}
      <div class="foot">${opts.trocar ? `<button class="btn sm ${opts.sel ? '' : 'sea'}" data-act="usarHotel" data-id="${esc(h.id)}" ${opts.sel ? 'disabled' : ''}>${opts.sel ? 'No pacote' : 'Usar este hotel'}</button>` : linkHotel(cot, h)}</div>
    </div>`;

  const yymmdd = (s) => String(s || '').slice(2, 10).replace(/-/g, '');

  V.detalhe = (cot, i, ui) => {
    const p = R.pacoteAtual(cot, i);
    const pl = cot.plano;
    const orc = R.orc(cot);
    const de = (p.voo && p.voo.ida && p.voo.ida.de) || (pl.origem.aeroportos || '').split(',')[0];
    const para = (p.voo && p.voo.ida && p.voo.ida.para) || (pl.destino.aeroportos || '').split(',')[0];
    const pax = pl.adultos + pl.criancas;
    const linksVoo = [
      ['Google Voos', httpsOnly(cot.voos.url) || `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${de} to ${para} on ${pl.ida} through ${pl.volta}`)}&hl=pt-BR&curr=BRL`],
      ...(cot.voos.modo === 'trechos' && httpsOnly(cot.voos.urlVolta) ? [['Volta no Google Voos', cot.voos.urlVolta]] : []),
      ['Skyscanner', `https://www.skyscanner.com.br/transporte/passagens-aereas/${String(de).toLowerCase()}/${String(para).toLowerCase()}/${yymmdd(pl.ida)}/${yymmdd(pl.volta)}/?adultsv2=${pl.adultos}`],
      ['Kayak', `https://www.kayak.com.br/flights/${de}-${para}/${pl.ida}/${pl.volta}/${pl.adultos}adults`],
    ];
    const opsVoo = (cot.voos.opcoes || []).slice().sort((a, b) => a.preco * (1 + a.pen) - b.preco * (1 + b.pen)).slice(0, 12);
    const opsHotel = (cot.hoteis.lista || []).slice().sort((a, b) => a.total - b.total);
    return `<div class="det" id="detalhe">
      <header style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start">
        <div><h3>Pacote ${esc(p.nome)}</h3><p class="muted small" style="margin:4px 0 0">${esc(p.descricao)}</p></div>
        <div class="links">
          <button class="btn sm sea" data-act="salvar">Salvar</button>
          <button class="btn sm" data-act="whatsapp">WhatsApp</button>
          <button class="btn sm" data-act="compartilhar">Compartilhar</button>
          <button class="btn sm" data-act="oikos">Guardar no Oikos</button>
          <button class="btn sm" data-act="falarPacote">Ouvir</button>
          ${p.alterado ? '<button class="btn sm" data-act="desfazer">Desfazer trocas</button>' : ''}
        </div>
      </header>
      <div style="margin-top:16px">${barra(p.partes, p.total)}</div>
      <div style="margin-top:10px">${legenda(p.partes)}</div>
      <p class="small" style="margin:10px 0 0"><b>${brl(p.total)}</b> · ${R.parcela(p.total)} <span class="muted">(se o site parcelar sem juros)</span></p>
      <p class="small muted" style="margin:10px 0 0">Voo e hotel com preço real do Google Voos e do Google Hotéis na hora da busca. Mala despachada, alimentação, transporte local, passeios e outros são estimativas${orc.inclui_alimentacao ? '' : '; a alimentação fica fora da conta do seu orçamento'}.</p>
      <div class="cols">
        <section>
          <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h4 style="font-size:18px">Voos</h4>${p.voo && opsVoo.length > 1 ? `<button class="btn sm" data-act="trocar" data-o="voo">${ui.trocar === 'voo' ? 'Fechar' : 'Trocar voo'}</button>` : ''}</header>
          ${p.voo ? V.vooCard(cot, p.voo) : `<div class="note">${esc(cot.voos.erro || 'Sem voo neste pacote.')}</div>`}
          <div class="links" style="margin-top:10px">${linksVoo.map(([t, u]) => `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</div>
        </section>
        <section>
          <header style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><h4 style="font-size:18px">Hospedagem</h4>${opsHotel.length > 1 ? `<button class="btn sm" data-act="trocar" data-o="hotel">${ui.trocar === 'hotel' ? 'Fechar' : 'Trocar hotel'}</button>` : ''}</header>
          ${p.hotel ? V.hotelCard(cot, p.hotel) : ''}
        </section>
      </div>
      ${ui.trocar === 'voo' ? `<div class="sec"><header><h3 style="font-size:20px">Outras combinações de voo</h3><span class="small muted">Diretos primeiro; conexão só quando compensa muito</span></header><div class="grid troca">${opsVoo.map((o) => V.vooCard(cot, o, { trocar: true, sel: o.id === p.vooId })).join('')}</div></div>` : ''}
      ${ui.trocar === 'hotel' ? `<div class="sec"><header><h3 style="font-size:20px">Outros hotéis</h3><span class="small muted">Do mais barato ao mais caro</span></header><div class="grid troca">${opsHotel.map((h) => V.hotelCard(cot, h, { trocar: true, sel: h.id === p.hotelId })).join('')}</div></div>` : ''}
    </div>`;
  };

  V.resultado = (cot, ui) => {
    const pl = cot.plano;
    const orc = R.orc(cot);
    const sel = ui.pac || 0;
    const pax = pl.adultos + pl.criancas;
    const g = (s) => encodeURIComponent(s);
    const aero = (pl.destino.aeroportos || '').split(',')[0].trim();
    return `<div class="res"><div class="wrap">
      ${cot.exemplo ? '<div class="note"><b>Exemplo</b> para mostrar como fica. Os valores são fictícios. Conecte o backend em <a href="#/ajustes">Ajustes</a> para cotar de verdade.</div>' : ''}
      <section class="sum">
        <div>
          <h2>${esc(pl.destino.cidade)}${pl.destino.estado_ou_regiao ? ', ' + esc(pl.destino.estado_ou_regiao) : pl.destino.pais ? ', ' + esc(pl.destino.pais) : ''}</h2>
          <div class="meta">${esc(data(pl.ida, { weekday: 'short', day: 'numeric', month: 'short' }))} a ${esc(data(pl.volta, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${pl.noites} noites · ${pl.adultos} adulto${pl.adultos > 1 ? 's' : ''}${pl.criancas ? ' e ' + pl.criancas + ' criança' + (pl.criancas > 1 ? 's' : '') : ''} · saindo de ${esc(pl.origem.cidade)}${pl.origem.preferido ? ' (' + esc(pl.origem.preferido) + ')' : ''}</div>
          ${orc.max ? `<div class="meta">Orçamento: ${orc.min && orc.min !== orc.max ? brl(orc.min) + ' a ' : 'até '}${brl(orc.max)}${orc.inclui_alimentacao ? '' : ', sem alimentação'}</div>` : ''}
          <p>${esc(pl.destino.resumo || '')}</p>
          ${pl.premissas ? `<p class="small muted">Considerei: ${esc(pl.premissas)}</p>` : ''}
        </div>
        <button class="btn" data-act="falarResumo">Ouvir resumo</button>
      </section>
      ${(cot.avisos || []).map((a) => `<div class="note">${esc(a)}</div>`).join('')}
      ${cot.voos && cot.voos.erro && !(cot.voos.opcoes || []).length ? `<div class="note">${esc(cot.voos.erro)}</div>` : ''}
      ${cot.hoteis && cot.hoteis.erro && !(cot.hoteis.lista || []).length ? `<div class="alert">${esc(cot.hoteis.erro)}</div>` : ''}

      ${cot.etapas && cot.etapas.pacotes !== 'ok' ? V.etapas(cot) : ''}
      ${(cot.pacotes || []).length ? `<section class="sec"><header><h3>Pacotes</h3><span class="small muted">Toque num pacote para ver os detalhes</span></header>
        <div class="pacs">${cot.pacotes.map((_, i) => V.pacCard(cot, i, i === sel)).join('')}</div></section>
        ${V.detalhe(cot, sel, ui)}` : ''}

      ${V.flex(cot)}
      ${V.mapa(cot)}

      <section class="sec"><header><h3>Tempo</h3><span class="small muted" id="wxFonte"></span></header><div class="wx" id="wx"><span class="muted small">Carregando previsão…</span></div>${pl.clima_tipico ? `<div class="note"><b>Costuma ser assim:</b> ${esc(pl.clima_tipico)}</div>` : ''}</section>

      ${cot.cambio ? `<section class="sec"><header><h3>Câmbio</h3><span class="small muted">${esc(cot.cambio.fonte)} · ${esc(cot.cambio.atualizado || '')}</span></header><div class="fx">
        <div class="card"><span class="k">R$ 1 vale</span><span class="big">${num(cot.cambio.porReal).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${esc(cot.cambio.moeda)}</span></div>
        <div class="card"><span class="k">1 ${esc(cot.cambio.moeda)} custa</span><span class="big">${num(cot.cambio.emReais).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 4 })}</span></div>
        ${cot.cambio.usd ? `<div class="card"><span class="k">Dólar · Euro</span><span class="big">${brl2(cot.cambio.usd)} · ${brl2(cot.cambio.eur)}</span></div>` : ''}
      </div></section>` : ''}

      ${(pl.passeios || []).length ? `<section class="sec"><header><h3>Passeios</h3><div class="links"><a class="lk" target="_blank" rel="noopener" href="https://www.getyourguide.com.br/s/?q=${g(pl.destino.cidade)}">Mais no GetYourGuide</a></div></header><div class="grid">${pl.passeios.map((x) => `<div class="card">
        <span class="pill">${esc(x.tipo)}</span><h4>${esc(x.nome)}</h4><div class="k">${esc(x.duracao)}</div>
        <div class="price">${num(x.preco) ? brl(x.preco) + ' <small>por pessoa · estimativa</small>' : 'Grátis'}</div>${x.dica ? `<p class="small" style="margin:0">${esc(x.dica)}</p>` : ''}
        <div class="foot"><a class="lk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${g(x.nome + ', ' + pl.destino.cidade)}">Mapa</a><a class="lk" target="_blank" rel="noopener" href="https://www.getyourguide.com.br/s/?q=${g(x.nome + ' ' + pl.destino.cidade)}">Reservar</a></div></div>`).join('')}</div></section>` : ''}

      ${(pl.roteiro || []).length ? `<section class="sec"><header><h3>Roteiro sugerido</h3></header><div class="plan">${pl.roteiro.map((r) => `<div class="dia"><b>${esc(r.dia)}</b><span>${esc(r.plano)}</span></div>`).join('')}</div></section>` : ''}

      <section class="sec"><header><h3>Carro e seguro-viagem</h3></header><div class="grid">
        <div class="card"><span class="pill">${ICON.car}</span><h4>Aluguel de carro</h4><p class="small" style="margin:0">${esc((pl.carro && pl.carro.motivo) || (pl.carro && pl.carro.recomendado ? 'Vale a pena neste destino.' : 'Opcional neste destino.'))}</p>
          <div class="foot"><a class="lk pri" target="_blank" rel="noopener" href="https://www.kayak.com.br/cars/${esc(aero || g(pl.destino.cidade))}/${pl.ida}/${pl.volta}">Kayak</a><a class="lk" target="_blank" rel="noopener" href="https://www.rentcars.com/pt-br/">Rentcars</a><a class="lk" target="_blank" rel="noopener" href="https://www.google.com/search?q=${g('aluguel de carro ' + pl.destino.cidade + ' ' + data(pl.ida) + ' a ' + data(pl.volta))}">Google</a></div></div>
        <div class="card"><span class="pill ${pl.seguro && pl.seguro.obrigatorio ? 'c' : ''}">${ICON.shield}</span><h4>Seguro-viagem${pl.seguro && pl.seguro.obrigatorio ? ' · obrigatório' : ''}</h4><p class="small" style="margin:0">${esc((pl.seguro && pl.seguro.texto) || 'Recomendado, principalmente para cobrir atrasos e extravio de bagagem.')}</p>
          <div class="foot"><a class="lk pri" target="_blank" rel="noopener" href="https://www.segurospromo.com.br/">Seguros Promo</a><a class="lk" target="_blank" rel="noopener" href="https://www.google.com/search?q=${g('seguro viagem ' + pl.destino.cidade + ' ' + pax + ' pessoas')}">Comparar no Google</a></div></div>
      </div></section>

      ${V.checklist(cot)}
      ${(pl.dicas || []).length ? `<section class="sec"><header><h3>Antes de ir</h3></header><div class="tips">${pl.dicas.map((t) => `<div class="tip"><strong>${esc(t.titulo)}</strong>${esc(t.texto)}</div>`).join('')}</div></section>` : ''}

      ${cot.exemplo || (cot.etapas && cot.etapas.pacotes !== 'ok') ? '' : `<section class="refine"><h3>Ajustar esta cotação</h3><form id="fAjuste"><label for="qAjuste" class="hide">Ajuste</label><input id="qAjuste" placeholder="Ex.: hotel mais perto da praia, mesma faixa de preço"><button class="btn pri">Ajustar</button></form>
        <div class="chips">${['Só hotéis com café da manhã', 'Hotel pé na areia', 'Volta um dia depois', 'Corte 10% do total', 'Somos 3 pessoas'].map((t) => `<button type="button" class="chip" data-ajuste="${esc(t)}">${esc(t)}</button>`).join('')}</div></section>`}
    </div></div>`;
  };
  V.etapas = (cot) => {
    const e = cot.etapas || {};
    const st = (k, rot, ok) => `<span class="step ${e[k] === 'ok' ? 'done' : e[k] === 'erro' ? 'err' : e[k] === 'esperando' ? '' : 'now'}">${e[k] === 'ok' ? ok : e[k] === 'erro' ? rot + ': falhou' : rot + '…'}</span>`;
    const nv = cot.voos ? (cot.voos.opcoes || []).length : 0, nh = cot.hoteis ? (cot.hoteis.lista || []).length : 0;
    return `<div class="status"><div class="spin" aria-hidden="true"></div><strong>Roteiro pronto. Buscando preços reais…</strong><div class="steps">
      ${st('voos', 'Buscando voos', nv + ' combinações de voo')}${st('hoteis', 'Buscando hotéis', nh + ' hotéis')}${st('pacotes', 'Montando pacotes', 'Pacotes prontos')}</div>
      <span class="small">Enquanto isso, veja o roteiro, o mapa e o tempo aqui embaixo.</span></div>`;
  };

  V.mapa = (cot) => {
    const pl = cot.plano;
    const temH = (cot.hoteis && cot.hoteis.lista || []).some((h) => num(h.lat));
    if (!temH && !(pl.pontos || []).some((p) => num(p.lat))) return '';
    return `<section class="sec"><header><h3>Onde ficam</h3><span class="small muted">Distâncias em linha reta</span></header>
      <div class="mapa" id="mapa" role="img" aria-label="Mapa com hotéis, praias e passeios"></div>
      <div class="leg" style="margin-top:8px"><div><i style="background:#ff5d4a;border-radius:50%"></i>Hotéis dos pacotes</div><div><i style="background:#1b7f86;border-radius:50%"></i>Outros hotéis</div><div><i style="background:#ffb547;border-radius:50%"></i>Praias e bairros</div><div><i style="background:#9a8ac2;border-radius:50%"></i>Passeios</div></div>
    </section>`;
  };

  V.checklist = (cot) => {
    const itens = (cot.plano.checklist || []).filter((x) => x && x.item);
    if (!itens.length) return '';
    const marc = (R.get('checks', {})[R.chaveCot(cot)]) || {};
    const grupos = [...new Set(itens.map((x) => x.grupo || 'Outros'))];
    const feitos = itens.filter((_, i) => marc[i]).length;
    return `<section class="sec"><header><h3>Checklist da viagem</h3><span class="small muted">${feitos} de ${itens.length} feitos · fica salvo neste aparelho</span></header>
      <div class="orc" style="margin-bottom:14px"><div class="track"><div class="fill" style="width:${(feitos / itens.length * 100).toFixed(0)}%"></div></div></div>
      <div class="tips">${grupos.map((g) => `<div><strong style="display:block;margin-bottom:6px">${esc(g)}</strong>${itens.map((x, i) => (x.grupo || 'Outros') !== g ? '' : `<label class="ck"><input type="checkbox" data-act="check" data-i="${i}" ${marc[i] ? 'checked' : ''}><span>${esc(x.item)}</span></label>`).join('')}</div>`).join('')}</div>
    </section>`;
  };

  V.flex = (cot) => {
    const f = cot.flex, pl = cot.plano;
    if (!f || !(f.dias || []).length) return '';
    const max = Math.max(...f.dias.map((d) => d.preco)), min = Math.min(...f.dias.map((d) => d.preco));
    const msg = f.base && f.economia >= Math.max(150, f.base * 0.08)
      ? `Saindo em <b>${esc(data(f.melhor.ida, { weekday: 'short', day: 'numeric', month: 'short' }))}</b> (volta ${esc(data(f.melhor.volta, { weekday: 'short', day: 'numeric', month: 'short' }))}) os voos ficam cerca de <b>${brl(f.economia)}</b> mais baratos.`
      : 'As suas datas já estão entre as mais em conta da semana.';
    return `<section class="sec"><header><h3>Datas flexíveis</h3><span class="small muted">Ida e volta com as mesmas ${num(pl.noites)} noites${f.soDiretos ? ', só voos diretos' : ''} · Google Voos</span></header>
      <div class="note">${msg}</div>
      <div class="flex">${f.dias.map((d) => `<div class="fd${d.ida === pl.ida ? ' atual' : ''}${d.preco === min ? ' min' : ''}">
        <span class="small">${esc(data(d.ida, { weekday: 'short', day: 'numeric' }))}</span>
        <div class="fb"><i style="height:${Math.max(12, d.preco / max * 100).toFixed(0)}%"></i></div>
        <b>${brl(d.preco)}</b>${d.ida === pl.ida ? '<span class="small">suas datas</span>' : d.preco === min ? '<span class="small">menor</span>' : ''}
        ${d.ida !== pl.ida ? `<button class="btn sm" data-ajuste="${esc('Mude a ida para ' + d.ida + ' e a volta para ' + d.volta)}">Cotar</button>` : ''}</div>`).join('')}</div>
    </section>`;
  };
  const brl2 = (n) => num(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });

  /* ---------- tempo ---------- */
  const WX = {
    sol: '<svg width="36" height="36" viewBox="0 0 40 40"><circle cx="20" cy="20" r="8" fill="#ffb547"/><g stroke="#ffb547" stroke-width="2.5" stroke-linecap="round"><path d="M20 4v5M20 31v5M4 20h5M31 20h5M8.7 8.7l3.5 3.5M27.8 27.8l3.5 3.5M8.7 31.3l3.5-3.5M27.8 12.2l3.5-3.5"/></g></svg>',
    parcial: '<svg width="36" height="36" viewBox="0 0 40 40"><circle cx="15" cy="15" r="7" fill="#ffb547"/><path d="M13 31h17a6 6 0 0 0 0-12 8 8 0 0 0-15 2 5 5 0 0 0-2 10z" fill="#cfdde0"/></svg>',
    nuvem: '<svg width="36" height="36" viewBox="0 0 40 40"><path d="M10 30h20a7 7 0 0 0 0-14 9 9 0 0 0-17 3 5.5 5.5 0 0 0-3 11z" fill="#b9cbcf"/></svg>',
    chuva: '<svg width="36" height="36" viewBox="0 0 40 40"><path d="M10 24h20a7 7 0 0 0 0-14 9 9 0 0 0-17 3 5.5 5.5 0 0 0-3 11z" fill="#9fb4ba"/><g stroke="#1b7f9a" stroke-width="2.5" stroke-linecap="round"><path d="M14 28l-2 5M21 28l-2 5M28 28l-2 5"/></g></svg>',
    neve: '<svg width="36" height="36" viewBox="0 0 40 40"><path d="M10 24h20a7 7 0 0 0 0-14 9 9 0 0 0-17 3 5.5 5.5 0 0 0-3 11z" fill="#c9d6da"/><g fill="#7fb6d6"><circle cx="14" cy="31" r="2"/><circle cx="21" cy="33" r="2"/><circle cx="28" cy="31" r="2"/></g></svg>',
  };
  const wmo = (c) => c <= 1 ? 'sol' : c === 2 ? 'parcial' : c <= 48 ? 'nuvem' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neve' : 'chuva';
  const WXN = { sol: 'Sol', parcial: 'Sol e nuvens', nuvem: 'Nublado', chuva: 'Chuva', neve: 'Neve' };
  V.dias = (dias) => dias.map((d) => `<div class="day"><div class="d">${esc(data(d.data, { weekday: 'short', day: 'numeric', month: 'numeric' }))}</div>${WX[wmo(d.codigo)]}<div class="t">${Math.round(d.max)}° <span>${Math.round(d.min)}°</span></div><div class="r">${d.prob !== null ? 'chuva ' + d.prob + '%' : d.mm > 0.5 ? d.mm.toFixed(0) + ' mm' : 'sem chuva'}</div><div class="d">${WXN[wmo(d.codigo)]}</div></div>`).join('');

  /* ---------- Salvas ---------- */
  V.salvas = (itens, marcadas) => {
    if (!itens.length) return `<div class="wrap res"><h2 style="font-size:32px">Cotações salvas</h2><div class="empty">${ICON.bag}<p>Nada salvo ainda. Na cotação, toque em <b>Salvar</b> no pacote que gostou.</p><a class="btn pri" href="#/viajar">Fazer uma cotação</a></div></div>`;
    const sel = itens.filter((x) => marcadas.includes(x.id));
    const max = Math.max(1, ...sel.map((x) => x.pacote.total));
    return `<div class="wrap res">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><h2 style="font-size:32px">Cotações salvas</h2><span class="small muted">Marque duas ou três para comparar</span></div>
      ${sel.length >= 2 ? `<section class="panel"><h3>Comparando</h3><div class="cmp">${sel.map((x) => `<div class="rowc"><div><b>${esc(x.destino)}</b><div class="small muted">${esc(x.pacote.nome)} · ${esc(data(x.ida))}–${esc(data(x.volta))}</div></div>
          <div class="bar" style="height:18px;width:${(x.pacote.total / max * 100).toFixed(1)}%">${R.PARTES.filter(([k]) => num(x.pacote.partes[k]) > 0).map(([k, n, c]) => `<span style="width:${(num(x.pacote.partes[k]) / x.pacote.total * 100).toFixed(1)}%;background:${c}" title="${n}: ${brl(x.pacote.partes[k])}"></span>`).join('')}</div>
          <div class="price" style="text-align:right">${brl(x.pacote.total)}</div></div>`).join('')}
          ${legenda({ voo: 1, hospedagem: 1, alimentacao: 1, transporte: 1, passeios: 1, outros: 1 }).replace(/<b>.*?<\/b>/g, '')}
          <div class="scroll"><table style="width:100%;border-collapse:collapse;font-size:15px;margin-top:8px"><thead><tr><th style="text-align:left;padding:6px">Item</th>${sel.map((x) => `<th style="text-align:right;padding:6px">${esc(new Set(sel.map((y) => y.destino)).size === 1 ? x.pacote.nome : x.destino + ' · ' + x.pacote.nome)}</th>`).join('')}</tr></thead><tbody>
          ${R.PARTES.map(([k, n]) => `<tr><td style="padding:6px;border-top:1px solid var(--line)">${n}</td>${sel.map((x) => `<td style="text-align:right;padding:6px;border-top:1px solid var(--line)">${brl(x.pacote.partes[k])}</td>`).join('')}</tr>`).join('')}
          <tr><td style="padding:6px;border-top:1px solid var(--line)">Hotel</td>${sel.map((x) => `<td style="text-align:right;padding:6px;border-top:1px solid var(--line)">${esc(x.hotelNome || '')}</td>`).join('')}</tr>
          </tbody></table></div></div></section>` : ''}
      <div class="list" style="margin-top:18px">${itens.map((x) => `<div class="item">
        <input type="checkbox" data-act="marcar" data-id="${esc(x.id)}" ${marcadas.includes(x.id) ? 'checked' : ''} aria-label="Comparar ${esc(x.destino)}">
        <div><h4>${esc(x.destino)} · ${esc(x.pacote.nome)}</h4><div class="small muted">${esc(data(x.ida))} a ${esc(data(x.volta))} · ${num(x.pessoas)} pessoas · ${esc(x.hotelNome || '')}</div>
          <div class="links" style="margin-top:8px"><button class="btn sm" data-act="abrirSalva" data-id="${esc(x.id)}">Abrir</button><button class="btn sm${x.alerta && x.alerta.ativo ? ' sea' : ''}" data-act="alerta" data-id="${esc(x.id)}">${x.alerta && x.alerta.ativo ? 'Alerta ligado' : 'Avisar se baixar'}</button><button class="btn sm" data-act="excluirSalva" data-id="${esc(x.id)}">Excluir</button></div>
          ${V.alertaInfo(x)}</div>
        <div class="tot">${brl(x.pacote.total)}</div></div>`).join('')}</div>
    </div>`;
  };

  V.alertaInfo = (x) => {
    const a = x.alerta;
    if (!a || !a.ativo) return '';
    const h = (a.historico || []).slice(-14);
    const mx = Math.max(num(a.base), ...h.map((y) => num(y.total))), mn = Math.min(num(a.base), ...h.map((y) => num(y.total)));
    const dif = num(a.ultimo) - num(a.base);
    return `<div class="small muted" style="margin-top:8px">${a.verificado ? `Último preço ${brl(a.ultimo)} (${dif === 0 ? 'igual ao salvo' : dif < 0 ? brl(-dif) + ' mais barato' : brl(dif) + ' mais caro'}) · menor visto ${brl(a.menor)} · conferido ${esc(new Date(a.verificado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }))}` : 'Alerta ligado: o preço é conferido todo dia às 9h.'}</div>
      ${h.length > 1 ? `<div class="spark" aria-label="Histórico do preço">${h.map((y) => `<i title="${brl(y.total)}" style="height:${mx === mn ? 50 : (20 + (num(y.total) - mn) / (mx - mn) * 80).toFixed(0)}%"></i>`).join('')}</div>` : ''}`;
  };

  /* ---------- Ajustes ---------- */
  V.ajustes = (st) => {
    const c = R.cfg();
    const voz = R.get('voz', { rate: 1.05, nome: '' });
    return `<div class="wrap res">
      <h2 style="font-size:32px">Ajustes</h2>
      <a class="setup light" href="#/configurar"><b>Configuração guiada</b> · passo a passo e diagnóstico das chaves →</a>
      <section class="panel"><h3>Conexão com o seu backend</h3>
        <p class="small muted">A URL do App da Web e a chave de acesso aparecem quando você instala o script na planilha (passo a passo no LEIA-ME).</p>
        <form class="form" id="fConexao">
          <label>URL do App da Web<input id="cUrl" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(c.url)}" autocomplete="off"></label>
          <label>Chave de acesso<input id="cKey" type="password" value="${esc(c.key)}" autocomplete="off"></label>
          <div class="links"><button class="btn sea">Salvar e testar</button><button type="button" class="btn" data-act="convite">Copiar link de convite</button></div>
          <p class="small" id="cStatus">${st.status || (R.conectado() ? '<span class="dot"></span>Conectado (toque em Salvar e testar para conferir)' : '<span class="dot err"></span>Não conectado')}</p>
        </form>
      </section>
      <section class="panel"><h3>Padrões das cotações</h3>
        <form class="form" id="fPadrao">
          <label>Cidade de saída<input id="pOrigem" value="${esc(c.origem)}"><span class="hint">Usada quando o pedido não diz de onde sai.</span></label>
          <label>Quantas pessoas<input id="pPessoas" type="number" min="1" max="9" value="${num(c.pessoas)}"></label>
          <label class="chk"><input id="pMala" type="checkbox" ${c.mala !== false ? 'checked' : ''}> Despachar 1 mala por pessoa<span class="hint">Soma a mala despachada no preço do voo. No pedido, "só mala de mão" muda isso para aquela cotação.</span></label>
          <label>Parcelas para simular<input id="pParcelas" type="number" min="1" max="24" value="${num(c.parcelas) || 10}"><span class="hint">Mostra "ou 10x de…" nos pacotes. É só a conta; juros dependem do site.</span></label>
          <label class="chk"><input id="pFlex" type="checkbox" ${c.flex !== false ? 'checked' : ''}> Comparar datas ±3 dias<span class="hint">Mostra se sair um pouco antes ou depois fica mais barato. Gasta 1 busca a mais por cotação.</span></label>
          <button class="btn sea">Salvar</button>
        </form>
      </section>
      <section class="panel"><h3>Voz</h3>
        <form class="form" id="fVoz">
          <label>Voz que fala com você<select id="vNome"><option value="">Padrão do aparelho</option>${(st.vozes || []).map((v) => `<option value="${esc(v.name)}" ${v.name === voz.nome ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
          <label>Velocidade<input id="vRate" type="range" min="0.8" max="1.4" step="0.05" value="${num(voz.rate) || 1.05}"></label>
          <div class="links"><button class="btn sea">Salvar</button><button type="button" class="btn" data-act="testarVoz">Ouvir teste</button></div>
          <p class="small muted">${'speechSynthesis' in window ? 'A fala usa as vozes do próprio aparelho, sem custo.' : 'Este navegador não fala em voz alta.'} ${R.temReconhecimento() ? 'O microfone funciona aqui.' : 'Este navegador não reconhece voz; use o microfone do teclado.'}</p>
        </form>
      </section>
      <section class="panel"><h3>Alertas de preço (ntfy)</h3>
        <p class="small muted">Nas cotações salvas, toque em <b>Avisar se baixar</b>. Todo dia às 9h o backend refaz a busca do voo e do hotel salvos e manda um aviso no ntfy quando o pacote fica pelo menos R$ 100 (ou 3%) mais barato. Cada alerta gasta 2 a 3 buscas por dia.</p>
        <form class="form" id="fNtfy">
          <label>Tópico do ntfy<input id="nTopic" value="${esc(c.ntfy || '')}" placeholder="radar-…" autocomplete="off"><span class="hint">Use um nome difícil de adivinhar (funciona como senha). Assine o mesmo tópico no app ntfy do celular.</span></label>
          <div class="links"><button class="btn sea">Salvar</button><button type="button" class="btn" data-act="sugerirTopico">Sugerir nome</button><button type="button" class="btn" data-act="testePush">Enviar teste</button></div>
        </form>
      </section>
      <section class="panel"><h3>Cota de buscas (SerpApi)</h3>
        <p class="small muted">Cada cotação usa de 3 a 6 buscas (voos, hotéis e datas flexíveis). Repetir a mesma cotação em até 6 horas não gasta cota.</p>
        <p id="cotaTxt">${esc(st.cota || '')}</p>
        <button class="btn" data-act="cota">Ver buscas restantes</button>
      </section>
    </div>`;
  };

  /* ---------- descobrir destinos ---------- */
  const INTERESSE = { praia: 'praia', natureza: 'natureza', museus: 'museus', historia: 'história', neve: 'neve', popular: 'destinos populares' };
  V.descobrir = (d) => {
    const c = d.criterios || {}, orc = d.orcamento || {};
    const pax = num(d.adultos) + num(d.criancas);
    return `<div class="res"><div class="wrap">
      <section class="sum"><div><h2>Para onde ir?</h2>
        <div class="meta">${esc(INTERESSE[c.interesse] || 'Destinos')}${c.regiao && c.regiao !== 'qualquer' ? ' · ' + esc(c.regiao) : ''}${c.mes ? ' · ' + esc(new Date(2027, num(c.mes) - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })) : ''} · saindo de ${esc(d.origem)} · ${pax} pessoa${pax > 1 ? 's' : ''}${orc.max ? ' · até ' + brl(orc.max) : ''}</div>
        <p>Preços reais do Google Explorar: voo de ida e volta para o grupo e hotel por noite. Toque em <b>Montar pacotes</b> para cotar o destino completo (Econômico, Ideal e Luxo).</p></div></section>
      ${(d.destinos || []).length ? `<div class="grid" style="margin-top:20px">${d.destinos.map((x, i) => `<div class="card dest">
        ${httpsOnly(x.foto) ? `<img class="hfoto" src="${esc(x.foto)}" alt="" loading="lazy">` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap">${x.cabe ? '<span class="pill">Cabe no orçamento</span>' : orc.max ? '<span class="pill c">Apertado</span>' : ''}${x.escalas === 0 ? '<span class="pill">Voo direto</span>' : ''}</div>
        <h4>${esc(x.nome)}${x.pais && !/brasil/i.test(x.pais) ? ', ' + esc(x.pais) : ''}</h4>
        <div class="k">${esc(data(x.ida, { weekday: 'short', day: 'numeric', month: 'short' }))} a ${esc(data(x.volta, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${num(x.noites)} noites</div>
        <div class="price">${brl(x.vooHotel)} <small>voo + hotel</small></div>
        <div class="k">Voo ${brl(x.voo)}${x.cia ? ' · ' + esc(x.cia) : ''} · ${x.escalas ? x.escalas + ' parada' : 'direto'}${x.duracao ? ' · ' + dur(x.duracao) : ''}<br>Hotel a partir de ${brl(x.hotelNoite)}/noite</div>
        <div class="foot"><button class="btn sm pri" data-act="montarDestino" data-i="${i}">Montar pacotes</button>${httpsOnly(x.link) ? `<a class="lk" href="${esc(x.link)}" target="_blank" rel="noopener">Google</a>` : ''}</div>
      </div>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">Comida, passeios e transporte ficam de fora desse valor; eles entram quando você monta os pacotes.</p>` : '<div class="note">O Google Explorar não trouxe destinos para esses critérios. Tente outro mês ou região.</div>'}
    </div></div>`;
  };

  /* ---------- comparar destinos ---------- */
  V.comparar = (cmp) => {
    const prontos = cmp.itens.filter((x) => x.cot && (x.cot.pacotes || []).length);
    const ideal = (x) => { const c = x.cot; const i = c.pacotes.findIndex((p) => p.tier === 'ideal'); return i >= 0 ? i : Math.min(1, c.pacotes.length - 1); };
    const maxT = Math.max(1, ...prontos.map((x) => R.pacoteAtual(x.cot, ideal(x)).total));
    return `<div class="res"><div class="wrap">
      <section class="sum"><div><h2>Comparando destinos</h2><div class="meta">${esc(cmp.pedido)}</div>
      <p>Cada destino foi cotado por completo, com voos e hotéis reais. Toque em <b>Ver detalhes</b> para abrir os pacotes de um deles.</p></div></section>
      ${prontos.length >= 2 ? `<section class="panel"><h3>Pacote Ideal de cada um</h3><div class="cmp">${prontos.map((x) => { const p = R.pacoteAtual(x.cot, ideal(x)); return `<div class="rowc"><div><b>${esc(x.cot.plano.destino.cidade)}</b><div class="small muted">${esc(p.nome)}${p.folga !== null ? ' · ' + (p.folga >= 0 ? 'sobram ' + brl(p.folga) : 'passa ' + brl(-p.folga)) : ''}</div></div>
        <div class="bar" style="height:18px;width:${(p.total / maxT * 100).toFixed(1)}%">${R.PARTES.filter(([k]) => num(p.partes[k]) > 0).map(([k, n, c]) => `<span style="width:${(num(p.partes[k]) / p.total * 100).toFixed(1)}%;background:${c}" title="${n}: ${brl(p.partes[k])}"></span>`).join('')}</div>
        <div class="price" style="text-align:right">${brl(p.total)}</div></div>`; }).join('')}</div></section>` : ''}
      <div class="cmpcols" style="margin-top:18px">${cmp.itens.map((x, k) => {
        if (!x.cot || !(x.cot.pacotes || []).length) return `<div class="card"><h4>${esc(x.titulo || x.pedido)}</h4>${x.erro ? `<div class="alert" style="margin:0">${esc(x.erro)}</div>` : `<div class="status" style="margin:0"><div class="spin"></div><span>${esc(x.status || 'Cotando…')}</span></div>`}</div>`;
        const c = x.cot, pl = c.plano;
        return `<div class="card"><h4>${esc(pl.destino.cidade)}${pl.destino.estado_ou_regiao ? ', ' + esc(pl.destino.estado_ou_regiao) : ''}</h4>
          <div class="k">${esc(data(pl.ida))} a ${esc(data(pl.volta))} · ${pl.noites} noites</div>
          ${c.pacotes.map((_, i) => { const p = R.pacoteAtual(c, i); return `<div class="linha2"><span>${esc(p.nome)}</span><b>${brl(p.total)}</b>${p.folga !== null && p.folga < 0 ? '<span class="pill c">passa</span>' : ''}</div>`; }).join('')}
          ${(() => { const p = R.pacoteAtual(c, ideal(x)); return `<div class="k">Ideal: ${p.voo ? esc(p.voo.ida.cia) + (p.voo.ida.escalas ? ' com parada' : ' direto') + ' · ' : ''}${p.hotel ? esc(p.hotel.nome) + (p.hotel.nota ? ' (nota ' + String(p.hotel.nota).replace('.', ',') + ')' : '') : ''}</div>`; })()}
          ${pl.clima_tipico ? `<div class="k">${esc(pl.clima_tipico)}</div>` : ''}
          <div class="foot"><button class="btn sm sea" data-act="abrirComparado" data-i="${k}">Ver detalhes</button></div></div>`;
      }).join('')}</div>
    </div></div>`;
  };

  /* ---------- configuração guiada ---------- */
  V.configurar = (st) => {
    const c = R.cfg(), d = st.diag;
    const ok = (x) => `<span class="dot ${x ? 'ok' : 'err'}"></span>`;
    const passo = (n, titulo, corpo, feito) => `<li class="passo ${feito ? 'feito' : ''}"><span class="num">${feito ? '✓' : n}</span><div><h4>${titulo}</h4>${corpo}</div></li>`;
    return `<div class="wrap res">
      <h2 style="font-size:32px">Configuração guiada</h2>
      <p class="muted">São 6 passos, uns 15 minutos. Dá para fazer no celular, mas o editor do Apps Script é mais confortável no computador. As chaves ficam no seu script do Google, nunca no app.</p>
      <ol class="passos">
        ${passo(1, 'Pegue as duas chaves', `<p>Copie e guarde num lugar seguro:</p><div class="links"><a class="lk pri" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Chave do Gemini</a><a class="lk pri" href="https://serpapi.com/users/sign_up" target="_blank" rel="noopener">Criar conta SerpApi</a><a class="lk" href="https://serpapi.com/manage-api-key" target="_blank" rel="noopener">Chave SerpApi</a></div><p class="small muted">O plano grátis da SerpApi não pede cartão. No Gemini, clique em Create API key.</p>`, d && d.gemini.ok && d.serpapi.ok)}
        ${passo(2, 'Crie a planilha e cole o código', `<p>Abra uma planilha nova, dê o nome <b>Radar de viagem — dados</b> e vá em <b>Extensões → Apps Script</b>. Apague o que estiver lá e cole o código.</p><div class="links"><a class="lk pri" href="https://sheets.new" target="_blank" rel="noopener">Nova planilha</a><button class="btn sm sea" data-act="copiarCodigo">Copiar o código</button></div>
          <p class="small muted" style="margin-top:10px"><b>Só com o celular?</b> Pule a planilha: abra <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> no modo "site para computador" do navegador e crie um <b>Novo projeto</b>. O script cria a planilha sozinho na primeira vez que rodar.</p>`, !!d)}
        ${passo(3, 'Guarde as chaves no script', `<p>No Apps Script, abra ⚙️ <b>Configurações do projeto</b>. Em <b>Fuso horário</b>, escolha São Paulo. Em <b>Propriedades do script</b>, adicione:</p><div class="links"><button class="btn sm" data-act="copiarTxt" data-t="GEMINI_KEY">GEMINI_KEY</button><button class="btn sm" data-act="copiarTxt" data-t="SERPAPI_KEY">SERPAPI_KEY</button></div><p class="small muted">Toque para copiar o nome. O valor é a chave do passo 1. <b>Mais fácil no celular:</b> pule este passo e cole as chaves no passo 6, depois de conectar.</p>`, d && d.gemini.ok && d.serpapi.ok)}
        ${passo(4, 'Rode a instalação', `<p>No editor, escolha a função <b>instalar</b> e clique em <b>Executar</b>. Autorize: <i>Revisar permissões → sua conta → Avançado → Acessar → Permitir</i>. A <b>chave de acesso do app</b> aparece na aba <b>_Radar</b> da planilha.</p>`, d && d.planilha.ok && d.gatilho.ok)}
        ${passo(5, 'Publique como App da Web', `<p><b>Implantar → Nova implantação →</b> tipo <b>App da Web</b>. Executar como: <b>Eu</b>. Quem pode acessar: <b>Qualquer pessoa</b>. Copie a URL que termina em <code>/exec</code>.</p>`, R.conectado())}
        ${passo(6, 'Conecte aqui', `<form class="form" id="fConexao" style="margin-top:8px">
            <label>URL do App da Web<input id="cUrl" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(c.url)}" autocomplete="off"></label>
            <label>Chave de acesso<input id="cKey" type="password" value="${esc(c.key)}" autocomplete="off"></label>
            <div class="links"><button class="btn sea">Conectar e testar</button>${R.conectado() ? '<button type="button" class="btn" data-act="diagnostico">Testar de novo</button>' : ''}</div></form>
            ${st.diagMsg ? `<p class="small">${st.diagMsg}</p>` : ''}
            ${R.conectado() ? `<form class="form" id="fChaves" style="margin-top:14px">
              <p class="small" style="margin:0"><b>Chaves das APIs.</b> Cole aqui e o app guarda no seu script (nas Propriedades). Pode deixar em branco a que já estiver verde.</p>
              <label>Chave do Gemini<input id="kGemini" type="password" autocomplete="off" placeholder="AQ.…"></label>
              <label>Chave da SerpApi<input id="kSerp" type="password" autocomplete="off" placeholder="letras e números"></label>
              <button class="btn sea">Guardar chaves e testar</button></form>` : ''}
            ${d ? `<ul class="diag">
              <li>${ok(d.gemini.ok)}<b>Gemini</b> · ${esc(d.gemini.msg)}</li>
              <li>${ok(d.serpapi.ok)}<b>SerpApi</b> · ${esc(d.serpapi.msg)}</li>
              <li>${ok(d.planilha.ok)}<b>Planilha</b> · ${esc(d.planilha.msg)}</li>
              <li>${ok(d.gatilho.ok)}<b>Alertas diários</b> · ${esc(d.gatilho.msg)}</li>
              <li><span class="dot ${d.ntfy.ok ? 'ok' : ''}"></span><b>ntfy</b> · ${esc(d.ntfy.msg)}</li></ul>
              ${d.gemini.ok && d.serpapi.ok && d.planilha.ok ? '<a class="btn pri" href="#/viajar">Tudo pronto: fazer a primeira cotação</a>' : ''}` : ''}`, d && d.gemini.ok && d.serpapi.ok && d.planilha.ok)}
      </ol>
      <p class="small muted">Mudou o código depois? No Apps Script: <i>Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão</i>. A URL continua a mesma.</p>
    </div>`;
  };

  /* ---------- conversa por voz ---------- */
  V.conversa = (cv) => `
    <div class="cv" role="dialog" aria-label="Conversa por voz">
      <div class="cv-top"><b>Conversa</b><span class="small" id="cvEstado">${esc(cv.estadoTxt || '')}</span><button class="btn sm" data-act="fecharConversa">Encerrar</button></div>
      <div class="cv-msgs" id="cvMsgs">${cv.msgs.map((m) => `<div class="msg ${m.quem}">${esc(m.texto)}</div>`).join('')}${cv.parcial ? `<div class="msg eu parcial">${esc(cv.parcial)}</div>` : ''}</div>
      <div class="cv-bot"><button class="orb ${esc(cv.estado)}" data-act="orb" aria-label="${cv.estado === 'ouvindo' ? 'Parar de ouvir' : 'Falar'}">${ICON.mic}</button>
        <form id="fCv" class="cv-form"><label for="cvTxt" class="hide">Digite</label><input id="cvTxt" placeholder="Ou digite aqui"><button class="btn sm sea">Enviar</button></form></div>
    </div>`;
})();
