/* Oikos — telas */
'use strict';
(function () {
  const N = window.N;
  const esc = N.esc, I = N.icon, $m = N.money;
  N.state = Object.assign({ view: 'painel', mes: N.curYM(), f: { q: '', tipo: '', quem: '', conta: '', cat: '', status: '' }, tTab: 'pendentes', tQuem: '', tLista: '', agMes: N.curYM(), agDia: N.today(), open: {} }, N.LS.get('oikos.ui', {}));
  N.state.mes = N.state.mes || N.curYM();
  N.saveUI = () => N.LS.set('oikos.ui', { f: N.state.f, tTab: N.state.tTab, tQuem: N.state.tQuem });
  N.views = {};

  /* ---------- helpers ---------- */
  N.pcls = (p) => { const i = N.pessoas().indexOf(p); return i === 0 ? 'p1' : i === 1 ? 'p2' : 'p0'; };
  N.pchip = (p) => p ? `<span class="pchip ${N.pcls(p)}">${esc(p)}</span>` : '';
  const contaNome = (id) => { const c = id && N.db.contas[id]; return c ? c.nome : ''; };
  const head = (title, sub, actions = '') => `<header class="page-h"><div><h1>${title}</h1>${sub ? `<p class="subtitle">${sub}</p>` : ''}</div><div class="page-act">${actions}</div></header>`;
  const monthNav = (ym, act) => `<div class="month-nav"><button class="icon-btn" data-act="${act}" data-d="-1" aria-label="Mês anterior">${I('chevL')}</button><button class="mn-label" data-act="${act}" data-d="0">${N.monthLabel(ym)}</button><button class="icon-btn" data-act="${act}" data-d="1" aria-label="Próximo mês">${I('chevR')}</button></div>`;
  const card = (title, body, opts = {}) => `<section class="card ${opts.cls || ''}">${title ? `<header class="card-h"><h2>${opts.icon ? I(opts.icon, 18) : ''}${title}</h2>${opts.action || ''}</header>` : ''}<div class="card-b">${body}</div></section>`;
  const btn = (label, act, attrs = '', cls = 'ghost', icon) => `<button class="btn ${cls}" data-act="${act}" ${attrs}>${icon ? I(icon, 16) : ''}${label}</button>`;
  const tick = (on, act, id, extra = '') => `<button class="tick ${on ? 'on' : ''}" data-act="${act}" data-id="${id}" ${extra} aria-label="${on ? 'Desmarcar' : 'Marcar como feito'}" aria-pressed="${on}">${I('check', 14)}</button>`;
  const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
  N.ui = { head, card, btn, tick, monthNav };

  /* ---------- linha de lançamento ---------- */
  const lancRow = (l, opts = {}) => {
    const v = N.valorL(l), conta = N.db.contas[l.contaId];
    const open = N.state.open[l.id];
    const filhos = l.filhos || [];
    const tipoCls = l.tipo === 'receita' ? 'pos' : l.tipo === 'despesa' ? 'neg' : 'neu';
    const meta = [l.categoria, l.tipo === 'transferencia' ? contaNome(l.contaId) + ' → ' + contaNome(l.contaDestinoId) : contaNome(l.contaId), l.parcela ? 'parcela ' + l.parcela : '', opts.data ? N.fmtDate(l.data, 'rel') : ''].filter(Boolean).map(esc);
    const alheio = l.tipo === 'despesa' && conta && N.isCartao(conta) && conta.dono && l.quem && conta.dono !== l.quem && conta.dono !== 'Ambos' && l.quem !== 'Ambos';
    const atrasado = !l.pago && l.data < N.today() && l.tipo !== 'transferencia' && !(conta && N.isCartao(conta));
    return `<div class="row lanc ${(alheio ? l.acertado : l.pago) ? 'done' : ''} ${open ? 'open' : ''}" data-id="${l.id}">
      ${l.tipo === 'ajuste' ? `<span class="tick-sp">${I('sliders', 15)}</span>` : l.tipo === 'acerto' ? `<span class="tick-sp" title="Pagamento de acerto">${I('users', 15)}</span>` : alheio ? tick(l.acertado, 'acertadoItem', l.id) : tick(l.pago, 'pago', l.id)}
      <button class="row-main" data-act="editLanc" data-id="${l.id}">
        <span class="row-t">${esc(l.descricao || '(sem descrição)')}${l.recorrenteId ? `<span class="mini" title="Conta fixa">${I('repeat', 13)}</span>` : ''}${l.alarme ? `<span class="mini" title="Lembrete">${I('bell', 13)}</span>` : ''}${atrasado ? '<span class="tag warn">atrasado</span>' : ''}${alheio ? `<span class="tag ${l.acertado ? 'ok' : 'info'}">${l.acertado ? 'acertado' : 'a acertar'}</span>` : ''}</span>
        <span class="row-m">${meta.join(' · ')} ${N.pchip(l.quem)}</span>
      </button>
      <span class="row-v ${tipoCls}">${l.tipo === 'receita' ? '+' : l.tipo === 'despesa' ? '−' : ''}${$m(Math.abs(v))}</span>
      <button class="icon-btn sm exp" data-act="expand" data-id="${l.id}" aria-label="Detalhes" aria-expanded="${!!open}">${filhos.length ? `<b class="cnt">${filhos.filter((f) => f.feito).length}/${filhos.length}</b>` : ''}${I('chevD', 16)}</button>
      ${open ? `<div class="row-x">
        ${filhos.map((f, i) => `<div class="sub ${f.feito ? 'done' : ''}">${tick(f.feito, 'filho', l.id, `data-i="${i}"`)}<span>${esc(f.descricao)}</span><b>${f.valor ? $m(f.valor) : ''}</b></div>`).join('')}
        <div class="sub add"><span class="tick-sp">${I('plus', 14)}</span><input data-addfilho="${l.id}" placeholder="Adicionar item filho (ex.: Pão 12,50) e Enter"></div>
        ${l.notas ? `<p class="notes">${esc(l.notas)}</p>` : ''}
        <div class="row-actions">${l.pago && l.pagoEm ? `<small class="muted">Pago em ${N.fmtDate(l.pagoEm, 'full')}</small>` : ''}${l.updatedBy ? `<small class="muted">Editado por ${esc(l.updatedBy)}</small>` : ''}<span class="sp"></span>${btn('Duplicar', 'dupLanc', `data-id="${l.id}"`, 'ghost sm')}${btn('Editar', 'editLanc', `data-id="${l.id}"`, 'ghost sm', 'edit')}</div>
      </div>` : ''}
    </div>`;
  };
  N.lancRow = lancRow;

  const tarefaRow = (t) => {
    const open = N.state.open[t.id];
    const subs = t.subtarefas || [];
    const atras = !t.feito && t.prazo && t.prazo < N.today();
    return `<div class="row tarefa pr-${t.prioridade || 'media'} ${t.feito ? 'done' : ''} ${open ? 'open' : ''}" data-id="${t.id}">
      ${tick(t.feito, 'tarefa', t.id)}
      <button class="row-main" data-act="editTarefa" data-id="${t.id}">
        <span class="row-t">${t.prioridade === 'alta' ? `<span class="prio" title="Prioridade alta">${I('flag', 13)}</span>` : ''}${esc(t.titulo)}${t.repetir && t.repetir !== 'nao' ? `<span class="mini">${I('repeat', 13)}</span>` : ''}</span>
        <span class="row-m">${t.prazo ? `<span class="${atras ? 'warn-t' : ''}">${I('calendar', 12)} ${N.fmtDate(t.prazo, 'rel')}</span>` : ''}${t.alarme ? `<span>${I('bell', 12)} ${N.fmtDT(t.alarme)}</span>` : ''}${t.lista ? `<span>${esc(t.lista)}</span>` : ''}${N.pchip(t.responsavel)}${t.feito && t.feitoPor ? `<span>feito por ${esc(t.feitoPor)}</span>` : ''}</span>
      </button>
      <button class="icon-btn sm exp" data-act="expand" data-id="${t.id}" aria-label="Subtarefas" aria-expanded="${!!open}">${subs.length ? `<b class="cnt">${subs.filter((s) => s.feito).length}/${subs.length}</b>` : ''}${I('chevD', 16)}</button>
      ${open ? `<div class="row-x">
        ${subs.map((s, i) => `<div class="sub ${s.feito ? 'done' : ''}">${tick(s.feito, 'sub', t.id, `data-i="${i}"`)}<span>${esc(s.descricao)}</span></div>`).join('')}
        <div class="sub add"><span class="tick-sp">${I('plus', 14)}</span><input data-addsub="${t.id}" placeholder="Nova subtarefa e Enter"></div>
        ${t.notas ? `<p class="notes">${esc(t.notas)}</p>` : ''}
      </div>` : ''}
    </div>`;
  };
  N.tarefaRow = tarefaRow;

  /* ---------- PAINEL ---------- */
  N.views.painel = () => {
    const pat = N.resumoPatrimonio();
    const ym = N.curYM(), res = N.resumoMes(ym);
    const orcTotal = N.all('orcamentos').reduce((s, o) => s + N.num(o.limite), 0);
    const venc = N.vencimentos(14);
    const hoje = N.today();
    const tarefas = N.all('tarefas').filter((t) => !t.feito && t.prazo && t.prazo <= hoje).sort((a, b) => (a.prazo || '').localeCompare(b.prazo || ''));
    const semPrazo = N.all('tarefas').filter((t) => !t.feito && !t.prazo && (t.responsavel === N.me() || t.responsavel === 'Ambos')).slice(0, 3);
    const prox = [];
    for (let i = 0; i < 10; i++) { const d = N.addDays(hoje, i); N.all('eventos').filter((e) => N.eventoNoDia(e, d)).forEach((e) => prox.push({ d, e })); }
    prox.sort((a, b) => (a.d + (a.e.hora || '99')).localeCompare(b.d + (b.e.hora || '99')));
    const acertos = N.acertos();
    const internas = N.round2(acertos.reduce((s, a) => s + Math.max(0, a.total), 0));
    const alertas = N.avaliarGatilhos();
    const metas = N.all('metas').filter((m) => !m.arquivada).slice(0, 4);
    const cats = Object.entries(res.porCat).sort((a, b) => b[1] - a[1]);
    const top = cats.slice(0, 6).map(([label, value]) => ({ label, value, limit: N.orcamentoLimite(label) || 0 }));
    if (cats.length > 6) top.push({ label: 'Outras', value: cats.slice(6).reduce((s, x) => s + x[1], 0) });
    const fixadas = N.all('notas').filter((n) => n.fixada).sort((a, b) => b.updatedAt - a.updatedAt);
    const vazio = !N.all('contas').length && !N.all('lancamentos').length;

    return `
    <section class="hero">
      <div class="hero-l">
        <p class="greet">${greet()}, ${esc(N.me())}</p>
        <div class="clock" aria-live="off"><span data-clock="hm">--:--</span><span class="sec" data-clock="s">:--</span></div>
        <p class="hero-date" data-clock="d"></p>
      </div>
      <div class="hero-r" id="weather"><div class="wx-loading">${N.weatherIcon('parcial', 40)}<span>Carregando o tempo…</span></div></div>
    </section>
    ${alertas.length ? `<div class="alerts">${alertas.map((a) => `<div class="alert">${I('zap', 16)}<span>${esc(a.msg)}</span></div>`).join('')}</div>` : ''}
    ${vazio ? `<section class="card onboard-card"><div class="card-b"><h2>Vamos começar?</h2><p>Cadastre as contas e cartões de vocês. Depois é só ir lançando os gastos — o painel se monta sozinho.</p><div class="btn-row">${btn('Cadastrar conta', 'novaConta', '', 'primary', 'bank')}${btn('Cadastrar cartão', 'novoCartao', '', 'ghost', 'card')}${btn('Importar planilha', 'goto', 'data-v="ajustes"', 'ghost', 'upload')}</div></div></section>` : ''}
    <div class="kpis">
      <div class="kpi hl"><span class="k-l">Patrimônio líquido</span><b class="k-v">${$m(pat.patrimonio)}</b><span class="k-s">o que vocês têm, menos dívidas com terceiros</span></div>
      <div class="kpi" data-act="goto" data-v="contas"><span class="k-l">${I('bank', 15)} Em contas</span><b class="k-v">${$m(pat.liquido)}</b><span class="k-s">${pat.faturas ? 'cartões a pagar ' + $m(pat.faturas) : 'nada a pagar nos cartões'}</span></div>
      <div class="kpi" data-act="goto" data-v="investimentos"><span class="k-l">${I('trend', 15)} Investido</span><b class="k-v">${$m(pat.investido)}</b><span class="k-s">${pat.aplicado ? (pat.investido >= pat.aplicado ? '+' : '') + $m(pat.investido - pat.aplicado) + ' de rendimento' : 'nenhum investimento'}</span></div>
      <div class="kpi" data-act="goto" data-v="dividas"><span class="k-l">${I('debt', 15)} Dívidas</span><b class="k-v">${$m(pat.dividas + internas)}</b><span class="k-s">${internas ? acertos.filter((a) => a.total > 0).map((a) => `${esc(a.de)} deve ${$m(a.total)} a ${esc(a.para)}`).join(' · ') + (pat.dividas ? ' · ' + $m(pat.dividas) + ' com terceiros' : '') : N.all('dividas').filter((d) => !d.quitada).length + ' em aberto'}</span></div>
    </div>
    <div class="grid g-2">
      ${card(N.monthLabel(ym).replace(/^./, (c) => c.toUpperCase()), `
        <div class="mes-sum">
          <div><span>Receitas</span><b class="pos">${$m(res.receitas)}</b><small>${$m(res.recebido)} recebido</small></div>
          <div><span>Despesas</span><b class="neg">${$m(res.despesas)}</b><small>${$m(res.pago)} pago</small></div>
          <div><span>Sobra</span><b class="${res.saldo >= 0 ? 'pos' : 'neg'}">${$m(res.saldo)}</b><small>${res.pendentes} pendente${res.pendentes === 1 ? '' : 's'}</small></div>
        </div>
        ${orcTotal ? `<div class="orc-line"><div class="orc-top"><span>Orçamento usado</span><b>${N.pct(res.despesas / orcTotal)}</b></div>${N.progress(res.despesas / orcTotal, res.despesas > orcTotal ? 'over' : '')}<small class="muted">${$m(res.despesas)} de ${$m(orcTotal)}</small></div>` : `<p class="muted small">Defina limites por categoria em <a href="#/planejamento">Planejamento</a> para acompanhar o orçamento.</p>`}
      `, { icon: 'pie', action: `<a class="btn-link" href="#/lancamentos">Ver lançamentos</a>` })}
      ${card('Próximos vencimentos', venc.length ? `<div class="list">${venc.slice(0, 7).map((v) => `<div class="row venc ${v.atrasado ? 'late' : ''}">
          ${v.kind === 'lanc' ? tick(false, 'pago', v.id) : v.kind === 'divida' ? `<button class="tick" data-act="pagarDivida" data-id="${v.id}" aria-label="Registrar pagamento">${I('check', 14)}</button>` : `<button class="tick" data-act="pagarFatura" data-id="${v.id}" aria-label="Pagar fatura">${I('check', 14)}</button>`}
          <div class="row-main static"><span class="row-t">${esc(v.titulo)}</span><span class="row-m ${v.atrasado ? 'warn-t' : ''}">${v.atrasado ? 'venceu ' : ''}${N.fmtDate(v.data, 'rel')}${v.data !== N.today() && v.data !== N.addDays(N.today(), 1) ? ' · ' + N.fmtDate(v.data) : ''}</span></div>
          <span class="row-v ${v.tipo === 'receita' ? 'pos' : 'neg'}">${$m(v.valor)}</span></div>`).join('')}</div>${venc.length > 7 ? `<p class="muted small more">+ ${venc.length - 7} nos próximos 14 dias</p>` : ''}` : N.empty('check', 'Nada vencendo', 'Nenhuma conta nos próximos 14 dias.'), { icon: 'clock' })}
    </div>
    <div class="grid g-3">
      ${card('Hoje', `<div class="quick"><input data-quick="tarefa" placeholder="Nova tarefa para hoje e Enter" aria-label="Nova tarefa"></div>
        ${tarefas.length || semPrazo.length ? `<div class="list">${tarefas.map(tarefaRow).join('')}${semPrazo.map(tarefaRow).join('')}</div>` : `<p class="muted small pad">Tudo em dia por aqui.</p>`}`, { icon: 'tasks', action: `<a class="btn-link" href="#/tarefas">Todas</a>` })}
      ${card('Agenda', prox.length ? `<div class="agenda-mini">${prox.slice(0, 6).map(({ d, e }) => `<button class="ag-item c-${e.cor || 'none'}" data-act="editEvento" data-id="${e.id}"><span class="ag-d"><b>${N.parseDate(d).getDate()}</b>${N.MESES_C[N.parseDate(d).getMonth()]}</span><span class="ag-t"><b>${esc(e.titulo)}</b><small>${N.fmtDate(d, 'rel')}${e.hora ? ' · ' + e.hora : ''}${e.local ? ' · ' + esc(e.local) : ''}</small></span>${e.lembrete !== '' && e.lembrete !== undefined ? I('bell', 14) : ''}</button>`).join('')}</div>` : N.empty('calendar', 'Agenda livre', 'Nada nos próximos 10 dias.', btn('Novo evento', 'novoEvento', '', 'ghost sm', 'plus')), { icon: 'calendar', action: `<a class="btn-link" href="#/agenda">Abrir</a>` })}
      ${card('Entre nós', acertos.length ? acertos.map((a) => `<div class="acerto"><div class="ac-who">${N.pchip(a.de)} ${I('chevR', 14)} ${N.pchip(a.para)}</div><b class="ac-v">${$m(a.total)}</b><small class="muted">${a.nGastos} gasto${a.nGastos === 1 ? '' : 's'} no ${esc(a.cartao.nome)}${a.pagos ? ' · ' + $m(a.gastos) + ' − ' + $m(a.pagos) + ' já pagos' : ''}</small><div class="btn-row">${btn('Registrar pagamento', 'pagarAcerto', `data-k="${esc(a.de + '→' + a.para + '|' + a.cartao.id)}"`, 'primary sm', 'plus')}${btn('Zerar', 'acertar', `data-k="${esc(a.de + '→' + a.para + '|' + a.cartao.id)}"`, 'ghost sm', 'check')}</div></div>`).join('') : N.empty('users', 'Tudo acertado', 'Quando um usar o cartão do outro, o valor a devolver aparece aqui.'), { icon: 'users' })}
    </div>
    <div class="grid g-2">
      ${card('Metas', metas.length ? `<div class="metas-mini">${metas.map((m) => { const at = N.metaAtual(m), p = N.num(m.valorAlvo) ? at / N.num(m.valorAlvo) : 0; return `<button class="meta-mini c-${m.cor || 'mint'}" data-act="goto" data-v="metas">${N.ring(p, 52)}<span><b>${esc(m.nome)}</b><small>${$m(at)} de ${$m(m.valorAlvo)}</small></span></button>`; }).join('')}</div>` : N.empty('target', 'Sem metas ainda', 'Reserva de emergência, viagem, a casa… dá pra acompanhar tudo.', btn('Criar meta', 'novaMeta', '', 'ghost sm', 'plus')), { icon: 'target' })}
      ${card('Para onde foi o dinheiro', top.length ? N.barsH(top) + `<p class="muted small">Despesas de ${N.monthLabel(ym)}. A marca na barra é o limite do orçamento.</p>` : N.empty('pie', 'Sem despesas neste mês', ''), { icon: 'pie' })}
    </div>
    ${fixadas.length ? `<div class="notes-strip">${fixadas.map((n) => `<button class="note-card c-${n.cor || 'none'}" data-act="editNota" data-id="${n.id}">${n.titulo ? `<b>${esc(n.titulo)}</b>` : ''}<p>${esc((n.texto || '').slice(0, 220))}</p><small>${esc(n.autor || '')}</small></button>`).join('')}</div>` : ''}
    `;
  };

  /* ---------- LANÇAMENTOS ---------- */
  N.views.lancamentos = () => {
    const ym = N.state.mes, f = N.state.f, res = N.resumoMes(ym);
    const contas = N.all('contas');
    const catsMes = [...new Set(N.lancMes(ym).map((l) => l.categoria).filter(Boolean))].sort();
    const sel = (key, label, opts) => `<select data-filter="${key}" aria-label="${label}"><option value="">${label}</option>${opts.map((o) => `<option value="${esc(o.v)}" ${f[key] === o.v ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
    return head('Lançamentos', 'Receitas, despesas e gastos nos cartões', btn('Novo', 'novoLanc', '', 'primary', 'plus')) + `
      <div class="toolbar">${monthNav(ym, 'mes')}
        <div class="sum-chips"><span class="sc"><small>Receitas</small><b class="pos">${$m(res.receitas)}</b></span><span class="sc"><small>Despesas</small><b class="neg">${$m(res.despesas)}</b></span><span class="sc"><small>Sobra</small><b class="${res.saldo >= 0 ? 'pos' : 'neg'}">${$m(res.saldo)}</b></span></div>
      </div>
      <div class="filters">
        <label class="search">${I('search', 16)}<input data-filter="q" value="${esc(f.q)}" placeholder="Buscar…" aria-label="Buscar"></label>
        ${sel('tipo', 'Tipo', [{ v: 'despesa', l: 'Despesas' }, { v: 'receita', l: 'Receitas' }, { v: 'transferencia', l: 'Transferências' }])}
        ${sel('status', 'Status', [{ v: 'pendente', l: 'Pendentes' }, { v: 'pago', l: 'Pagos' }, { v: 'acertar', l: 'A acertar (cartão)' }])}
        ${sel('quem', 'Quem', [...N.pessoas(), 'Ambos'].map((p) => ({ v: p, l: p })))}
        ${sel('conta', 'Conta/cartão', contas.map((c) => ({ v: c.id, l: c.nome })))}
        ${sel('cat', 'Categoria', catsMes.map((c) => ({ v: c, l: c })))}
        ${Object.values(f).some(Boolean) ? `<button class="btn-link" data-act="limparFiltros">Limpar</button>` : ''}
      </div>
      <div id="lanc-list">${N.lancList()}</div>`;
  };
  N.lancList = () => {
    const ym = N.state.mes, f = N.state.f, q = N.norm(f.q);
    let ls = N.lancMes(ym).filter((l) => {
      if (f.tipo && l.tipo !== f.tipo) return false;
      if (f.quem && l.quem !== f.quem) return false;
      if (f.conta && l.contaId !== f.conta && l.contaDestinoId !== f.conta) return false;
      if (f.cat && l.categoria !== f.cat) return false;
      if (f.status === 'pago' && !l.pago) return false;
      if (f.status === 'pendente' && l.pago) return false;
      if (f.status === 'acertar') { const c = N.db.contas[l.contaId]; if (!(c && N.isCartao(c) && c.dono && l.quem && c.dono !== l.quem && !l.acertado && (l.tipo === 'despesa' || l.tipo === 'acerto'))) return false; }
      if (q && !N.norm([l.descricao, l.categoria, l.notas, ...(l.filhos || []).map((x) => x.descricao)].join(' ')).includes(q)) return false;
      return true;
    }).sort((a, b) => b.data.localeCompare(a.data) || (b.createdAt || 0) - (a.createdAt || 0));
    if (!ls.length) return N.empty('receipt', 'Nenhum lançamento', Object.values(f).some(Boolean) ? 'Nada com esses filtros neste mês.' : 'Use o botão + para lançar a primeira despesa ou receita.', btn('Novo lançamento', 'novoLanc', '', 'primary sm', 'plus'));
    const groups = {};
    ls.forEach((l) => (groups[l.data] = groups[l.data] || []).push(l));
    const filtered = Object.values(f).some(Boolean);
    const tot = ls.reduce((s, l) => s + (l.tipo === 'receita' ? 1 : l.tipo === 'despesa' ? -1 : 0) * N.valorL(l), 0);
    return (filtered ? `<p class="filter-sum">${ls.length} lançamento${ls.length > 1 ? 's' : ''} · total ${$m(tot)}</p>` : '') + Object.entries(groups).map(([d, arr]) => `<section class="day-group"><h3 class="day-h"><span>${N.fmtDate(d, 'long')}</span>${d === N.today() ? '<em>hoje</em>' : ''}</h3><div class="list card-list">${arr.map((l) => lancRow(l)).join('')}</div></section>`).join('');
  };

  /* ---------- CONTAS ---------- */
  N.views.contas = () => {
    const todas = N.all('contas');
    const contas = todas.filter((c) => !N.isCartao(c) && !c.arquivada), cartoes = todas.filter((c) => N.isCartao(c) && !c.arquivada), arq = todas.filter((c) => c.arquivada);
    const pat = N.resumoPatrimonio();
    const ac = N.acertos();
    const contaCard = (c) => { const s = N.saldoConta(c); return `<article class="acc c-${c.cor || 'none'}"><header><span class="acc-ic">${I(c.tipo === 'poupanca' ? 'target' : c.tipo === 'carteira' ? 'wallet' : 'bank', 18)}</span><div><b>${esc(c.nome)}</b><small>${esc(N.TIPOS_CONTA[c.tipo] || '')}${c.instituicao ? ' · ' + esc(c.instituicao) : ''}</small></div>${N.pchip(c.dono)}</header>
      <div class="acc-v ${s < 0 ? 'neg' : ''}">${$m(s)}</div>
      <footer>${btn('Extrato', 'verConta', `data-id="${c.id}"`, 'ghost sm')}${btn('Ajustar saldo', 'ajustarSaldo', `data-id="${c.id}"`, 'ghost sm')}<button class="icon-btn sm" data-act="editConta" data-id="${c.id}" aria-label="Editar">${I('edit', 16)}</button></footer></article>`; };
    const cardCard = (c) => { const f = N.faturaAberta(c), comp = N.comprometido(c), lim = N.num(c.limite); return `<article class="acc cc c-${c.cor || 'none'}"><header><span class="acc-ic">${I('card', 18)}</span><div><b>${esc(c.nome)}</b><small>${c.instituicao ? esc(c.instituicao) + ' · ' : ''}${c.diaFechamento ? 'fecha dia ' + c.diaFechamento : ''}${c.diaVencimento ? ' · vence dia ' + c.diaVencimento : ''}</small></div>${N.pchip(c.dono)}</header>
      <div class="acc-v"><small>Fatura em aberto</small>${$m(f)}</div>
      ${comp > f ? `<small class="muted">+ ${$m(comp - f)} em parcelas futuras</small>` : ''}
      ${lim ? `${N.progress(comp / lim, comp > lim * 0.9 ? 'over' : '')}<small class="muted">${N.pct(comp / lim)} do limite de ${$m(lim)} comprometido · disponível ${$m(lim - comp)}</small>` : ''}
      <footer>${btn('Lançamentos', 'verConta', `data-id="${c.id}"`, 'ghost sm')}${f > 0 ? btn('Pagar fatura', 'pagarFatura', `data-id="${c.id}"`, 'primary sm') : ''}<button class="icon-btn sm" data-act="editConta" data-id="${c.id}" aria-label="Editar">${I('edit', 16)}</button></footer></article>`; };
    return head('Contas e cartões', `Em contas: <b>${$m(pat.liquido)}</b> · cartões a pagar: <b>${$m(pat.faturas)}</b>`, btn('Transferir', 'transferir', '', 'ghost', 'swap') + btn('Nova conta', 'novaConta', '', 'primary', 'plus')) + `
      ${ac.length ? `<section class="card"><header class="card-h"><h2>${I('users', 18)}Acerto entre vocês</h2></header><div class="card-b acertos">${ac.map((a) => `<div class="acerto row-like"><div class="ac-who">${N.pchip(a.de)} deve a ${N.pchip(a.para)}</div><b class="ac-v">${$m(a.total)}</b><small class="muted">${a.nGastos} gasto(s) no ${esc(a.cartao.nome)}${a.pagos ? ' · ' + $m(a.gastos) + ' − ' + $m(a.pagos) + ' já pagos' : ''}</small><span class="sp"></span>${btn('Ver itens', 'verAcerto', `data-id="${a.cartao.id}"`, 'ghost sm')}${btn('Zerar', 'acertar', `data-k="${esc(a.de + '→' + a.para + '|' + a.cartao.id)}"`, 'ghost sm', 'check')}${btn('Registrar pagamento', 'pagarAcerto', `data-k="${esc(a.de + '→' + a.para + '|' + a.cartao.id)}"`, 'primary sm', 'plus')}</div>`).join('')}</div></section>` : ''}
      <h2 class="sec-h">Contas</h2>
      ${contas.length ? `<div class="acc-grid">${contas.map(contaCard).join('')}</div>` : N.empty('bank', 'Nenhuma conta', 'Cadastre conta corrente, poupança, carteira…', btn('Nova conta', 'novaConta', '', 'primary sm', 'plus'))}
      <h2 class="sec-h">Cartões de crédito</h2>
      ${cartoes.length ? `<div class="acc-grid">${cartoes.map(cardCard).join('')}</div>` : N.empty('card', 'Nenhum cartão', 'Cadastre o cartão da Ana e os outros. Gastos de um no cartão do outro viram “acerto”.', btn('Novo cartão', 'novoCartao', '', 'primary sm', 'plus'))}
      ${arq.length ? `<details class="arq"><summary>Arquivadas (${arq.length})</summary><div class="acc-grid">${arq.map((c) => N.isCartao(c) ? cardCard(c) : contaCard(c)).join('')}</div></details>` : ''}`;
  };

  /* ---------- INVESTIMENTOS ---------- */
  N.views.investimentos = () => {
    const invs = N.all('investimentos').filter((i) => !i.resgatado);
    const ap = invs.reduce((s, i) => s + N.num(i.valorAplicado), 0), at = invs.reduce((s, i) => s + N.num(i.valorAtual), 0);
    const porTipo = {}; invs.forEach((i) => porTipo[i.tipo || 'Outros'] = (porTipo[i.tipo || 'Outros'] || 0) + N.num(i.valorAtual));
    const resg = N.all('investimentos').filter((i) => i.resgatado);
    return head('Investimentos', `Aplicado ${$m(ap)} · atual <b>${$m(at)}</b> · <span class="${at >= ap ? 'pos' : 'neg'}">${at >= ap ? '+' : ''}${$m(at - ap)} (${ap ? N.pct((at - ap) / ap, 1) : '0%'})</span>`, btn('Novo investimento', 'novoInv', '', 'primary', 'plus')) +
      (invs.length ? `<div class="grid g-2-1"><div class="inv-list">${invs.sort((a, b) => N.num(b.valorAtual) - N.num(a.valorAtual)).map((i) => {
        const g = N.num(i.valorAtual) - N.num(i.valorAplicado); const meta = i.metaId && N.get('metas', i.metaId);
        return `<article class="inv"><header><div><b>${esc(i.nome)}</b><small>${esc(i.tipo)}${i.instituicao ? ' · ' + esc(i.instituicao) : ''}${i.rentabilidade ? ' · ' + esc(i.rentabilidade) : ''}</small></div>${N.pchip(i.dono)}</header>
          <div class="inv-mid"><div><small>Atual</small><b>${$m(i.valorAtual)}</b><span class="${g >= 0 ? 'pos' : 'neg'}">${g >= 0 ? '+' : ''}${$m(g)}</span></div>${N.spark((i.historico || []).map((h) => N.num(h.valor)))}</div>
          <div class="inv-meta">${i.vencimento ? `<span>${I('calendar', 12)} vence ${N.fmtDate(i.vencimento, 'full')}</span>` : ''}${i.liquidez ? `<span>${I('clock', 12)} ${esc(i.liquidez)}</span>` : ''}${meta ? `<span>${I('target', 12)} ${esc(meta.nome)}</span>` : ''}</div>
          <footer>${btn('Atualizar valor', 'invAtualizar', `data-id="${i.id}"`, 'ghost sm', 'refresh')}${btn('Aportar', 'invAportar', `data-id="${i.id}"`, 'ghost sm', 'plus')}${btn('Resgatar', 'invResgatar', `data-id="${i.id}"`, 'ghost sm', 'download')}<button class="icon-btn sm" data-act="editInv" data-id="${i.id}" aria-label="Editar">${I('edit', 16)}</button></footer></article>`;
      }).join('')}</div>
      ${card('Por tipo', N.barsH(Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))) + `<p class="muted small">Atualize os valores de vez em quando (uma vez por mês já ajuda) para ver a evolução.</p>`, { icon: 'pie' })}</div>` : N.empty('trend', 'Nenhum investimento', 'Cadastre CDB, Tesouro, ações, previdência… e acompanhe o rendimento.', btn('Novo investimento', 'novoInv', '', 'primary sm', 'plus'))) +
      (resg.length ? `<details class="arq"><summary>Resgatados (${resg.length})</summary><div class="list card-list">${resg.map((i) => `<div class="row"><button class="row-main" data-act="editInv" data-id="${i.id}"><span class="row-t">${esc(i.nome)}</span><span class="row-m">resgatado ${N.fmtDate(i.resgatadoEm, 'full')}</span></button></div>`).join('')}</div></details>` : '');
  };

  /* ---------- DÍVIDAS ---------- */
  N.views.dividas = () => {
    const ds = N.all('dividas').filter((d) => !d.quitada), q = N.all('dividas').filter((d) => d.quitada);
    const total = ds.reduce((s, d) => s + N.num(d.saldoDevedor), 0), mensal = ds.reduce((s, d) => s + N.num(d.valorParcela), 0);
    const ac = N.acertos().filter((a) => a.total > 0);
    return head('Dívidas e financiamentos', `Com terceiros <b>${$m(total)}</b> · parcelas por mês <b>${$m(mensal)}</b>${ac.length ? ` · entre vocês <b>${$m(ac.reduce((s, a) => s + a.total, 0))}</b>` : ''}`, btn('Nova dívida', 'novaDivida', '', 'primary', 'plus')) +
      (ac.length ? `<section class="card" style="margin-bottom:18px"><header class="card-h"><h2>${I('users', 18)}Entre vocês</h2></header><div class="card-b acertos">${ac.map((a) => `<div class="acerto row-like"><div class="ac-who">${N.pchip(a.de)} deve a ${N.pchip(a.para)}</div><b class="ac-v">${$m(a.total)}</b><small class="muted">${a.nGastos} gasto(s) no ${esc(a.cartao.nome)}${a.pagos ? ' · ' + $m(a.gastos) + ' − ' + $m(a.pagos) + ' já pagos' : ''}</small><span class="sp"></span>${btn('Ver itens', 'verAcerto', `data-id="${a.cartao.id}"`, 'ghost sm')}${btn('Registrar pagamento', 'pagarAcerto', `data-k="${esc(a.de + '→' + a.para + '|' + a.cartao.id)}"`, 'primary sm', 'plus')}</div>`).join('')}<p class="muted small">Dívida entre vocês dois não entra no patrimônio do casal: o que sai de um entra no outro.</p></div></section>` : '') +
      (ds.length ? `<div class="acc-grid">${ds.map((d) => {
        const orig = N.num(d.valorTotal) || N.num(d.saldoDevedor); const pago = orig ? 1 - N.num(d.saldoDevedor) / orig : 0;
        const prox = d.diaVencimento ? N.proximaData(d.diaVencimento) : '';
        const fimEm = N.num(d.parcelasRestantes) ? N.monthLabel(N.addMonths(N.curYM(), N.num(d.parcelasRestantes) - 1), true) : '';
        return `<article class="acc debt"><header><span class="acc-ic">${I('debt', 18)}</span><div><b>${esc(d.nome)}</b><small>${esc(d.credor || '')}${d.juros ? ' · ' + String(d.juros).replace('.', ',') + '% a.m.' : ''}</small></div>${N.pchip(d.dono)}</header>
          <div class="acc-v"><small>Saldo devedor</small>${$m(d.saldoDevedor)}</div>
          ${N.progress(pago)}<small class="muted">${N.pct(pago)} quitado${d.totalParcelas ? ` · ${N.num(d.totalParcelas) - N.num(d.parcelasRestantes)}/${d.totalParcelas} parcelas` : ''}${fimEm ? ' · termina ' + fimEm : ''}</small>
          <div class="inv-meta">${d.valorParcela ? `<span>Parcela ${$m(d.valorParcela)}</span>` : ''}${prox ? `<span>${I('calendar', 12)} próxima ${N.fmtDate(prox, 'rel')}</span>` : ''}</div>
          <footer>${btn('Registrar pagamento', 'pagarDivida', `data-id="${d.id}"`, 'primary sm', 'check')}<button class="icon-btn sm" data-act="editDivida" data-id="${d.id}" aria-label="Editar">${I('edit', 16)}</button></footer></article>`;
      }).join('')}</div>` : N.empty('debt', 'Nenhuma dívida em aberto', 'Financiamentos, empréstimos, parcelamentos longos… cadastre para ver quando terminam.', btn('Nova dívida', 'novaDivida', '', 'primary sm', 'plus'))) +
      (q.length ? `<details class="arq"><summary>Quitadas (${q.length}) 🎉</summary><div class="list card-list">${q.map((d) => `<div class="row done"><button class="row-main" data-act="editDivida" data-id="${d.id}"><span class="row-t">${esc(d.nome)}</span><span class="row-m">${esc(d.credor || '')}</span></button></div>`).join('')}</div></details>` : '');
  };

  /* ---------- METAS ---------- */
  N.views.metas = () => {
    const ms = N.all('metas');
    return head('Metas', 'O que vocês estão construindo juntos', btn('Nova meta', 'novaMeta', '', 'primary', 'plus')) +
      (ms.length ? `<div class="acc-grid metas">${ms.map((m) => {
        const at = N.metaAtual(m), alvo = N.num(m.valorAlvo), p = alvo ? at / alvo : 0, mens = N.metaMensal(m);
        const invs = N.all('investimentos').filter((i) => i.metaId === m.id && !i.resgatado);
        return `<article class="acc meta c-${m.cor || 'mint'}"><div class="meta-top">${N.ring(p, 76)}<div><b>${esc(m.nome)}</b><small>${$m(at)} de ${$m(alvo)}</small>${m.prazo ? `<small>${I('calendar', 12)} até ${N.monthLabel(N.ym(m.prazo))}</small>` : ''}</div></div>
          ${p >= 1 ? `<p class="ok-t">${I('check', 14)} Meta atingida!</p>` : mens ? `<p class="hint-t">Guardando <b>${$m(mens)}</b> por mês vocês chegam lá no prazo.</p>` : `<p class="hint-t">Faltam ${$m(alvo - at)}.</p>`}
          ${invs.length ? `<small class="muted">Inclui ${invs.length} investimento(s) ligado(s)</small>` : ''}
          ${m.notas ? `<p class="notes">${esc(m.notas)}</p>` : ''}
          <footer>${btn('Guardar valor', 'metaAportar', `data-id="${m.id}"`, 'primary sm', 'plus')}<button class="icon-btn sm" data-act="editMeta" data-id="${m.id}" aria-label="Editar">${I('edit', 16)}</button></footer></article>`;
      }).join('')}</div>` : N.empty('target', 'Nenhuma meta ainda', 'Defina um valor e um prazo — o app calcula quanto guardar por mês.', btn('Criar meta', 'novaMeta', '', 'primary sm', 'plus')));
  };

  /* ---------- PLANEJAMENTO ---------- */
  N.views.planejamento = () => {
    const ym = N.state.mes, res = N.resumoMes(ym);
    const cats = [...new Set([...N.catsDespesa(), ...Object.keys(res.porCat)])];
    const rows = cats.map((c) => ({ c, lim: N.orcamentoLimite(c), g: res.porCat[c] || 0 })).filter((r) => r.lim || r.g).sort((a, b) => b.g - a.g || b.lim - a.lim);
    const semOrc = cats.filter((c) => !N.orcamentoLimite(c) && !res.porCat[c]);
    const totLim = rows.reduce((s, r) => s + r.lim, 0);
    const rec = N.all('recorrentes').sort((a, b) => N.num(a.dia) - N.num(b.dia));
    const proj = N.projecao(6);
    const hist = []; for (let i = 5; i >= 0; i--) { const m = N.addMonths(N.curYM(), -i); const r = N.resumoMes(m); hist.push({ label: N.monthLabel(m, true), a: r.receitas, b: r.despesas }); }
    return head('Planejamento', 'Orçamento, contas fixas e o que vem pela frente') + `
      <div class="toolbar">${monthNav(ym, 'mes')}<div class="sum-chips"><span class="sc"><small>Orçado</small><b>${$m(totLim)}</b></span><span class="sc"><small>Gasto</small><b class="neg">${$m(res.despesas)}</b></span><span class="sc"><small>Disponível</small><b class="${totLim - res.despesas >= 0 ? 'pos' : 'neg'}">${$m(totLim - res.despesas)}</b></span></div></div>
      <div class="grid g-2">
        ${card('Orçamento por categoria', `<div class="orc-table">${rows.map((r) => `<button class="orc-row ${r.lim && r.g > r.lim ? 'over' : ''}" data-act="editOrc" data-c="${esc(r.c)}"><span class="o-c">${r.lim && r.g > r.lim ? I('alert', 13) : ''}${esc(r.c)}</span><span class="o-v">${$m(r.g)} <small>/ ${r.lim ? $m(r.lim) : 'sem limite'}</small></span>${N.progress(r.lim ? r.g / r.lim : 0, r.lim && r.g > r.lim ? 'over' : r.lim && r.g / r.lim > 0.8 ? 'warn' : '')}</button>`).join('') || '<p class="muted small">Nenhum orçamento ainda.</p>'}</div>
          ${semOrc.length ? `<div class="chip-row"><small class="muted">Definir limite:</small>${semOrc.map((c) => `<button class="chip" data-act="editOrc" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}`, { icon: 'pie' })}
        ${card('Contas fixas do mês', rec.length ? `<div class="list">${rec.map((r) => `<div class="row ${r.ativo === false ? 'off' : ''}"><span class="dia-b">${r.dia || '–'}</span><button class="row-main" data-act="editRec" data-id="${r.id}"><span class="row-t">${esc(r.descricao)}${r.ativo === false ? ' <span class="tag">pausada</span>' : ''}</span><span class="row-m">${[r.categoria, contaNome(r.contaId)].filter(Boolean).map(esc).join(' · ')} ${N.pchip(r.quem)}</span></button><span class="row-v ${r.tipo === 'receita' ? 'pos' : 'neg'}">${$m(r.valor)}</span></div>`).join('')}</div>
          <div class="totline"><span>Fixas: receitas ${$m(rec.filter((r) => r.ativo !== false && r.tipo === 'receita').reduce((s, r) => s + N.num(r.valor), 0))}</span><span>despesas ${$m(rec.filter((r) => r.ativo !== false && r.tipo !== 'receita').reduce((s, r) => s + N.num(r.valor), 0))}</span></div>` : N.empty('repeat', 'Sem contas fixas', 'Aluguel, internet, salário… cadastre uma vez e elas aparecem todo mês.'), { icon: 'repeat', action: btn('Nova', 'novaRec', '', 'ghost sm', 'plus') })}
      </div>
      <div class="grid g-2">
        ${card('Projeção dos próximos 6 meses', `<table class="tbl"><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Saldo do mês</th><th>Em contas</th></tr></thead><tbody>${proj.map((p) => `<tr><td>${N.monthLabel(p.ym, true)}</td><td class="pos">${$m(p.receitas)}</td><td class="neg">${$m(p.despesas)}</td><td class="${p.saldo >= 0 ? 'pos' : 'neg'}">${$m(p.saldo)}</td><td><b class="${p.acumulado >= 0 ? '' : 'neg'}">${$m(p.acumulado)}</b></td></tr>`).join('')}</tbody></table>
          <p class="muted small">Parte do saldo atual em contas e soma contas fixas, lançamentos já agendados (inclui parcelas) e parcelas de dívidas. Gastos de cartão entram no mês da compra.</p>`, { icon: 'trend' })}
        ${card('Últimos 6 meses', N.colChart(hist, { aLabel: 'Receitas', bLabel: 'Despesas', title: 'Receitas e despesas dos últimos 6 meses' }), { icon: 'receipt' })}
      </div>`;
  };

  /* ---------- TAREFAS ---------- */
  N.views.tarefas = () => {
    const tab = N.state.tTab, quem = N.state.tQuem, lista = N.state.tLista, hoje = N.today();
    let ts = N.all('tarefas').filter((t) => (!quem || t.responsavel === quem || t.responsavel === 'Ambos') && (!lista || t.lista === lista));
    const pend = ts.filter((t) => !t.feito), feitas = ts.filter((t) => t.feito);
    const listas = [...new Set(N.all('tarefas').map((t) => t.lista).filter(Boolean))];
    const prioN = { alta: 0, media: 1, baixa: 2 };
    const sortP = (a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999') || (prioN[a.prioridade] ?? 1) - (prioN[b.prioridade] ?? 1);
    let body = '';
    if (tab === 'feitas') {
      const fs = feitas.sort((a, b) => (b.feitoEm || '').localeCompare(a.feitoEm || ''));
      body = fs.length ? `<div class="list card-list">${fs.slice(0, 100).map(tarefaRow).join('')}</div>${fs.length > 100 ? '<p class="muted small">Mostrando as 100 mais recentes.</p>' : ''}` : N.empty('tasks', 'Nada concluído ainda', '');
    } else {
      const grupos = [
        ['Atrasadas', pend.filter((t) => t.prazo && t.prazo < hoje)],
        ['Hoje', pend.filter((t) => t.prazo === hoje)],
        ['Próximos 7 dias', pend.filter((t) => t.prazo > hoje && t.prazo <= N.addDays(hoje, 7))],
        ['Mais pra frente', pend.filter((t) => t.prazo > N.addDays(hoje, 7))],
        ['Sem prazo', pend.filter((t) => !t.prazo)],
      ].filter(([, a]) => a.length);
      body = grupos.length ? grupos.map(([nome, a]) => `<section class="day-group"><h3 class="day-h"><span>${nome}</span><em>${a.length}</em></h3><div class="list card-list">${a.sort(sortP).map(tarefaRow).join('')}</div></section>`).join('') : N.empty('tasks', 'Nenhuma tarefa pendente', 'Escreva acima e aperte Enter para criar uma tarefa.');
    }
    return head('Tarefas', `${pend.length} pendente${pend.length === 1 ? '' : 's'} · ${feitas.length} feita${feitas.length === 1 ? '' : 's'}`, btn('Nova tarefa', 'novaTarefa', '', 'primary', 'plus')) + `
      <div class="quick big"><span>${I('plus', 18)}</span><input data-quick="tarefa-livre" placeholder="Adicionar tarefa… (Enter para salvar)" aria-label="Nova tarefa"></div>
      <div class="filters">
        <div class="seg small">${[['pendentes', 'Pendentes'], ['feitas', 'Feitas']].map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-act="tTab" data-v="${v}">${l}</button>`).join('')}</div>
        <div class="seg small">${[['', 'Todos'], ...N.pessoas().map((p) => [p, p])].map(([v, l]) => `<button class="${quem === v ? 'on' : ''}" data-act="tQuem" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>
        ${listas.length ? `<select data-tlista aria-label="Lista"><option value="">Todas as listas</option>${listas.map((l) => `<option ${lista === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}
      </div>${body}`;
  };

  /* ---------- AGENDA ---------- */
  N.views.agenda = () => {
    const ym = N.state.agMes, dia = N.state.agDia, hoje = N.today();
    const first = N.parseDate(ym + '-01'), dow = first.getDay(), dim = N.daysInMonth(ym);
    const cells = [];
    for (let i = 0; i < dow; i++) cells.push('<div class="cal-c empty"></div>');
    for (let d = 1; d <= dim; d++) {
      const ds = N.dateInMonth(ym, d), it = N.itensDoDia(ds);
      const dots = [...it.eventos.slice(0, 3).map((e) => `<i class="dot ev c-${e.cor || 'none'}"></i>`), it.venc.length ? '<i class="dot venc"></i>' : '', it.tarefas.filter((t) => !t.feito).length ? '<i class="dot tar"></i>' : ''].join('');
      cells.push(`<button class="cal-c ${ds === hoje ? 'today' : ''} ${ds === dia ? 'sel' : ''}" data-act="agDia" data-v="${ds}" aria-label="${N.fmtDate(ds, 'long')}"><span>${d}</span><div class="dots">${dots}</div>${it.eventos[0] ? `<small class="cal-ev">${esc(it.eventos[0].titulo)}</small>` : ''}</button>`);
    }
    const it = N.itensDoDia(dia);
    const proxDias = []; for (let i = 0; i < 21; i++) { const d = N.addDays(hoje, i); const evs = N.all('eventos').filter((e) => N.eventoNoDia(e, d)); if (evs.length) proxDias.push([d, evs]); }
    return head('Agenda', 'Compromissos, vencimentos e tarefas no mesmo lugar', btn('Novo evento', 'novoEvento', `data-d="${dia}"`, 'primary', 'plus')) + `
      <div class="grid g-cal">
        <section class="card cal">
          <div class="toolbar">${monthNav(ym, 'agMes')}<div class="legend"><span><i class="dot ev"></i>Eventos</span><span><i class="dot venc"></i>Vencimentos</span><span><i class="dot tar"></i>Tarefas</span></div></div>
          <div class="cal-g">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => `<div class="cal-w">${d}</div>`).join('')}${cells.join('')}</div>
        </section>
        <section class="card day-panel">
          <header class="card-h"><h2>${N.fmtDate(dia, 'long').replace(/^./, (c) => c.toUpperCase())}</h2>${btn('Evento', 'novoEvento', `data-d="${dia}"`, 'ghost sm', 'plus')}</header>
          <div class="card-b">
            ${it.eventos.length ? `<div class="agenda-mini">${it.eventos.map((e) => `<button class="ag-item c-${e.cor || 'none'}" data-act="editEvento" data-id="${e.id}"><span class="ag-d"><b>${e.hora || '—'}</b>${e.horaFim ? 'até ' + e.horaFim : e.hora ? '' : 'dia todo'}</span><span class="ag-t"><b>${esc(e.titulo)}</b><small>${[e.local, e.quem].filter(Boolean).map(esc).join(' · ')}${e.repetir && e.repetir !== 'nao' ? ' · repete' : ''}</small></span>${e.lembrete !== '' && e.lembrete !== undefined ? I('bell', 14) : ''}</button>`).join('')}</div>` : '<p class="muted small">Nenhum evento.</p>'}
            ${it.venc.length ? `<h4 class="mini-h">Vencimentos</h4><div class="list">${it.venc.map((v) => `<div class="row ${v.pago ? 'done' : ''}">${v.kind === 'lanc' ? tick(v.pago, 'pago', v.ref.id) : `<span class="tick-sp">${I(v.kind === 'fatura' ? 'card' : 'debt', 15)}</span>`}<div class="row-main static"><span class="row-t">${esc(v.titulo)}</span></div><span class="row-v ${v.tipo === 'receita' ? 'pos' : 'neg'}">${$m(v.valor)}</span></div>`).join('')}</div>` : ''}
            ${it.tarefas.length ? `<h4 class="mini-h">Tarefas</h4><div class="list">${it.tarefas.map(tarefaRow).join('')}</div>` : ''}
          </div>
        </section>
      </div>
      ${card('Próximas 3 semanas', proxDias.length ? `<div class="upcoming">${proxDias.map(([d, evs]) => `<div class="up-day"><span class="up-d">${N.fmtDate(d, 'rel').replace(/^./, (c) => c.toUpperCase())}<small>${N.fmtDate(d)}</small></span><div>${evs.map((e) => `<button class="up-ev c-${e.cor || 'none'}" data-act="editEvento" data-id="${e.id}">${e.hora ? `<b>${e.hora}</b>` : ''}${esc(e.titulo)}</button>`).join('')}</div></div>`).join('')}</div>` : '<p class="muted small">Nada marcado.</p>', { icon: 'clock' })}`;
  };

  /* ---------- NOTAS ---------- */
  N.views.notas = () => {
    const ns = N.all('notas').sort((a, b) => (b.fixada ? 1 : 0) - (a.fixada ? 1 : 0) || b.updatedAt - a.updatedAt);
    return head('Anotações', 'Recados, listas, ideias e combinados', btn('Nova anotação', 'novaNota', '', 'primary', 'plus')) +
      (ns.length ? `<div class="notes-grid">${ns.map((n) => `<button class="note-card c-${n.cor || 'none'}" data-act="editNota" data-id="${n.id}">${n.fixada ? `<span class="pin-ic">${I('tack', 14)}</span>` : ''}${n.titulo ? `<b>${esc(n.titulo)}</b>` : ''}<p>${esc(n.texto || '')}</p><small>${esc(n.autor || '')} · ${new Date(n.updatedAt).toLocaleDateString('pt-BR')}</small></button>`).join('')}</div>` : N.empty('note', 'Nenhuma anotação', 'Lista de presentes, combinados, ideias para a casa — o que precisar ficar à vista dos dois.', btn('Nova anotação', 'novaNota', '', 'primary sm', 'plus')));
  };

  /* ---------- ALERTAS & GATILHOS ---------- */
  N.views.alertas = () => {
    const c = N.cfg(), gs = N.all('gatilhos'), hits = N.avaliarGatilhos();
    const topicoOk = !!c.ntfyTopic;
    return head('Alertas e gatilhos', 'Push no celular e no computador, mesmo com o app fechado') + `
      <div class="grid g-2">
        ${card('Push (ntfy)', `
          <p class="muted small">O servidor (sua planilha Google) confere a cada 5 minutos o que vence, os alarmes e os gatilhos, e manda o aviso pelo app gratuito <b>ntfy</b>. Cada um instala o ntfy e assina o tópico abaixo.</p>
          <div class="kv"><span>Tópico do casal</span><b>${topicoOk ? `<code>${esc(c.ntfyTopic)}</code>` : '<em class="warn-t">não configurado</em>'}</b></div>
          ${N.pessoas().map((p) => `<div class="kv"><span>Tópico só de ${esc(p)}</span><b>${c.ntfyTopics && c.ntfyTopics[p] ? `<code>${esc(c.ntfyTopics[p])}</code>` : '<em class="muted">usa o do casal</em>'}</b></div>`).join('')}
          <div class="kv"><span>Valores nas notificações</span><b>${c.ocultarValores ? 'ocultos' : 'visíveis'}</b></div>
          <div class="btn-row">${btn(topicoOk ? 'Configurar' : 'Configurar push', 'cfgPush', '', topicoOk ? 'ghost sm' : 'primary sm', 'sliders')}${topicoOk ? btn('Enviar teste', 'testePush', '', 'ghost sm', 'send') + `<a class="btn ghost sm" href="https://ntfy.sh/${encodeURIComponent(c.ntfyTopic)}" target="_blank" rel="noopener">${I('link', 16)}Abrir no ntfy</a>` : ''}</div>
          ${!N.isConnected() ? `<p class="warn-box">${I('alert', 15)} O push com app fechado precisa da sincronização com o Google Planilhas ligada (em Ajustes).</p>` : ''}`, { icon: 'bell' })}
        ${card('Avisos automáticos', `
          <div class="kv"><span>Vencimentos</span><b>${(c.diasAntes || []).sort((a, b) => b - a).map((d) => d === 0 ? 'no dia' : d === 1 ? '1 dia antes' : d + ' dias antes').join(', ') || 'desligado'}</b></div>
          <div class="kv"><span>Horário dos avisos</span><b>${c.horaAviso}h</b></div>
          <div class="kv"><span>Lançamentos, contas pagas e Pix</span><b>${c.avisosAtividade !== false ? 'avisa na hora' : 'desligado'}</b></div>
          <div class="kv"><span>Resumo do dia</span><b>${c.resumoDiario ? 'ligado (' + c.horaAviso + 'h)' : 'desligado'}</b></div>
          <div class="kv"><span>Alarmes de tarefas e lembretes de eventos</span><b>sempre</b></div>
          <div class="btn-row">${btn('Ajustar', 'cfgAvisos', '', 'ghost sm', 'sliders')}</div>
          <hr><div class="kv"><span>Notificar também com o app aberto neste aparelho</span><b>${N.local.localNotify && 'Notification' in window && Notification.permission === 'granted' ? 'ligado' : 'desligado'}</b></div>
          <div class="btn-row">${btn(N.local.localNotify ? 'Desligar' : 'Ligar neste aparelho', 'localNotify', '', 'ghost sm', 'bell')}</div>`, { icon: 'clock' })}
      </div>
      ${hits.length ? `<div class="alerts">${hits.map((a) => `<div class="alert">${I('zap', 16)}<span>${esc(a.msg)}</span></div>`).join('')}</div>` : ''}
      ${card('Gatilhos personalizados', gs.length ? `<div class="list">${gs.map((g) => {
        const desc = g.tipo === 'orcamento' ? `${esc(g.categoria)} passar de ${g.percentual}% do orçamento` : g.tipo === 'gastoMes' ? `gasto do mês passar de ${$m(g.valor)}` : g.tipo === 'saldo' ? `${esc(contaNome(g.contaId))} ficar abaixo de ${$m(g.valor)}` : g.tipo === 'fatura' ? `fatura ${esc(contaNome(g.contaId))} passar de ${$m(g.valor)}` : `meta “${esc((N.get('metas', g.metaId) || {}).nome || '?')}” for atingida`;
        const on = hits.some((h) => h.gatilho.id === g.id);
        return `<div class="row ${g.ativo === false ? 'off' : ''}"><span class="tick-sp ${on ? 'hot' : ''}">${I('zap', 16)}</span><button class="row-main" data-act="editGat" data-id="${g.id}"><span class="row-t">${esc(g.nome || 'Avisar quando ' + desc)}</span><span class="row-m">${g.nome ? 'quando ' + desc + ' · ' : ''}para ${esc(g.para || 'Ambos')}${g.ativo === false ? ' · pausado' : ''}${on ? ' · <b class="warn-t">disparado agora</b>' : ''}</span></button></div>`;
      }).join('')}</div>` : N.empty('zap', 'Nenhum gatilho', 'Ex.: “avise quando Alimentação fora passar de 80% do orçamento” ou “quando a conta corrente ficar abaixo de R$ 500”.'), { icon: 'zap', action: btn('Novo gatilho', 'novoGat', '', 'primary sm', 'plus') })}`;
  };

  /* ---------- AJUSTES ---------- */
  N.views.ajustes = () => {
    const c = N.cfg(), s = N.syncState;
    const st = !N.isConnected() ? '<span class="tag">só neste aparelho</span>' : s.status === 'error' ? `<span class="tag warn">erro</span>` : s.status === 'syncing' ? '<span class="tag info">sincronizando…</span>' : '<span class="tag ok">conectado</span>';
    return head('Ajustes', 'Oikos v' + N.VERSION) + `
      <div class="grid g-2">
        ${card('Quem está usando este aparelho', `<div class="seg">${N.pessoas().map((p) => `<button class="${N.me() === p ? 'on' : ''}" data-act="setUser" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div><p class="muted small">Usado para “quem lançou”, saudação e para quem vão as tarefas criadas aqui.</p>
          <div class="kv"><span>Nomes</span><b>${N.pessoas().map(esc).join(' e ')}</b></div>${btn('Editar nomes', 'cfgNomes', '', 'ghost sm', 'edit')}`, { icon: 'user' })}
        ${card('Sincronização (Google Planilhas)', `<div class="kv"><span>Status</span><b>${st}</b></div>
          ${N.isConnected() ? `<div class="kv"><span>Última sincronização</span><b>${N.local.lastSync ? new Date(N.local.lastSync).toLocaleString('pt-BR') : '—'}</b></div><div class="kv"><span>Alterações a enviar</span><b>${Object.keys(N.pending).length}</b></div>` : ''}
          ${s.status === 'error' ? `<p class="warn-box">${I('alert', 15)} ${esc(s.error)}</p>` : ''}
          <div class="btn-row">${btn(N.isConnected() ? 'Alterar conexão' : 'Conectar', 'cfgSync', '', N.isConnected() ? 'ghost sm' : 'primary sm', 'link')}${N.isConnected() ? btn('Sincronizar agora', 'syncNow', '', 'ghost sm', 'refresh') + btn('Convidar ' + (N.pessoas().find((p) => p !== N.me()) || ''), 'convite', '', 'primary sm', 'send') : ''}</div>
          <p class="muted small">Sem conexão, tudo funciona normalmente, mas os dados ficam só neste aparelho. O passo a passo está no LEIA-ME.</p>`, { icon: 'cloud' })}
        ${card('Aparência', `<div class="seg">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => `<button class="${N.local.theme === v ? 'on' : ''}" data-act="setTheme" data-v="${v}">${l}</button>`).join('')}</div>`, { icon: 'sun' })}
        ${card('Clima', `<div class="kv"><span>Cidade</span><b>${esc(c.cidade)}</b></div><div class="btn-row">${btn('Trocar cidade', 'cfgCidade', '', 'ghost sm', 'pin')}${btn('Usar minha localização', 'geoCidade', '', 'ghost sm', 'pin')}</div><p class="muted small">Previsão de Open-Meteo, sem cadastro.</p>`, { icon: 'sun' })}
        ${card('Categorias e listas', `<div class="kv"><span>Despesas</span><b class="wrap">${c.catDespesa.map(esc).join(', ')}</b></div><div class="kv"><span>Receitas</span><b class="wrap">${c.catReceita.map(esc).join(', ')}</b></div><div class="kv"><span>Listas de tarefas</span><b class="wrap">${c.listasTarefa.map(esc).join(', ')}</b></div>${btn('Editar', 'cfgCats', '', 'ghost sm', 'edit')}`, { icon: 'grid' })}
        ${card('Dados', `<div class="btn-col">
            ${btn('Importar planilha (Excel/CSV)', 'importarPlanilha', '', 'ghost', 'upload')}
            ${btn('Exportar lançamentos (CSV para Excel)', 'exportCSV', '', 'ghost', 'download')}
            ${btn('Baixar backup completo (JSON)', 'backup', '', 'ghost', 'download')}
            ${btn('Restaurar backup', 'restaurar', '', 'ghost', 'upload')}
            ${btn('Apagar dados deste aparelho', 'resetLocal', '', 'ghost danger-text', 'trash')}
          </div><p class="muted small">A importação traz a planilha do cartão (ou qualquer extrato) como lançamentos. Reimportar o mesmo arquivo não duplica.</p>`, { icon: 'download' })}
        ${card('Instalar o app', `<p class="small">No <b>celular</b>: abra o link no Chrome (Android) ou Safari (iPhone) e toque em <b>Adicionar à tela inicial</b>. No <b>computador</b>: no Chrome ou Edge, clique no ícone de instalar na barra de endereço.</p>${N.installEvt ? btn('Instalar agora', 'instalar', '', 'primary sm', 'install') : ''}`, { icon: 'install' })}
      </div>`;
  };
})();
