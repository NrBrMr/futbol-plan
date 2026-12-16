import { h, setRefresher } from './ui.js';
import * as E from './engine.js';
import * as S from './store.js';
import { setPlanSource, setQuotes } from './meta.js';
import { renderToday } from './views/today.js';
import { renderWeek } from './views/week.js';
import { renderSession } from './views/session.js';
import { renderPlan } from './views/plan.js';
import { renderJournalList, renderJournalForm } from './views/journal.js';
import { renderStats, renderTestDetail, renderEntryForm } from './views/stats.js';
import { renderSettings } from './views/settings.js';

const LASTGOOD = 'futbol-plan-son-gecerli-plan';
const view = document.getElementById('view');

const DATE = '(\\d{4}-\\d{2}-\\d{2})';
const routes = [
  [new RegExp(`^bugun(?:/${DATE})?$`), (el, m) => renderToday(el, { date: m[1] })],
  [new RegExp(`^hafta(?:/${DATE})?$`), (el, m) => renderWeek(el, { date: m[1] })],
  [new RegExp(`^seans/${DATE}/(.+)$`), (el, m) => renderSession(el, { date: m[1], id: m[2] })],
  [/^plan$/, (el) => renderPlan(el)],
  [/^ayarlar$/, (el) => renderSettings(el)],
  [/^journal$/, (el) => renderJournalList(el)],
  [/^journal\/(.+)$/, (el, m, q) => renderJournalForm(el, { id: m[1], query: q })],
  [/^istatistik(?:\/(genel|testler|vucut))?$/, (el, m) => renderStats(el, { tab: m[1] || 'genel' })],
  [/^istatistik\/test\/(.+)$/, (el, m) => renderTestDetail(el, { id: m[1] })],
  [/^istatistik\/kayit\/(tests|body)\/(.+)$/, (el, m, q) => renderEntryForm(el, { kind: m[1], id: m[2], query: q })],
  // eski adresler
  [/^testler(\/vucut)?$/, (el, m) => renderStats(el, { tab: m[1] ? 'vucut' : 'testler' })],
];

const TAB_OF = { bugun: 0, seans: 0, hafta: 1, plan: 2, ayarlar: 2, istatistik: 3, testler: 3, journal: 4 };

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
  const nav = path !== lastPath;
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }

  // FLIP: aynı sayfada yeniden çizimde öğeleri eski yerlerinden yenilerine kaydır
  const before = new Map();
  if (!nav) view.querySelectorAll('[data-flip]').forEach((el) => before.set(el.dataset.flip, el.getBoundingClientRect()));

  const frag = document.createElement('div');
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
    frag.replaceChildren(h('section', { class: 'glass error-card' }, h('b', null, 'Bir hata oluştu'), h('pre', null, String(e && e.stack ? e.stack : e))));
  }

  [...frag.children].forEach((c, i) => c.style.setProperty('--i', i));
  view.classList.toggle('enter', nav);
  view.replaceChildren(...frag.childNodes);
  if (nav) {
    window.scrollTo(0, 0);
    // giriş animasyonu bitince sınıfı kaldır, sonraki çizimler sakin olsun
    clearTimeout(render._t);
    render._t = setTimeout(() => view.classList.remove('enter'), 1400);
  } else if (before.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    view.querySelectorAll('[data-flip]').forEach((el) => {
      const a = before.get(el.dataset.flip);
      if (!a) return;
      const b = el.getBoundingClientRect();
      const dy = a.top - b.top;
      if (Math.abs(dy) < 2) return;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    });
  }
  lastPath = path;

  const tab = TAB_OF[path.split('/')[0]] ?? 0;
  document.querySelectorAll('.tabbar a').forEach((a, i) => a.classList.toggle('on', i === tab));
  const ind = document.querySelector('.tab-ind');
  if (ind) ind.style.transform = `translateX(${tab * 100}%)`;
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

async function loadQuotes() {
  try {
    const res = await fetch('data/quotes.json', { cache: 'no-cache' });
    if (res.ok) setQuotes(await res.json());
  } catch {}
}

export function applyAccent() {
  const a = S.get().settings.accent || 'altin';
  document.documentElement.dataset.accent = a;
}

async function start() {
  applyAccent();
  try {
    const [{ plan, warning }] = await Promise.all([loadPlan(), loadQuotes()]);
    E.setPlan(plan);
    if (warning) {
      const b = h('div', { class: 'banner-warn', role: 'alert' }, warning, h('button', { type: 'button', class: 'link', onclick: () => b.remove() }, 'Kapat'));
      document.body.prepend(b);
    }
  } catch (e) {
    view.replaceChildren(h('section', { class: 'glass error-card' }, h('b', null, 'Plan yüklenemedi'), h('p', null, e.message), h('p', { class: 'muted small' }, 'data/plan.json dosyasını kontrol et. İnternet yoksa uygulamayı bir kez çevrimiçi açman gerekir.')));
    return;
  }
  setRefresher(render);
  window.addEventListener('hashchange', render);
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && new Date().toDateString() !== lastDay) {
      lastDay = new Date().toDateString();
      lastPath = null;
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
