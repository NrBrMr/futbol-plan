// DOM yardımcıları, ikonlar ve etkileşimli bileşenler (alt panel, halka, saat tekerleği).

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
  append(el, kids);
  return el;
}

function setAttrs(el, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val);
    } else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}

function append(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

/** Öğeye çocuk ekle (null/false atlanır, diziler açılır). */
export function add(el, ...kids) {
  append(el, kids);
  return el;
}

/** Çocuklara sıralı gecikme indeksi ver (giriş animasyonu için). */
export function stagger(el, start = 0) {
  [...el.children].forEach((c, i) => c.style.setProperty('--i', start + i));
  el.classList.add('stagger');
  return el;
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
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

export function icon(name, cls = 'ico') {
  return h('span', { class: cls, 'aria-hidden': 'true', html: ICONS[name] || '' });
}

const ln = (p, w = 1.7) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

export const ICONS = {
  gear: ln('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  left: ln('<path d="M15 18l-6-6 6-6"/>'),
  right: ln('<path d="M9 18l6-6-6-6"/>'),
  down: ln('<path d="M6 9l6 6 6-6"/>'),
  close: ln('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: ln('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2),
  clock: ln('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  plus: ln('<path d="M12 5v14M5 12h14"/>', 2),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
  reset: ln('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  warn: ln('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
  sun: ln('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  snow: ln('<path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7M9 4l3 2 3-2M9 20l3-2 3 2"/>'),
  ball: ln('<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 7.5V3M16 10.4l4.3-1.4M14.5 15l2.7 3.7M9.5 15l-2.7 3.7M8 10.4L3.7 9"/>'),
  note: ln('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  trash: ln('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  share: ln('<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>'),
  flame: ln('<path d="M12 22c4 0 7-2.7 7-6.8 0-3.2-2-5.7-3.6-7.4-.3 2-1.3 3.2-2.4 3.7.4-3.3-1-6.8-4-9.5.2 3.4-1.4 5.6-3 7.6C4.6 11.4 5 12.8 5 15.2 5 19.3 8 22 12 22z"/>'),
  target: ln('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'),
  pulse: ln('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  moon: ln('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  book: ln('<path d="M5 3h11a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3z"/><path d="M5 18a3 3 0 0 1 3-3h11"/>'),
  stats: ln('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
};

/** İlerleme halkası. pct 0..1. Önceki değerden yeni değere animasyonla dolar. */
const ringMemo = new Map();
export function ring(pct, { size = 128, stroke = 7, key, val, sub, cls = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const prev = key && ringMemo.has(key) ? ringMemo.get(key) : 0;
  if (key) ringMemo.set(key, pct);
  const fg = s('circle', { class: 'r-fg', cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke, 'stroke-dasharray': c, 'stroke-dashoffset': c * (1 - prev) });
  const svg = s('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}` }, s('circle', { class: 'r-bg', cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke }), fg);
  const el = h('div', { class: 'ring ' + cls + (pct >= 1 ? ' full' : '') }, svg, val !== undefined ? h('div', { class: 'r-center' }, h('div', { class: 'r-val' }, val), sub ? h('div', { class: 'r-sub' }, sub) : null) : null);
  requestAnimationFrame(() => requestAnimationFrame(() => fg.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(1, pct))))));
  el._set = (p) => fg.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(1, p))));
  return el;
}

/** Sayıyı yumuşakça say. */
export function countUp(el, to, { decimals = 0, duration = 900, suffix = '' } = {}) {
  const start = performance.now();
  const fmt = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = fmt(to);
    return;
  }
  const step = (t) => {
    const p = Math.min(1, (t - start) / duration);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(to * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Kayan göstergeli segment kontrolü. */
export function seg(options, value, onPick, { full = false } = {}) {
  const ind = h('span', { class: 'seg-ind' });
  const btns = options.map((o) =>
    h('button', { type: 'button', class: 'seg-btn' + (o.value === value ? ' on' : ''), 'aria-pressed': o.value === value ? 'true' : 'false', onclick: () => o.value !== value && onPick(o.value) }, o.icon ? icon(o.icon) : null, o.label)
  );
  const el = h('div', { class: 'seg' + (full ? ' full' : '') }, ind, btns);
  const place = () => {
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    const b = btns[i];
    if (!b || !b.offsetWidth) return;
    ind.style.width = b.offsetWidth + 'px';
    ind.style.transform = `translateX(${b.offsetLeft - 4}px)`;
  };
  requestAnimationFrame(place);
  return el;
}

export function toggle(on, onChange, label, sub) {
  return h(
    'label',
    { class: 'toggle-row' },
    h('span', { class: 't-text' }, h('span', { class: 't-label' }, label), sub ? h('span', { class: 't-sub' }, sub) : null),
    h('input', { type: 'checkbox', class: 'switch', checked: !!on, onchange: (e) => onChange(e.target.checked) })
  );
}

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

export function chips(options, value, onPick, cls = '') {
  return h(
    'div',
    { class: 'chips ' + cls },
    options.map((o) => {
      const v = typeof o === 'string' ? o : o.value;
      const label = typeof o === 'string' ? o : o.label;
      return h(
        'button',
        { type: 'button', class: 'chip' + (value === v ? ' on' : '') + (o.cls ? ' ' + o.cls : ''), 'aria-pressed': value === v ? 'true' : 'false', onclick: () => onPick(value === v ? null : v) },
        label
      );
    })
  );
}

export function iconBtn(name, label, onclick, cls = '') {
  return h('button', { type: 'button', class: 'icon-btn ' + cls, 'aria-label': label, title: label, onclick }, icon(name));
}

export function backBtn(fallback) {
  return iconBtn('left', 'Geri', () => {
    if (history.length > 1) history.back();
    else location.hash = fallback;
  });
}

/** Alt sayfa başlığı: geri + başlık + sağ düğme. */
export function pagebar({ back, eyebrow, title, right }) {
  return h(
    'div',
    { class: 'pagebar' },
    back ? backBtn(back) : null,
    h('div', { class: 'pb-title' }, eyebrow ? h('div', { class: 'eyebrow' }, eyebrow) : null, title ? h('div', { class: 'h3' }, title) : null),
    right || null
  );
}

// ---------- Alt panel ----------

export function openSheet(build, { onClose } = {}) {
  const backdrop = h('div', { class: 'sheet-backdrop' });
  const body = h('div', { class: 'sheet-body' });
  const grab = h('div', { class: 'sheet-grab' }, h('div', { class: 'sheet-handle' }));
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, grab, body);
  const root = h('div', { class: 'sheet-root' }, backdrop, panel);
  let closed = false;

  const api = {
    body,
    render() {
      const st = body.scrollTop;
      body.replaceChildren(...[build(api)].flat().filter(Boolean));
      body.scrollTop = st;
    },
    close() {
      if (closed) return;
      closed = true;
      root.classList.remove('open');
      document.body.classList.remove('sheet-open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => {
        root.remove();
        onClose && onClose();
      }, 380);
    },
  };
  const onKey = (e) => e.key === 'Escape' && api.close();
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', api.close);

  // Tutamaktan aşağı sürükleyerek kapat
  let y0 = null;
  let dy = 0;
  grab.addEventListener('pointerdown', (e) => {
    y0 = e.clientY;
    dy = 0;
    panel.style.transition = 'none';
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    panel.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    panel.style.transition = '';
    panel.style.transform = '';
    if (dy > 90) api.close();
  };
  grab.addEventListener('pointerup', end);
  grab.addEventListener('pointercancel', end);

  api.render();
  document.body.appendChild(root);
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('open')));
  return api;
}

// ---------- Saat tekerleği ----------

/**
 * values: metin dizisi. onChange(value, byUser) kaydırma durunca çağrılır.
 * Döner: { el, set(value) }
 */
export function wheel(values, value, onChange, { label } = {}) {
  const ITEM = 44;
  const items = values.map((v) => h('div', { class: 'wheel-item', 'data-v': v }, v));
  const el = h('div', { class: 'wheel', role: 'listbox', 'aria-label': label || '', tabindex: '0' }, h('div', { class: 'wheel-pad' }), items, h('div', { class: 'wheel-pad' }));
  let user = false;
  let timer = null;
  let current = value;
  const mark = (i) => items.forEach((it, j) => it.classList.toggle('on', i === j));
  const idxOf = (v) => Math.max(0, values.indexOf(v));
  el.addEventListener('pointerdown', () => (user = true));
  el.addEventListener('touchstart', () => (user = true), { passive: true });
  el.addEventListener('wheel', () => (user = true), { passive: true });
  el.addEventListener('scroll', () => {
    const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)));
    mark(i);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (values[i] !== current) {
        current = values[i];
        onChange(current, user);
      }
    }, 120);
  });
  items.forEach((it, i) =>
    it.addEventListener('click', () => {
      user = true;
      el.scrollTo({ top: i * ITEM, behavior: 'smooth' });
    })
  );
  el.addEventListener('keydown', (e) => {
    const i = idxOf(current);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      user = true;
      el.scrollTo({ top: Math.max(0, Math.min(values.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))) * ITEM, behavior: 'smooth' });
    }
  });
  const set = (v, smooth = false) => {
    current = v;
    mark(idxOf(v));
    el.scrollTo({ top: idxOf(v) * ITEM, behavior: smooth ? 'smooth' : 'auto' });
  };
  requestAnimationFrame(() => set(value));
  return { el, set };
}
