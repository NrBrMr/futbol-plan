import { h, setRefresher } from './ui.js';
import * as E from './engine.js';
import { setPlanSource } from './meta.js';
import { renderToday } from './views/today.js';
import { renderWeek } from './views/week.js';
import { renderSession } from './views/session.js';
import { renderRules } from './views/rules.js';
import { renderJournalList, renderJournalForm } from './views/journal.js';
import { renderTests, renderTestForm } from './views/tests.js';
import { renderSettings } from './views/settings.js';

const LASTGOOD = 'futbol-plan-son-gecerli-plan';
const view = document.getElementById('view');

const DATE = '(\\d{4}-\\d{2}-\\d{2})';
const routes = [
  [new RegExp(`^bugun(?:/${DATE})?$`), (el, m) => renderToday(el, { date: m[1] })],
  [new RegExp(`^hafta(?:/${DATE})?$`), (el, m) => renderWeek(el, { date: m[1] })],
  [new RegExp(`^seans/${DATE}/(.+)$`), (el, m) => renderSession(el, { date: m[1], id: m[2] })],
  [/^plan$/, (el) => renderRules(el)],
  [/^ayarlar$/, (el) => renderSettings(el)],
  [/^journal$/, (el) => renderJournalList(el)],
  [/^journal\/(.+)$/, (el, m, q) => renderJournalForm(el, { id: m[1], query: q })],
  [/^testler(\/vucut)?$/, (el, m) => renderTests(el, { kind: m[1] ? 'body' : 'tests' })],
  [/^testler(\/vucut)?\/(?:kayit\/)?(.+)$/, (el, m, q) => renderTestForm(el, { kind: m[1] ? 'body' : 'tests', id: m[2], query: q })],
];

const TAB_OF = { bugun: 'bugun', seans: 'bugun', hafta: 'hafta', journal: 'journal', testler: 'testler', plan: 'plan', ayarlar: 'plan' };

let cleanup = null;
let lastPath = null;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const i = raw.indexOf('?');
  const path = decodeURIComponent(i >= 0 ? raw.slice(0, i) : raw) || 'bugun';
  return { path, query: new URLSearchParams(i >= 0 ? raw.slice(i + 1) : '') };
}

function render() {
  const { path, query } = parseHash();
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }
  const frag = document.createElement('div');
  // Görünümler koşullu parçalar için null/false verebilir; onları atla.
  frag.append = (...kids) => Element.prototype.append.call(frag, ...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  let matched = false;
  try {
    for (const [re, fn] of routes) {
      const m = path.match(re);
      if (m) {
        cleanup = fn(frag, m, query) || null;
        matched = true;
        break;
      }
    }
    if (!matched) renderToday(frag, {});
  } catch (e) {
    console.error(e);
    frag.replaceChildren(h('section', { class: 'card error' }, h('b', null, 'Bir hata oluştu'), h('pre', null, String(e && e.stack ? e.stack : e))));
  }
  view.replaceChildren(...frag.childNodes);
  if (path !== lastPath) window.scrollTo(0, 0);
  lastPath = path;
  const tab = TAB_OF[path.split('/')[0]] || 'bugun';
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
}

function validate(plan) {
  const need = ['phases', 'everyday', 'week', 'modes', 'blocks', 'sessionTemplate', 'rules', 'tests', 'body', 'weather', 'thresholds'];
  const missing = need.filter((k) => !(k in plan));
  if (missing.length) throw new Error('plan.json içinde eksik alan: ' + missing.join(', '));
  const ids = new Map();
  const visit = (it) => it && it.id && ids.set(it.id, (ids.get(it.id) || 0) + 1);
  plan.everyday.forEach(visit);
  Object.values(plan.week).forEach((d) => Object.values(d).flat().forEach(visit));
  plan.phases.forEach((p) => p.week && Object.values(p.week).forEach((d) => Object.values(d).flat().forEach(visit)));
  (plan.specialDates || []).forEach((s) => s.add && Object.values(s.add).flat().forEach(visit));
  const dup = [...ids].filter(([, n]) => n > 1).map(([id]) => id);
  return dup.length ? `Aynı id birden fazla kez kullanılmış: ${dup.join(', ')}` : null;
}

async function loadPlan() {
  let warning = null;
  try {
    const res = await fetch('data/plan.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    let plan;
    try {
      plan = JSON.parse(text);
    } catch (e) {
      throw new Error('JSON yazım hatası: ' + e.message);
    }
    warning = validate(plan);
    localStorage.setItem(LASTGOOD, text);
    setPlanSource(navigator.onLine ? 'ağ' : 'önbellek');
    return { plan, warning };
  } catch (e) {
    const last = localStorage.getItem(LASTGOOD);
    if (last) {
      setPlanSource('son geçerli kopya');
      return { plan: JSON.parse(last), warning: `plan.json okunamadı (${e.message}). Son çalışan plan gösteriliyor.` };
    }
    throw e;
  }
}

async function start() {
  try {
    const { plan, warning } = await loadPlan();
    E.setPlan(plan);
    if (warning) {
      const b = h('div', { class: 'banner-warn', role: 'alert' }, warning, h('button', { type: 'button', class: 'link-btn', onclick: () => b.remove() }, 'Kapat'));
      document.body.prepend(b);
    }
  } catch (e) {
    view.replaceChildren(h('section', { class: 'card error' }, h('b', null, 'Plan yüklenemedi'), h('p', null, e.message), h('p', { class: 'muted small' }, 'data/plan.json dosyasını kontrol et. İnternet yoksa uygulamayı bir kez çevrimiçi açman gerekir.')));
    return;
  }
  setRefresher(render);
  window.addEventListener('hashchange', render);
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && new Date().toDateString() !== lastDay) {
      lastDay = new Date().toDateString();
      render();
    }
  });
  render();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e)));
}

start();
