/* Oikos — componentes de interface: ícones, toasts, modais, formulários e gráficos */
'use strict';
(function () {
  const N = window.N;
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M16 13.5h2"/><path d="M5 6l10-3 1.5 3"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    debt: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M8 12l3 3 5-6"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 3v3M16 3v3"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h5"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>', chevR: '<path d="M9 6l6 6-6 6"/>', chevD: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>',
    cloudOff: '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/><path d="M3 3l18 18"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v4h16v-4"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    tack: '<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v8"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
    split: '<path d="M6 3v6a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v6"/><path d="M6 21v-9"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    install: '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M12 7v7M9 11l3 3 3-3M10 18h4"/>',
  };
  N.icon = (name, size = 20, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  /* clima */
  const W = {
    sol: '<circle cx="12" cy="12" r="4.2" fill="var(--sun)" stroke="none"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" stroke="var(--sun)"/>',
    parcial: '<circle cx="9" cy="9" r="3.6" fill="var(--sun)" stroke="none"/><path d="M9 2.5v1.5M3.5 9H2M4.6 4.6l1 1M13.4 4.6l-1 1" stroke="var(--sun)"/><path d="M8 19h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.4 1.3A2.9 2.9 0 0 0 8 19z" fill="var(--cloud)" stroke="var(--cloud-line)"/>',
    nuvem: '<path d="M7 18.5h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18.5z" fill="var(--cloud)" stroke="var(--cloud-line)"/>',
    chuva: '<path d="M7 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 15z" fill="var(--cloud)" stroke="var(--cloud-line)"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5" stroke="var(--rain)"/>',
    tempestade: '<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 14z" fill="var(--cloud)" stroke="var(--cloud-line)"/><path d="M12.5 15l-2.5 4h3l-2 4" stroke="var(--sun)"/>',
    neblina: '<path d="M4 9h16M3 13h18M5 17h14" stroke="var(--cloud-line)"/>',
    neve: '<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 14z" fill="var(--cloud)" stroke="var(--cloud-line)"/><path d="M9 18h.01M12 20h.01M15 18h.01" stroke="var(--rain)" stroke-width="2.5"/>',
  };
  N.weatherIcon = (kind, size = 28) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${W[kind] || W.nuvem}</svg>`;

  /* tooltip compartilhado */
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip');
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tip));
  const showTip = (el, x, y) => { tip.innerHTML = el.getAttribute('data-tip'); tip.classList.add('on'); const r = tip.getBoundingClientRect(); let left = x + 14, top = y - r.height - 10; if (left + r.width > innerWidth - 8) left = x - r.width - 14; if (top < 8) top = y + 16; tip.style.left = left + 'px'; tip.style.top = top + 'px'; };
  document.addEventListener('pointermove', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
  document.addEventListener('scroll', () => tip.classList.remove('on'), true);

  /* toasts */
  N.toast = (msg, type = 'info', action) => {
    let box = N.$('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + type;
    t.innerHTML = `<span>${N.esc(msg)}</span>` + (action ? `<button class="btn-link">${N.esc(action.label)}</button>` : '');
    if (action) t.querySelector('button').onclick = () => { action.fn(); t.remove(); };
    box.appendChild(t); requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, action ? 6000 : 3200);
  };

  /* modal / bottom sheet */
  N.modal = (html, opts = {}) => {
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<div class="sheet ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${N.esc(opts.title || '')}">
      <div class="sheet-grip"></div>
      ${opts.title ? `<header class="sheet-h"><h3>${N.esc(opts.title)}</h3><button class="icon-btn" data-close aria-label="Fechar">${N.icon('x')}</button></header>` : ''}
      <div class="sheet-b">${html}</div></div>`;
    document.body.appendChild(ov);
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => ov.classList.add('on'));
    const close = () => { ov.classList.remove('on'); setTimeout(() => { ov.remove(); if (!N.$('.overlay')) document.body.classList.remove('modal-open'); }, 220); document.removeEventListener('keydown', esc); opts.onClose && opts.onClose(); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    ov.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    return { el: ov.querySelector('.sheet'), body: ov.querySelector('.sheet-b'), close };
  };
  N.confirm = (msg, okLabel = 'Confirmar', danger) => new Promise((res) => {
    const m = N.modal(`<p class="confirm-msg">${N.esc(msg)}</p><div class="form-actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${N.esc(okLabel)}</button></div>`, { title: 'Confirmar', onClose: () => res(false) });
    m.body.querySelector('[data-no]').onclick = () => { m.close(); };
    m.body.querySelector('[data-yes]').onclick = () => { res(true); m.close(); };
  });
  N.promptValor = (title, label, valor = '', type = 'money') => new Promise((res) => {
    let done = false;
    N.form({ title, fields: [{ name: 'v', label, type, required: true }], value: { v: valor }, saveLabel: 'OK', onSave: (v) => { done = true; res(v.v); }, onClose: () => { if (!done) res(null); } });
  });

  /* construtor de formulários */
  const opt = (o) => (typeof o === 'object' ? o : { v: o, l: o });
  N.form = (cfg) => {
    const { title, fields, value = {}, onSave, onDelete, saveLabel = 'Salvar', intro } = cfg;
    const state = {};
    fields.forEach((f) => { if (f.type === 'items') state[f.name] = JSON.parse(JSON.stringify(value[f.name] || [])); });
    const fieldHTML = (f) => {
      const v = value[f.name] ?? f.default ?? '';
      const id = 'f_' + f.name;
      const req = f.required ? ' required' : '';
      let inner = '';
      switch (f.type) {
        case 'textarea': inner = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 3}" placeholder="${N.esc(f.placeholder || '')}">${N.esc(v)}</textarea>`; break;
        case 'money': inner = `<div class="money-in"><span>R$</span><input id="${id}" name="${f.name}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${v === '' || !N.num(v) ? '' : N.esc(N.num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}"${req}></div>`; break;
        case 'select': {
          const opts = (typeof f.options === 'function' ? f.options(value) : f.options).map(opt);
          inner = `<select id="${id}" name="${f.name}"${req}>${f.empty !== undefined ? `<option value="">${N.esc(f.empty)}</option>` : ''}${opts.map((o) => `<option value="${N.esc(o.v)}" ${String(o.v) === String(v) ? 'selected' : ''}>${N.esc(o.l)}</option>`).join('')}</select>`; break;
        }
        case 'seg': {
          const opts = (typeof f.options === 'function' ? f.options(value) : f.options).map(opt);
          inner = `<div class="seg" data-seg="${f.name}">${opts.map((o) => `<button type="button" data-v="${N.esc(o.v)}" class="${String(o.v) === String(v) ? 'on' : ''} ${o.cls || ''}">${o.l}</button>`).join('')}</div>`; break;
        }
        case 'chips': {
          const arr = Array.isArray(v) ? v.map(String) : [];
          inner = `<div class="chips-in" data-chips="${f.name}">${f.options.map(opt).map((o) => `<button type="button" data-v="${N.esc(o.v)}" class="chip ${arr.includes(String(o.v)) ? 'on' : ''}">${N.esc(o.l)}</button>`).join('')}</div>`; break;
        }
        case 'toggle': inner = `<label class="switch"><input type="checkbox" id="${id}" name="${f.name}" ${v ? 'checked' : ''}><span></span><em>${N.esc(f.text || '')}</em></label>`; break;
        case 'color': inner = `<div class="swatches" data-color="${f.name}">${['', 'mint', 'sky', 'sand', 'rose', 'lilac'].map((c) => `<button type="button" data-v="${c}" class="sw sw-${c || 'none'} ${c === (v || '') ? 'on' : ''}" aria-label="${c || 'sem cor'}"></button>`).join('')}</div>`; break;
        case 'items': inner = `<div class="items-ed" data-items="${f.name}"></div><button type="button" class="btn-link add-item" data-additem="${f.name}">${N.icon('plus', 16)} ${N.esc(f.addLabel || 'Adicionar item')}</button>`; break;
        case 'info': inner = `<div class="form-info">${f.html || ''}</div>`; break;
        case 'datetime': inner = `<input type="datetime-local" id="${id}" name="${f.name}" value="${N.esc(v)}"${req}>`; break;
        default: inner = `<input type="${f.type || 'text'}" id="${id}" name="${f.name}" value="${N.esc(v)}" placeholder="${N.esc(f.placeholder || '')}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step ? `step="${f.step}"` : ''} ${f.list ? `list="${id}_dl"` : ''} autocomplete="off"${req}>${f.list ? `<datalist id="${id}_dl">${f.list.map((x) => `<option value="${N.esc(x)}">`).join('')}</datalist>` : ''}`;
      }
      return `<div class="field ${f.half ? 'half' : ''} ${f.third ? 'third' : ''} t-${f.type || 'text'}" data-field="${f.name}">${f.label && f.type !== 'toggle' ? `<label for="${id}">${N.esc(f.label)}</label>` : ''}${f.type === 'toggle' && f.label ? `<span class="lbl">${N.esc(f.label)}</span>` : ''}${inner}${f.hint ? `<small class="hint">${f.hint}</small>` : ''}</div>`;
    };
    const m = N.modal(`<form class="form" novalidate>${intro ? `<div class="form-intro">${intro}</div>` : ''}<div class="fields">${fields.map(fieldHTML).join('')}</div>
      <div class="form-actions">${onDelete ? `<button type="button" class="btn ghost danger-text" data-del>${N.icon('trash', 16)} Excluir</button>` : ''}<span class="sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button type="submit" class="btn primary">${N.esc(saveLabel)}</button></div></form>`, { title, wide: cfg.wide, onClose: cfg.onClose });
    const form = m.body.querySelector('form');
    const renderItems = (name) => {
      const f = fields.find((x) => x.name === name); const box = form.querySelector(`[data-items="${name}"]`);
      box.innerHTML = state[name].map((it, i) => `<div class="item-row ${it.feito ? 'done' : ''}" data-i="${i}">
        <button type="button" class="tick ${it.feito ? 'on' : ''}" data-tick aria-label="Marcar">${N.icon('check', 14)}</button>
        <input class="it-desc" value="${N.esc(it.descricao || '')}" placeholder="${N.esc(f.itemPlaceholder || 'Descrição')}">
        ${f.withValue ? `<input class="it-val" inputmode="decimal" placeholder="0,00" value="${it.valor ? N.esc(N.num(it.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })) : ''}">` : ''}
        <button type="button" class="icon-btn sm" data-rm aria-label="Remover">${N.icon('x', 16)}</button></div>`).join('') || `<p class="muted small">${N.esc(f.emptyText || 'Nenhum item ainda.')}</p>`;
      if (f.withValue && state[name].length) {
        const tot = state[name].reduce((s, x) => s + N.num(x.valor), 0);
        box.insertAdjacentHTML('beforeend', `<div class="items-total">Soma dos itens: <b>${N.money(tot)}</b></div>`);
      }
    };
    fields.filter((f) => f.type === 'items').forEach((f) => renderItems(f.name));
    form.addEventListener('input', (e) => {
      const row = e.target.closest('.item-row'); if (!row) return;
      const name = row.closest('[data-items]').dataset.items; const it = state[name][row.dataset.i];
      if (e.target.classList.contains('it-desc')) it.descricao = e.target.value;
      if (e.target.classList.contains('it-val')) { it.valor = N.parseMoney(e.target.value); const tot = form.querySelector(`[data-items="${name}"] .items-total b`); if (tot) tot.textContent = N.money(state[name].reduce((s, x) => s + N.num(x.valor), 0)); }
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.additem) { const name = b.dataset.additem; state[name].push({ id: N.uid('i'), descricao: '', valor: 0, feito: false }); renderItems(name); const ins = form.querySelectorAll(`[data-items="${name}"] .it-desc`); ins[ins.length - 1].focus(); return; }
      const row = b.closest('.item-row');
      if (row) { const name = row.closest('[data-items]').dataset.items; const i = +row.dataset.i; if (b.hasAttribute('data-rm')) state[name].splice(i, 1); if (b.hasAttribute('data-tick')) state[name][i].feito = !state[name][i].feito; renderItems(name); return; }
      const seg = b.closest('[data-seg]'); if (seg) { seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); refresh(); return; }
      const chips = b.closest('[data-chips]'); if (chips) { b.classList.toggle('on'); return; }
      const col = b.closest('[data-color]'); if (col) { col.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); return; }
      if (b.hasAttribute('data-del')) { N.confirm('Excluir este item? Essa ação pode ser desfeita logo em seguida.', 'Excluir', true).then((ok) => { if (ok) { onDelete(); m.close(); } }); }
    });
    form.addEventListener('blur', (e) => { if (e.target.closest('.money-in') || e.target.classList.contains('it-val')) { const n = N.parseMoney(e.target.value); if (e.target.value.trim()) e.target.value = n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } }, true);
    const collect = () => {
      const out = Object.assign({}, value);
      fields.forEach((f) => {
        const el = form.querySelector(`[name="${f.name}"]`);
        switch (f.type) {
          case 'money': out[f.name] = el.value.trim() === '' ? '' : N.parseMoney(el.value); break;
          case 'number': out[f.name] = el.value === '' ? '' : Number(el.value); break;
          case 'toggle': out[f.name] = el.checked; break;
          case 'seg': { const on = form.querySelector(`[data-seg="${f.name}"] .on`); out[f.name] = on ? on.dataset.v : ''; break; }
          case 'chips': out[f.name] = N.$$(`[data-chips="${f.name}"] .on`, form).map((b) => (isNaN(b.dataset.v) ? b.dataset.v : Number(b.dataset.v))); break;
          case 'color': { const on = form.querySelector(`[data-color="${f.name}"] .on`); out[f.name] = on ? on.dataset.v : ''; break; }
          case 'items': out[f.name] = state[f.name].filter((x) => (x.descricao || '').trim() || N.num(x.valor)); break;
          case 'info': break;
          default: if (el) out[f.name] = el.value.trim ? el.value.trim() : el.value;
        }
      });
      return out;
    };
    const refresh = () => { const v = collect(); fields.forEach((f) => { if (f.show) form.querySelector(`[data-field="${f.name}"]`).style.display = f.show(v) ? '' : 'none'; }); };
    form.addEventListener('change', refresh);
    refresh();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = collect();
      const miss = fields.find((f) => f.required && (!f.show || f.show(v)) && (v[f.name] === '' || v[f.name] === undefined || (f.type === 'money' && !N.num(v[f.name]))));
      if (miss) { const fe = form.querySelector(`[data-field="${miss.name}"]`); fe.classList.add('err'); setTimeout(() => fe.classList.remove('err'), 1600); N.toast('Preencha: ' + miss.label, 'err'); return; }
      const r = onSave(v);
      if (r !== false) m.close();
    });
    setTimeout(() => { const first = form.querySelector('input:not([type=checkbox]):not([type=date]):not([type=datetime-local]), textarea'); if (first && matchMedia('(pointer:fine)').matches) first.focus(); }, 80);
    return m;
  };

  /* menus de ações (lista simples) */
  N.menu = (title, items) => {
    const m = N.modal(`<div class="menu-list">${items.map((it, i) => `<button class="menu-item ${it.danger ? 'danger-text' : ''}" data-i="${i}">${N.icon(it.icon || 'chevR', 18)}<span>${N.esc(it.label)}</span>${it.sub ? `<small>${N.esc(it.sub)}</small>` : ''}</button>`).join('')}</div>`, { title });
    m.body.querySelectorAll('.menu-item').forEach((b) => b.onclick = () => { m.close(); setTimeout(() => items[+b.dataset.i].fn(), 60); });
    return m;
  };

  /* pequenos componentes */
  N.progress = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct * 100)).toFixed(1)}%"></i></div>`;
  N.empty = (icon, title, text, btn) => `<div class="empty">${N.icon(icon, 34)}<h4>${N.esc(title)}</h4>${text ? `<p>${text}</p>` : ''}${btn || ''}</div>`;
  N.ring = (pct, size = 64, label) => {
    const r = (size - 8) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Math.round(p * 100)}%"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${(c * p).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="50%" dominant-baseline="central" text-anchor="middle">${label ?? Math.round(p * 100) + '%'}</text></svg>`;
  };
  N.spark = (vals, w = 110, h = 30) => {
    if (!vals || vals.length < 2) return '';
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v - min) / span * (h - 6)).toFixed(1)}`);
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}"/><circle cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="2.6"/></svg>`;
  };

  /* barras horizontais classificadas (uma cor; status só quando estoura o orçamento) */
  N.barsH = (rows, opts = {}) => {
    if (!rows.length) return '';
    const max = Math.max(...rows.map((r) => Math.max(r.value, r.limit || 0))) || 1;
    return `<div class="hbars">${rows.map((r) => {
      const over = r.limit && r.value > r.limit;
      return `<div class="hbar ${over ? 'over' : ''}" data-tip="<b>${N.esc(r.label)}</b><br>${N.money(r.value)}${r.limit ? ' de ' + N.money(r.limit) + ' (' + N.pct(r.value / r.limit) + ')' : ''}">
        <span class="hb-l">${over ? N.icon('alert', 13) : ''}${N.esc(r.label)}</span>
        <span class="hb-t"><i style="width:${(r.value / max * 100).toFixed(1)}%"></i>${r.limit ? `<b class="hb-lim" style="left:${(r.limit / max * 100).toFixed(1)}%"></b>` : ''}</span>
        <span class="hb-v">${opts.short ? N.moneyShort(r.value) : N.money(r.value)}</span></div>`;
    }).join('')}</div>`;
  };

  /* colunas agrupadas: receitas x despesas */
  N.colChart = (data, opts = {}) => {
    const W = 560, H = 210, pl = 8, pr = 8, pt = 14, pb = 26;
    const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b)));
    const gw = (W - pl - pr) / data.length, bw = Math.min(22, gw * 0.3), gap = 2;
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const grid = [0.5, 1].map((f) => `<line x1="${pl}" x2="${W - pr}" y1="${y(max * f)}" y2="${y(max * f)}" class="gl"/><text x="${W - pr}" y="${y(max * f) - 4}" text-anchor="end" class="gt">${N.moneyShort(max * f)}</text>`).join('');
    const bar = (x, v, cls, tipTxt) => { const h = Math.max(0, H - pb - y(v)); return `<path class="${cls}" data-tip="${tipTxt}" d="M${x},${H - pb} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} z"/>`; };
    const bars = data.map((d, i) => {
      const cx = pl + gw * i + gw / 2;
      const t = `<b>${N.esc(d.label)}</b><br>${N.esc(opts.aLabel || 'A')}: ${N.money(d.a)}<br>${N.esc(opts.bLabel || 'B')}: ${N.money(d.b)}`;
      return bar(cx - bw - gap / 2, d.a, 's1', t) + bar(cx + gap / 2, d.b, 's2', t) + `<rect x="${cx - gw / 2}" y="${pt}" width="${gw}" height="${H - pt - pb}" fill="transparent" data-tip="${t}"/><text x="${cx}" y="${H - 8}" text-anchor="middle" class="xl">${N.esc(d.label)}</text>`;
    }).join('');
    return `<div class="chart"><div class="legend"><span><i class="s1"></i>${N.esc(opts.aLabel)}</span><span><i class="s2"></i>${N.esc(opts.bLabel)}</span></div>
      <svg viewBox="0 0 ${W} ${H}" class="cols" role="img" aria-label="${N.esc(opts.title || '')}">${grid}<line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" class="axis"/>${bars}</svg></div>`;
  };
})();
