// Kullanıcı verisi: tamamı localStorage'da, tek anahtarda.

const KEY = 'futbol-plan-v1';
const BACKUP_KEY = 'futbol-plan-v1-onceki';
const SCHEMA = 1;

function empty() {
  return {
    schema: SCHEMA,
    days: {},      // "YYYY-AA-GG": { check, weather, override, items: { id: { done, time, note } } }
    weeks: {},     // pazartesi tarihi: { hali: bool }
    journal: [],   // { id, date, ... }
    tests: [],     // { id, date, values: { testId | testId.alanId: sayı } }
    body: [],      // { id, date, values: { kilo, bel } }
    settings: { defaultHali: false, view: 'time', accent: 'altin' },
  };
}

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    return normalize(JSON.parse(raw));
  } catch (e) {
    console.error('Veri okunamadı', e);
    return empty();
  }
}

function normalize(obj) {
  const base = empty();
  if (!obj || typeof obj !== 'object') return base;
  return {
    ...base,
    ...obj,
    settings: { ...base.settings, ...(obj.settings || {}) },
    days: obj.days || {},
    weeks: obj.weeks || {},
    journal: Array.isArray(obj.journal) ? obj.journal : [],
    tests: Array.isArray(obj.tests) ? obj.tests : [],
    body: Array.isArray(obj.body) ? obj.body : [],
  };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    alert('Kaydedilemedi: depolama dolu olabilir. Ayarlar\'dan yedek al.');
  }
  listeners.forEach((fn) => fn());
}

export function get() {
  return state;
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---- Günler ----

export function day(date) {
  return state.days[date] || {};
}

function ensureDay(date) {
  if (!state.days[date]) state.days[date] = {};
  return state.days[date];
}

export function setCheck(date, patch) {
  const d = ensureDay(date);
  d.check = { ...(d.check || {}), ...patch };
  save();
}

export function clearCheck(date) {
  const d = ensureDay(date);
  delete d.check;
  save();
}

export function setWeather(date, on) {
  ensureDay(date).weather = !!on;
  save();
}

export function setOverride(date, level) {
  const d = ensureDay(date);
  if (level === null || level === undefined || level === '') delete d.override;
  else d.override = level;
  save();
}

export function itemState(date, id) {
  return (state.days[date]?.items || {})[id] || {};
}

export function setItem(date, id, patch) {
  const d = ensureDay(date);
  if (!d.items) d.items = {};
  const next = { ...(d.items[id] || {}), ...patch };
  Object.keys(next).forEach((k) => {
    if (next[k] === '' || next[k] === null || next[k] === undefined || next[k] === false) delete next[k];
  });
  if (Object.keys(next).length) d.items[id] = next;
  else delete d.items[id];
  save();
}

// ---- Haftalar ----

export function weekIsHali(monday) {
  const w = state.weeks[monday];
  if (w && typeof w.hali === 'boolean') return w.hali;
  return !!state.settings.defaultHali;
}

export function setWeekHali(monday, on) {
  state.weeks[monday] = { ...(state.weeks[monday] || {}), hali: !!on };
  save();
}

// ---- Ayarlar ----

export function setSetting(k, v) {
  state.settings[k] = v;
  save();
}

// ---- Listeler (journal / testler / vücut) ----

export function upsert(listName, entry) {
  const list = state[listName];
  if (!entry.id) entry.id = uid();
  const i = list.findIndex((e) => e.id === entry.id);
  if (i >= 0) list[i] = entry;
  else list.push(entry);
  list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
  save();
  return entry;
}

export function remove(listName, id) {
  state[listName] = state[listName].filter((e) => e.id !== id);
  save();
}

// ---- Yedek ----

export function exportJSON() {
  return JSON.stringify({ app: 'futbol-plan', exportedAt: new Date().toISOString(), data: state }, null, 2);
}

export function importJSON(text) {
  const parsed = JSON.parse(text);
  const data = parsed && parsed.data ? parsed.data : parsed;
  if (!data || typeof data !== 'object' || !('days' in data || 'journal' in data || 'tests' in data)) {
    throw new Error('Bu dosya bir futbol-plan yedeği gibi görünmüyor.');
  }
  localStorage.setItem(BACKUP_KEY, JSON.stringify(state));
  state = normalize(data);
  save();
}

export function hasPreviousBackup() {
  return !!localStorage.getItem(BACKUP_KEY);
}

export function restorePrevious() {
  const raw = localStorage.getItem(BACKUP_KEY);
  if (!raw) return false;
  const cur = JSON.stringify(state);
  state = normalize(JSON.parse(raw));
  localStorage.setItem(BACKUP_KEY, cur);
  save();
  return true;
}

export function resetAll() {
  localStorage.setItem(BACKUP_KEY, JSON.stringify(state));
  state = empty();
  save();
}

export function sizeKB() {
  return Math.round((localStorage.getItem(KEY) || '').length / 1024 * 10) / 10;
}
