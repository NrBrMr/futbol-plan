// Küçük DOM yardımcıları.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value' || k === 'checked' || k === 'selected') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

let refresher = () => {};
export function setRefresher(fn) {
  refresher = fn;
}
export function refresh() {
  refresher();
}

export function go(hash) {
  if (location.hash === hash) refresh();
  else location.hash = hash;
}

let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = h('div', { id: 'toast', role: 'status' });
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

export function icon(name, cls = 'ico') {
  return h('span', { class: cls, 'aria-hidden': 'true', html: ICONS[name] || '' });
}

const svg = (p) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

export const ICONS = {
  today: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  week: svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
  journal: svg('<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M5 18a3 3 0 0 1 3-3h11M9 7h6M9 11h4"/>'),
  tests: svg('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
  plan: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  left: svg('<path d="M15 18l-6-6 6-6"/>'),
  right: svg('<path d="M9 18l6-6-6-6"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>',
  reset: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  warn: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
  snow: svg('<path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7"/>'),
  ball: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 7V3M16 10l4-1.5M14.5 14.5l2.5 3.5M9.5 14.5L7 18M8 10L4 8.5"/>'),
  note: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  share: svg('<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>'),
};

/** Sayı seçici: 1..10 düğmeleri */
export function scale(value, onPick, { min = 1, max = 10, name } = {}) {
  const wrap = h('div', { class: 'scale', role: 'radiogroup', 'aria-label': name || '' });
  for (let i = min; i <= max; i++) {
    wrap.appendChild(
      h(
        'button',
        {
          type: 'button',
          class: 'scale-btn' + (Number(value) === i ? ' on' : '') + (i >= 8 ? ' hi' : i >= 7 ? ' mid' : ''),
          role: 'radio',
          'aria-checked': Number(value) === i ? 'true' : 'false',
          onclick: () => onPick(Number(value) === i ? null : i),
        },
        String(i)
      )
    );
  }
  return wrap;
}

/** Seçenek düğmeleri */
export function chips(options, value, onPick, cls = '') {
  return h(
    'div',
    { class: 'chips ' + cls },
    options.map((o) => {
      const v = typeof o === 'string' ? o : o.value;
      const label = typeof o === 'string' ? o : o.label;
      return h(
        'button',
        {
          type: 'button',
          class: 'chip' + (value === v ? ' on' : '') + (o.cls ? ' ' + o.cls : ''),
          'aria-pressed': value === v ? 'true' : 'false',
          onclick: () => onPick(value === v ? null : v),
        },
        label
      );
    })
  );
}

export function toggle(on, onChange, label, sub) {
  return h(
    'label',
    { class: 'toggle-row' },
    h('span', { class: 'toggle-text' }, h('span', { class: 'toggle-label' }, label), sub ? h('span', { class: 'toggle-sub' }, sub) : null),
    h('input', { type: 'checkbox', class: 'switch', checked: !!on, onchange: (e) => onChange(e.target.checked) })
  );
}

export function topbar({ title, sub, left, right }) {
  return h('header', { class: 'topbar' }, h('div', { class: 'tb-side' }, left || null), h('div', { class: 'tb-title' }, h('h1', null, title), sub ? h('div', { class: 'tb-sub' }, sub) : null), h('div', { class: 'tb-side right' }, right || null));
}

export function iconBtn(name, label, onclick, cls = '') {
  return h('button', { type: 'button', class: 'icon-btn ' + cls, 'aria-label': label, title: label, onclick }, icon(name));
}

export function backBtn(fallback) {
  return iconBtn('back', 'Geri', () => {
    if (history.length > 1) history.back();
    else location.hash = fallback;
  });
}

export function section(title, ...kids) {
  return h('section', { class: 'card' }, title ? h('h2', { class: 'card-title' }, title) : null, ...kids);
}
