/* Oikos — formulários e ações de cada tipo de registro */
'use strict';
(function () {
  const N = window.N;
  N.forms = {};
  const quemOpts = (withAmbos = true) => [...N.pessoas(), ...(withAmbos ? ['Ambos'] : [])].map((p) => ({ v: p, l: p }));
  const contaOpts = (filter) => N.all('contas').filter((c) => !c.arquivada && (!filter || filter(c))).map((c) => ({ v: c.id, l: c.nome + (N.isCartao(c) ? ' (cartão' + (c.dono ? ' · ' + c.dono : '') + ')' : '') }));
  const cats = () => { const c = N.cfg(); const usadas = N.all('lancamentos').map((l) => l.categoria).filter(Boolean); return [...new Set([...c.catDespesa, ...c.catReceita, ...usadas])]; };
  N.catsDespesa = () => { const c = N.cfg(); const usadas = N.all('lancamentos').filter((l) => l.tipo === 'despesa').map((l) => l.categoria).filter(Boolean); return [...new Set([...c.catDespesa, ...usadas])]; };
  const undoDelete = (col, id, label) => { N.del(col, id); N.toast(label + ' excluído', 'info', { label: 'Desfazer', fn: () => N.save(col, { id, deleted: false }) }); };
  N.undoDelete = undoDelete;

  /* ---------- lançamentos ---------- */
  N.forms.lancamento = (rec, defaults = {}) => {
    const isNew = !rec;
    const v = Object.assign({ tipo: 'despesa', data: N.today(), quem: N.me(), pago: false, filhos: [] }, defaults, rec || {});
    const cartaoAlheio = (x) => { const c = N.get('contas', x.contaId); return c && N.isCartao(c) && c.dono && c.dono !== 'Ambos' && x.quem && x.quem !== 'Ambos' && x.quem !== c.dono; };
    const fields = [
      { name: 'tipo', type: 'seg', options: [{ v: 'despesa', l: 'Despesa' }, { v: 'receita', l: 'Receita' }, { v: 'transferencia', l: 'Transferência' }].concat(v.tipo === 'ajuste' ? [{ v: 'ajuste', l: 'Ajuste' }] : []).concat(v.tipo === 'acerto' ? [{ v: 'acerto', l: 'Pagamento de acerto' }] : []) },
      { name: 'descricao', label: 'Descrição', required: true, placeholder: 'Ex.: Mercado, conta de luz, salário…' },
      { name: 'valor', label: 'Valor', type: 'money', half: true, hint: v.tipo === 'ajuste' ? 'Pode ser negativo.' : '' },
      { name: 'data', label: 'Data / vencimento', type: 'date', half: true, required: true },
      { name: 'contaId', label: 'Conta ou cartão', type: 'select', empty: '— sem conta —', options: () => contaOpts(), half: true, show: (x) => x.tipo !== 'transferencia' },
      { name: 'contaId2', label: 'De (origem)', type: 'select', empty: '— escolha —', options: () => contaOpts((c) => !N.isCartao(c)), half: true, show: (x) => x.tipo === 'transferencia' },
      { name: 'contaDestinoId', label: 'Para (destino)', type: 'select', empty: '— escolha —', options: () => contaOpts(), half: true, show: (x) => x.tipo === 'transferencia' },
      { name: 'categoria', label: 'Categoria', list: cats(), half: true, show: (x) => x.tipo === 'despesa' || x.tipo === 'receita', placeholder: 'Escolha ou digite' },
      { name: 'quem', label: 'Quem', type: 'seg', options: quemOpts() },
      { name: 'pago', type: 'toggle', text: 'Pago / recebido', half: true },
      { name: 'acertado', type: 'toggle', text: 'Já acertado entre vocês', half: true, show: cartaoAlheio, hint: 'Gasto no cartão da outra pessoa: marque quando devolver o valor.' },
    ];
    if (isNew) fields.push(
      { name: 'parcelas', label: 'Parcelar em', type: 'number', min: 1, max: 72, default: 1, half: true, show: (x) => x.tipo === 'despesa' && !x.fixo, hint: 'O valor acima é o total; ele é dividido.' },
      { name: 'fixo', type: 'toggle', text: 'Repetir todo mês (conta fixa)', half: true, show: (x) => x.tipo !== 'transferencia' && !(N.num(x.parcelas) > 1) },
    );
    fields.push(
      { name: 'alarme', label: 'Lembrete (push)', type: 'datetime', half: true, hint: 'Além dos avisos automáticos de vencimento.' },
      { name: 'filhos', label: 'Itens / gastos filhos', type: 'items', withValue: true, addLabel: 'Adicionar item', emptyText: 'Detalhe a compra em itens, se quiser. Se o valor ficar vazio, vale a soma dos itens.' },
      { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
    );
    if (v.tipo === 'transferencia') v.contaId2 = v.contaId;
    N.form({
      title: isNew ? 'Novo lançamento' : 'Editar lançamento', fields, value: v,
      onDelete: isNew ? null : () => undoDelete('lancamentos', v.id, 'Lançamento'),
      onSave: (x) => {
        if (x.tipo === 'transferencia') { x.contaId = x.contaId2; if (!x.contaId || !x.contaDestinoId) { N.toast('Escolha as duas contas da transferência', 'err'); return false; } }
        delete x.contaId2;
        const soma = (x.filhos || []).reduce((s, f) => s + N.num(f.valor), 0);
        if (!N.num(x.valor) && !soma) { N.toast('Informe o valor ou os itens', 'err'); return false; }
        if (x.valor === '') x.valor = 0;
        if (x.tipo !== 'despesa' || !cartaoAlheio(x)) delete x.acertado;
        const n = Math.max(1, Math.min(72, parseInt(x.parcelas, 10) || 1));
        const fixo = x.fixo; delete x.parcelas; delete x.fixo;
        if (isNew && fixo) {
          const r = N.save('recorrentes', { descricao: x.descricao, valor: N.num(x.valor) || soma, tipo: x.tipo, categoria: x.categoria, contaId: x.contaId, quem: x.quem, dia: N.parseDate(x.data).getDate(), inicio: x.data, ativo: true, notas: x.notas });
          const id = 'rc_' + r.id + '_' + N.ym(x.data);
          N.save('lancamentos', Object.assign({}, x, { id, recorrenteId: r.id }));
          N.gerarRecorrentes();
          N.toast('Conta fixa criada — ela aparece todo mês', 'ok');
          return;
        }
        if (isNew && n > 1) {
          const total = N.num(x.valor) || soma, parte = Math.floor(total / n * 100) / 100, resto = N.round2(total - parte * n);
          const g = N.uid('pg');
          for (let i = 0; i < n; i++) {
            N.save('lancamentos', Object.assign({}, x, { id: undefined, grupo: g, parcela: (i + 1) + '/' + n, valor: N.round2(parte + (i === 0 ? resto : 0)), data: N.dateInMonth(N.addMonths(N.ym(x.data), i), N.parseDate(x.data).getDate()), pago: i === 0 ? x.pago : false, filhos: i === 0 ? x.filhos : [] }), { silent: true });
          }
          N.emit('change', { col: 'lancamentos' });
          N.toast(n + ' parcelas criadas', 'ok');
          return;
        }
        N.save('lancamentos', x);
      },
    });
  };
  N.togglePago = (id) => {
    const l = N.get('lancamentos', id); if (!l) return;
    N.save('lancamentos', { id, pago: !l.pago, pagoEm: !l.pago ? N.today() : '' });
  };

  /* ---------- contas e cartões ---------- */
  N.forms.conta = (rec, defaults = {}) => {
    const isNew = !rec;
    const v = Object.assign({ tipo: 'corrente', dono: N.me(), saldoInicial: '' }, defaults, rec || {});
    N.form({
      title: isNew ? 'Nova conta ou cartão' : 'Editar ' + (rec.nome || 'conta'), value: v,
      fields: [
        { name: 'tipo', label: 'Tipo', type: 'select', options: Object.entries(N.TIPOS_CONTA).map(([k, l]) => ({ v: k, l })), half: true },
        { name: 'nome', label: 'Nome', required: true, half: true, placeholder: 'Ex.: Nubank da Ana, Itaú, Poupança' },
        { name: 'instituicao', label: 'Banco / instituição', half: true },
        { name: 'dono', label: 'Titular', type: 'seg', options: quemOpts(), half: true },
        { name: 'saldoInicial', label: isNew ? 'Saldo atual' : 'Saldo inicial (base)', type: 'money', show: (x) => x.tipo !== 'cartao', hint: isNew ? 'Quanto tem hoje. Daqui em diante o app soma e subtrai os lançamentos pagos.' : 'Para corrigir o saldo de hoje, prefira “Ajustar saldo” no card da conta.' },
        { name: 'limite', label: 'Limite', type: 'money', third: true, show: (x) => x.tipo === 'cartao' },
        { name: 'diaFechamento', label: 'Dia de fechamento', type: 'number', min: 1, max: 31, third: true, show: (x) => x.tipo === 'cartao' },
        { name: 'diaVencimento', label: 'Dia de vencimento', type: 'number', min: 1, max: 31, third: true, show: (x) => x.tipo === 'cartao' },
        { name: 'cor', label: 'Cor', type: 'color' },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
      ].concat(isNew ? [] : [{ name: 'arquivada', type: 'toggle', text: 'Arquivar (esconde do painel)' }]),
      onDelete: isNew ? null : () => undoDelete('contas', v.id, 'Conta'),
      onSave: (x) => { x.saldoInicial = N.num(x.saldoInicial); N.save('contas', x); },
    });
  };
  N.ajustarSaldo = async (id) => {
    const c = N.get('contas', id); const atual = N.saldoConta(c);
    const novo = await N.promptValor('Ajustar saldo · ' + c.nome, 'Saldo real hoje (o app está mostrando ' + N.money(atual) + ')', atual);
    if (novo === null || novo === undefined || novo === '') return;
    const diff = N.round2(N.num(novo) - atual); if (!diff) return;
    N.save('lancamentos', { tipo: 'ajuste', descricao: 'Ajuste de saldo', valor: diff, contaId: id, data: N.today(), pago: true, quem: N.me() });
    N.toast('Saldo ajustado', 'ok');
  };
  N.pagarFatura = (id) => {
    const card = N.get('contas', id); const total = N.faturaAberta(card);
    const origem = contaOpts((c) => !N.isCartao(c));
    N.form({
      title: 'Pagar fatura · ' + card.nome, value: { valor: total, data: N.today(), contaId: (origem[0] || {}).v || '' },
      intro: `Os ${N.all('lancamentos').filter((l) => l.contaId === id && !l.pago && l.data <= N.today()).length} lançamentos em aberto até hoje serão marcados como pagos. Parcelas futuras continuam em aberto.`,
      fields: [
        { name: 'valor', label: 'Valor pago', type: 'money', half: true, required: true },
        { name: 'data', label: 'Data', type: 'date', half: true },
        { name: 'contaId', label: 'Pago com a conta', type: 'select', empty: '— não registrar saída —', options: origem },
      ],
      saveLabel: 'Pagar fatura',
      onSave: (x) => {
        N.all('lancamentos').filter((l) => l.contaId === id && !l.pago && l.data <= N.today()).forEach((l) => N.save('lancamentos', { id: l.id, pago: true, pagoEm: x.data }, { silent: true }));
        if (x.contaId) N.save('lancamentos', { tipo: 'transferencia', descricao: 'Fatura ' + card.nome, valor: N.num(x.valor), contaId: x.contaId, contaDestinoId: id, data: x.data, pago: true, quem: N.me() }, { silent: true });
        N.emit('change', {}); N.toast('Fatura paga', 'ok');
      },
    });
  };
  N.acertar = async (key) => {
    const a = N.acertos().find((x) => x.de + '→' + x.para + '|' + x.cartao.id === key); if (!a) return;
    const ok = await N.confirm(`${a.de} acertou tudo com ${a.para}? O saldo de ${N.money(a.total)} (${a.nGastos} gastos no ${a.cartao.nome}${a.pagos ? ', já descontados ' + N.money(a.pagos) + ' pagos' : ''}) será zerado.`, 'Marcar acertado');
    if (!ok) return;
    a.itens.forEach((l) => N.save('lancamentos', { id: l.id, acertado: true, acertadoEm: N.today() }, { silent: true }));
    N.emit('change', {}); N.toast('Acerto registrado', 'ok');
  };

  N.pagarAcerto = (key) => {
    const a = N.acertos().find((x) => x.de + '→' + x.para + '|' + x.cartao.id === key); if (!a) return;
    N.form({
      title: `Pagamento de ${a.de} para ${a.para}`, value: { valor: a.total > 0 ? a.total : '', data: N.today() },
      intro: `Saldo atual: <b>${N.money(a.total)}</b>. Registre o valor pago, mesmo que seja só uma parte — ele é descontado do saldo.`,
      fields: [{ name: 'valor', label: 'Valor pago', type: 'money', required: true, half: true }, { name: 'data', label: 'Data', type: 'date', half: true }, { name: 'notas', label: 'Anotação', placeholder: 'Ex.: Pix' }],
      saveLabel: 'Registrar pagamento',
      onSave: (x) => {
        N.save('lancamentos', { tipo: 'acerto', descricao: `Pagamento de ${a.de} para ${a.para}`, valor: N.num(x.valor), data: x.data, contaId: a.cartao.id, quem: a.de, pago: true, notas: x.notas });
        const rest = N.round2(a.total - N.num(x.valor));
        N.toast(rest > 0 ? 'Pagamento registrado. Falta ' + N.money(rest) : 'Pagamento registrado. Tudo acertado!', 'ok');
      },
    });
  };

  /* ---------- investimentos ---------- */
  N.forms.investimento = (rec) => {
    const isNew = !rec;
    const v = Object.assign({ tipo: 'CDB', dono: N.me(), dataAplicacao: N.today() }, rec || {});
    N.form({
      title: isNew ? 'Novo investimento' : 'Editar investimento', value: v,
      fields: [
        { name: 'nome', label: 'Nome', required: true, placeholder: 'Ex.: Tesouro Selic 2029, CDB Inter' },
        { name: 'tipo', label: 'Tipo', type: 'select', options: N.TIPOS_INV, half: true },
        { name: 'instituicao', label: 'Instituição', half: true },
        { name: 'valorAplicado', label: 'Valor aplicado', type: 'money', half: true, required: true },
        { name: 'valorAtual', label: 'Valor atual', type: 'money', half: true, hint: 'Se ficar vazio, usa o aplicado.' },
        { name: 'dataAplicacao', label: 'Data da aplicação', type: 'date', half: true },
        { name: 'vencimento', label: 'Vencimento', type: 'date', half: true },
        { name: 'liquidez', label: 'Liquidez', half: true, list: ['Diária (D+0)', 'D+1', 'D+30', 'No vencimento', 'Sem liquidez'] },
        { name: 'rentabilidade', label: 'Rentabilidade contratada', half: true, placeholder: 'Ex.: 102% CDI, IPCA+6%' },
        { name: 'dono', label: 'Titular', type: 'seg', options: quemOpts() },
        { name: 'metaId', label: 'Conta para a meta', type: 'select', empty: '— nenhuma —', options: () => N.all('metas').map((m) => ({ v: m.id, l: m.nome })) },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
      ],
      onDelete: isNew ? null : () => undoDelete('investimentos', v.id, 'Investimento'),
      onSave: (x) => {
        x.valorAplicado = N.num(x.valorAplicado); x.valorAtual = x.valorAtual === '' ? x.valorAplicado : N.num(x.valorAtual);
        if (isNew) x.historico = [{ data: N.today(), valor: x.valorAtual }];
        else if (N.num(rec.valorAtual) !== x.valorAtual) x.historico = [...(rec.historico || []), { data: N.today(), valor: x.valorAtual }].slice(-60);
        N.save('investimentos', x);
      },
    });
  };
  N.invAtualizar = async (id) => {
    const i = N.get('investimentos', id);
    const v = await N.promptValor('Atualizar valor · ' + i.nome, 'Valor atual (saldo bruto hoje)', i.valorAtual); if (v === null || v === '') return;
    N.save('investimentos', { id, valorAtual: N.num(v), historico: [...(i.historico || []), { data: N.today(), valor: N.num(v) }].slice(-60) });
  };
  N.invAportar = (id) => {
    const i = N.get('investimentos', id);
    N.form({
      title: 'Aportar · ' + i.nome, value: { data: N.today() },
      fields: [{ name: 'valor', label: 'Valor do aporte', type: 'money', required: true, half: true }, { name: 'data', label: 'Data', type: 'date', half: true }, { name: 'contaId', label: 'Saiu da conta', type: 'select', empty: '— não registrar saída —', options: contaOpts((c) => !N.isCartao(c)) }],
      onSave: (x) => {
        const val = N.num(x.valor);
        N.save('investimentos', { id, valorAplicado: N.round2(N.num(i.valorAplicado) + val), valorAtual: N.round2(N.num(i.valorAtual) + val), historico: [...(i.historico || []), { data: x.data, valor: N.round2(N.num(i.valorAtual) + val) }].slice(-60), aportes: [...(i.aportes || []), { data: x.data, valor: val }] });
        if (x.contaId) N.save('lancamentos', { tipo: 'ajuste', descricao: 'Aporte · ' + i.nome, valor: -val, contaId: x.contaId, data: x.data, pago: true, quem: N.me() });
        N.toast('Aporte registrado', 'ok');
      },
    });
  };
  N.invResgatar = (id) => {
    const i = N.get('investimentos', id);
    N.form({
      title: 'Resgatar · ' + i.nome, value: { valor: i.valorAtual, data: N.today(), total: true },
      fields: [{ name: 'valor', label: 'Valor resgatado', type: 'money', required: true, half: true }, { name: 'data', label: 'Data', type: 'date', half: true }, { name: 'contaId', label: 'Entrou na conta', type: 'select', empty: '— não registrar entrada —', options: contaOpts((c) => !N.isCartao(c)) }, { name: 'total', type: 'toggle', text: 'Resgate total (encerra o investimento)' }],
      onSave: (x) => {
        const val = N.num(x.valor);
        const restante = N.round2(Math.max(0, N.num(i.valorAtual) - val));
        const prop = N.num(i.valorAtual) ? restante / N.num(i.valorAtual) : 0;
        N.save('investimentos', x.total ? { id, resgatado: true, resgatadoEm: x.data } : { id, valorAtual: restante, valorAplicado: N.round2(N.num(i.valorAplicado) * prop), historico: [...(i.historico || []), { data: x.data, valor: restante }].slice(-60) });
        if (x.contaId) N.save('lancamentos', { tipo: 'ajuste', descricao: 'Resgate · ' + i.nome, valor: val, contaId: x.contaId, data: x.data, pago: true, quem: N.me() });
        N.toast('Resgate registrado', 'ok');
      },
    });
  };

  /* ---------- dívidas ---------- */
  N.forms.divida = (rec) => {
    const isNew = !rec;
    const v = Object.assign({ dono: N.me() }, rec || {});
    N.form({
      title: isNew ? 'Nova dívida / financiamento' : 'Editar dívida', value: v,
      fields: [
        { name: 'nome', label: 'Nome', required: true, half: true, placeholder: 'Ex.: Financiamento do carro' },
        { name: 'credor', label: 'Credor', half: true, placeholder: 'Banco, pessoa…' },
        { name: 'saldoDevedor', label: 'Saldo devedor hoje', type: 'money', half: true, required: true },
        { name: 'valorTotal', label: 'Valor original', type: 'money', half: true },
        { name: 'valorParcela', label: 'Valor da parcela', type: 'money', third: true },
        { name: 'parcelasRestantes', label: 'Parcelas restantes', type: 'number', min: 0, third: true },
        { name: 'totalParcelas', label: 'Total de parcelas', type: 'number', min: 0, third: true },
        { name: 'diaVencimento', label: 'Dia do vencimento', type: 'number', min: 1, max: 31, half: true },
        { name: 'juros', label: 'Juros (% ao mês)', type: 'number', step: '0.01', min: 0, half: true },
        { name: 'contaId', label: 'Debitada da conta', type: 'select', empty: '— nenhuma —', options: () => contaOpts() },
        { name: 'dono', label: 'Responsável', type: 'seg', options: quemOpts() },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
      ],
      onDelete: isNew ? null : () => undoDelete('dividas', v.id, 'Dívida'),
      onSave: (x) => { ['saldoDevedor', 'valorTotal', 'valorParcela'].forEach((k) => x[k] = N.num(x[k])); if (!x.valorTotal) x.valorTotal = x.saldoDevedor; N.save('dividas', x); },
    });
  };
  N.dividaPagar = (id) => {
    const d = N.get('dividas', id);
    N.form({
      title: 'Registrar pagamento · ' + d.nome, value: { valor: d.valorParcela || '', data: N.today(), contaId: d.contaId || '', lancar: true },
      fields: [
        { name: 'valor', label: 'Valor pago', type: 'money', required: true, half: true },
        { name: 'data', label: 'Data', type: 'date', half: true },
        { name: 'amortiza', label: 'Quanto disso abateu do saldo', type: 'money', hint: 'Deixe vazio para abater o valor todo. Se houve juros, informe só a parte que amortizou.' },
        { name: 'contaId', label: 'Pago com', type: 'select', empty: '— sem conta —', options: () => contaOpts() },
        { name: 'lancar', type: 'toggle', text: 'Criar lançamento de despesa (pago)' },
      ],
      onSave: (x) => {
        const val = N.num(x.valor), am = x.amortiza === '' ? val : N.num(x.amortiza);
        const saldo = N.round2(Math.max(0, N.num(d.saldoDevedor) - am));
        N.save('dividas', { id, saldoDevedor: saldo, parcelasRestantes: Math.max(0, N.num(d.parcelasRestantes) - 1), quitada: saldo <= 0, pagamentos: [...(d.pagamentos || []), { data: x.data, valor: val, amortizacao: am }] });
        if (x.lancar) N.save('lancamentos', { tipo: 'despesa', descricao: 'Parcela · ' + d.nome, valor: val, categoria: 'Dívidas', contaId: x.contaId, data: x.data, pago: true, quem: d.dono || N.me() });
        N.toast(saldo <= 0 ? 'Dívida quitada! 🎉' : 'Pagamento registrado', 'ok');
      },
    });
  };

  /* ---------- metas ---------- */
  N.forms.meta = (rec) => {
    const isNew = !rec;
    N.form({
      title: isNew ? 'Nova meta' : 'Editar meta', value: Object.assign({ dono: 'Ambos', cor: 'mint' }, rec || {}),
      fields: [
        { name: 'nome', label: 'Meta', required: true, placeholder: 'Ex.: Reserva de emergência, viagem, entrada do apê' },
        { name: 'valorAlvo', label: 'Valor alvo', type: 'money', half: true, required: true },
        { name: 'valorAtual', label: 'Já guardado (fora dos investimentos)', type: 'money', half: true },
        { name: 'prazo', label: 'Prazo', type: 'date', half: true },
        { name: 'dono', label: 'De quem', type: 'seg', options: quemOpts(), half: true },
        { name: 'cor', label: 'Cor', type: 'color' },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2, hint: 'Investimentos ligados a esta meta somam automaticamente.' },
      ],
      onDelete: isNew ? null : () => undoDelete('metas', rec.id, 'Meta'),
      onSave: (x) => { x.valorAlvo = N.num(x.valorAlvo); x.valorAtual = N.num(x.valorAtual); N.save('metas', x); },
    });
  };
  N.metaAportar = async (id) => {
    const m = N.get('metas', id);
    const v = await N.promptValor('Guardar para · ' + m.nome, 'Valor', ''); if (!v) return;
    N.save('metas', { id, valorAtual: N.round2(N.num(m.valorAtual) + N.num(v)), aportes: [...(m.aportes || []), { data: N.today(), valor: N.num(v), quem: N.me() }] });
    const m2 = N.get('metas', id);
    N.toast(N.metaAtual(m2) >= N.num(m2.valorAlvo) ? 'Meta atingida! 🎉' : 'Guardado', 'ok');
  };

  /* ---------- contas fixas (recorrentes) ---------- */
  N.forms.recorrente = (rec) => {
    const isNew = !rec;
    N.form({
      title: isNew ? 'Nova conta fixa' : 'Editar conta fixa', value: Object.assign({ tipo: 'despesa', dia: 10, quem: N.me(), ativo: true, inicio: N.today() }, rec || {}),
      fields: [
        { name: 'tipo', type: 'seg', options: [{ v: 'despesa', l: 'Despesa' }, { v: 'receita', l: 'Receita' }] },
        { name: 'descricao', label: 'Descrição', required: true, placeholder: 'Ex.: Aluguel, internet, salário' },
        { name: 'valor', label: 'Valor (aprox.)', type: 'money', half: true, required: true },
        { name: 'dia', label: 'Dia do mês', type: 'number', min: 1, max: 31, half: true },
        { name: 'categoria', label: 'Categoria', list: cats(), half: true },
        { name: 'contaId', label: 'Conta', type: 'select', empty: '— sem conta —', options: () => contaOpts(), half: true },
        { name: 'quem', label: 'Quem', type: 'seg', options: quemOpts() },
        { name: 'inicio', label: 'A partir de', type: 'date', half: true },
        { name: 'fim', label: 'Até (opcional)', type: 'date', half: true },
        { name: 'ativo', type: 'toggle', text: 'Ativa' },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
      ],
      onDelete: isNew ? null : () => undoDelete('recorrentes', rec.id, 'Conta fixa'),
      onSave: (x) => {
        x.valor = N.num(x.valor);
        const r = N.save('recorrentes', x);
        [N.curYM(), N.addMonths(N.curYM(), 1)].forEach((ym) => {
          const l = N.get('lancamentos', 'rc_' + r.id + '_' + ym);
          if (l && !l.pago) N.save('lancamentos', { id: l.id, descricao: r.descricao, valor: r.valor, tipo: r.tipo, categoria: r.categoria, contaId: r.contaId, quem: r.quem, data: N.dateInMonth(ym, r.dia) }, { silent: true });
        });
        N.gerarRecorrentes(); N.emit('change', {});
      },
    });
  };

  /* ---------- orçamento ---------- */
  N.editarOrcamento = async (cat) => {
    const atual = N.orcamentoLimite(cat);
    const v = await N.promptValor('Orçamento mensal · ' + cat, 'Limite por mês (0 para remover)', atual || '');
    if (v === null) return;
    N.save('orcamentos', { id: 'orc_' + N.hash(cat), categoria: cat, limite: N.num(v) });
  };

  /* ---------- tarefas ---------- */
  N.forms.tarefa = (rec, defaults = {}) => {
    const isNew = !rec;
    const c = N.cfg();
    N.form({
      title: isNew ? 'Nova tarefa' : 'Editar tarefa', value: Object.assign({ responsavel: N.me(), prioridade: 'media', repetir: 'nao', subtarefas: [] }, defaults, rec || {}),
      fields: [
        { name: 'titulo', label: 'Tarefa', required: true, placeholder: 'O que precisa ser feito?' },
        { name: 'responsavel', label: 'Responsável', type: 'seg', options: quemOpts() },
        { name: 'prioridade', label: 'Prioridade', type: 'seg', options: [{ v: 'baixa', l: 'Baixa' }, { v: 'media', l: 'Média' }, { v: 'alta', l: 'Alta' }], half: true },
        { name: 'lista', label: 'Lista', list: c.listasTarefa, half: true, placeholder: 'Casa, Finanças…' },
        { name: 'prazo', label: 'Prazo', type: 'date', half: true },
        { name: 'alarme', label: 'Alarme (push)', type: 'datetime', half: true },
        { name: 'repetir', label: 'Repetir', type: 'select', options: [{ v: 'nao', l: 'Não repete' }, { v: 'diaria', l: 'Todo dia' }, { v: 'semanal', l: 'Toda semana' }, { v: 'mensal', l: 'Todo mês' }, { v: 'anual', l: 'Todo ano' }] },
        { name: 'subtarefas', label: 'Subtarefas', type: 'items', addLabel: 'Adicionar subtarefa', itemPlaceholder: 'Subtarefa', emptyText: 'Quebre em passos menores, se ajudar.' },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 3 },
      ],
      onDelete: isNew ? null : () => undoDelete('tarefas', rec.id, 'Tarefa'),
      onSave: (x) => { if (x.alarme && !x.prazo) x.prazo = x.alarme.slice(0, 10); N.save('tarefas', x); },
    });
  };
  const avancar = (s, rep) => {
    if (!s) return s;
    const [d, t] = s.split('T');
    let nd = d;
    if (rep === 'diaria') nd = N.addDays(d, 1);
    if (rep === 'semanal') nd = N.addDays(d, 7);
    if (rep === 'mensal') nd = N.dateInMonth(N.addMonths(N.ym(d), 1), N.parseDate(d).getDate());
    if (rep === 'anual') nd = N.dateInMonth(N.addMonths(N.ym(d), 12), N.parseDate(d).getDate());
    return t ? nd + 'T' + t : nd;
  };
  N.toggleTarefa = (id) => {
    const t = N.get('tarefas', id); if (!t) return;
    const feito = !t.feito;
    N.save('tarefas', { id, feito, feitoEm: feito ? N.nowLocal() : '', feitoPor: feito ? N.me() : '' });
    if (feito && t.repetir && t.repetir !== 'nao') {
      const base = t.prazo || N.today();
      N.save('tarefas', { titulo: t.titulo, responsavel: t.responsavel, prioridade: t.prioridade, lista: t.lista, notas: t.notas, repetir: t.repetir, prazo: avancar(base, t.repetir), alarme: avancar(t.alarme, t.repetir), subtarefas: (t.subtarefas || []).map((s) => Object.assign({}, s, { feito: false })), origem: t.id });
      N.toast('Feito! Próxima: ' + N.fmtDate(avancar(base, t.repetir), 'rel'), 'ok');
    }
  };
  N.toggleSub = (id, i, field = 'subtarefas', col = 'tarefas') => {
    const t = N.get(col, id); if (!t) return;
    const arr = (t[field] || []).map((s) => Object.assign({}, s));
    if (!arr[i]) return; arr[i].feito = !arr[i].feito;
    N.save(col, { id, [field]: arr });
  };
  N.addSub = (id, texto, field = 'subtarefas', col = 'tarefas', valor) => {
    const t = N.get(col, id); if (!t || !texto.trim()) return;
    N.save(col, { id, [field]: [...(t[field] || []), { id: N.uid('i'), descricao: texto.trim(), valor: valor || 0, feito: false }] });
  };

  /* ---------- eventos ---------- */
  N.forms.evento = (rec, defaults = {}) => {
    const isNew = !rec;
    N.form({
      title: isNew ? 'Novo evento' : 'Editar evento', value: Object.assign({ data: N.today(), quem: 'Ambos', repetir: 'nao', lembrete: '60' }, defaults, rec || {}),
      fields: [
        { name: 'titulo', label: 'Evento', required: true, placeholder: 'Ex.: Consulta, aniversário, reunião' },
        { name: 'data', label: 'Data', type: 'date', third: true, required: true },
        { name: 'hora', label: 'Início', type: 'time', third: true },
        { name: 'horaFim', label: 'Fim', type: 'time', third: true },
        { name: 'local', label: 'Local', half: true },
        { name: 'quem', label: 'Quem', type: 'seg', options: quemOpts(), half: true },
        { name: 'lembrete', label: 'Lembrete (push)', type: 'select', half: true, options: [{ v: '', l: 'Sem lembrete' }, { v: '0', l: 'Na hora' }, { v: '10', l: '10 min antes' }, { v: '30', l: '30 min antes' }, { v: '60', l: '1 hora antes' }, { v: '120', l: '2 horas antes' }, { v: '1440', l: '1 dia antes' }, { v: '2880', l: '2 dias antes' }], hint: 'Sem horário, o lembrete usa 9h do dia.' },
        { name: 'repetir', label: 'Repetir', type: 'select', half: true, options: [{ v: 'nao', l: 'Não repete' }, { v: 'semanal', l: 'Toda semana' }, { v: 'mensal', l: 'Todo mês' }, { v: 'anual', l: 'Todo ano' }] },
        { name: 'ate', label: 'Repetir até', type: 'date', show: (x) => x.repetir && x.repetir !== 'nao' },
        { name: 'cor', label: 'Cor', type: 'color' },
        { name: 'notas', label: 'Anotações', type: 'textarea', rows: 2 },
      ],
      onDelete: isNew ? null : () => undoDelete('eventos', rec.id, 'Evento'),
      onSave: (x) => { N.save('eventos', x); },
    });
  };

  /* ---------- notas ---------- */
  N.forms.nota = (rec) => {
    const isNew = !rec;
    N.form({
      title: isNew ? 'Nova anotação' : 'Anotação', value: Object.assign({ cor: '' }, rec || {}),
      fields: [
        { name: 'titulo', label: 'Título', placeholder: 'Opcional' },
        { name: 'texto', label: 'Texto', type: 'textarea', rows: 8, placeholder: 'Escreva aqui…' },
        { name: 'cor', label: 'Cor', type: 'color', half: true },
        { name: 'fixada', type: 'toggle', text: 'Fixar no painel', half: true },
      ],
      onDelete: isNew ? null : () => undoDelete('notas', rec.id, 'Anotação'),
      onSave: (x) => { if (!x.titulo && !x.texto) { N.toast('Escreva algo', 'err'); return false; } x.autor = x.autor || N.me(); N.save('notas', x); },
    });
  };

  /* ---------- gatilhos ---------- */
  N.forms.gatilho = (rec) => {
    const isNew = !rec;
    N.form({
      title: isNew ? 'Novo gatilho' : 'Editar gatilho', value: Object.assign({ tipo: 'orcamento', percentual: 80, para: 'Ambos', ativo: true }, rec || {}, rec && rec.tipo === 'fatura' ? { cartaoId: rec.contaId } : {}),
      intro: 'Quando a condição for verdadeira, vocês recebem um push (uma vez por dia, ou uma vez por mês no caso de orçamento e gasto do mês).',
      fields: [
        { name: 'tipo', label: 'Avisar quando…', type: 'select', options: Object.entries(N.TIPOS_GATILHO).map(([v, l]) => ({ v, l })) },
        { name: 'categoria', label: 'Categoria', list: N.catsDespesa(), half: true, show: (x) => x.tipo === 'orcamento' },
        { name: 'percentual', label: 'Percentual do orçamento', type: 'number', min: 1, max: 300, half: true, show: (x) => x.tipo === 'orcamento' },
        { name: 'valor', label: 'Valor', type: 'money', half: true, show: (x) => ['gastoMes', 'saldo', 'fatura'].includes(x.tipo) },
        { name: 'contaId', label: 'Conta', type: 'select', empty: '— escolha —', half: true, options: () => contaOpts((c) => !N.isCartao(c)), show: (x) => x.tipo === 'saldo' },
        { name: 'cartaoId', label: 'Cartão', type: 'select', empty: '— escolha —', half: true, options: () => contaOpts((c) => N.isCartao(c)), show: (x) => x.tipo === 'fatura' },
        { name: 'metaId', label: 'Meta', type: 'select', empty: '— escolha —', options: () => N.all('metas').map((m) => ({ v: m.id, l: m.nome })), show: (x) => x.tipo === 'meta' },
        { name: 'nome', label: 'Nome do gatilho (opcional)', placeholder: 'Ex.: Freio no delivery' },
        { name: 'para', label: 'Enviar para', type: 'seg', options: quemOpts() },
        { name: 'ativo', type: 'toggle', text: 'Ativo' },
      ],
      onDelete: isNew ? null : () => undoDelete('gatilhos', rec.id, 'Gatilho'),
      onSave: (x) => {
        if (x.tipo === 'fatura') x.contaId = x.cartaoId; delete x.cartaoId;
        if (x.tipo === 'orcamento' && !x.categoria) { N.toast('Escolha a categoria', 'err'); return false; }
        if (x.tipo === 'orcamento' && !N.orcamentoLimite(x.categoria)) N.toast('Dica: defina o orçamento de ' + x.categoria + ' em Planejamento', 'info');
        x.valor = N.num(x.valor); N.save('gatilhos', x);
      },
    });
  };

  /* menu do botão + */
  N.novoMenu = () => N.menu('Adicionar', [
    { icon: 'down', label: 'Despesa', fn: () => N.forms.lancamento(null, { tipo: 'despesa' }) },
    { icon: 'up', label: 'Receita', fn: () => N.forms.lancamento(null, { tipo: 'receita' }) },
    { icon: 'card', label: 'Gasto no cartão', sub: 'escolha o cartão', fn: () => { const c = N.all('contas').find((x) => N.isCartao(x) && !x.arquivada); N.forms.lancamento(null, { tipo: 'despesa', contaId: c ? c.id : '' }); } },
    { icon: 'tasks', label: 'Tarefa', fn: () => N.forms.tarefa() },
    { icon: 'calendar', label: 'Evento na agenda', fn: () => N.forms.evento() },
    { icon: 'note', label: 'Anotação', fn: () => N.forms.nota() },
  ]);
})();
