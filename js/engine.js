// Plan motoru: tarihe göre fazı, günü, modu (NORMAL / SARI / KIRMIZI) bulur ve
// kesme kurallarını uygular. Bütün kurallar data/plan.json'dan okunur.

import * as D from './dates.js';
import * as S from './store.js';

export const LEVELS = ['normal', 'sari', 'kirmizi'];
export const BLOCK_ORDER = ['her', 'sabah', 'gym', 'aksam'];

let plan = null;

export function setPlan(p) {
  plan = p;
}

export function getPlan() {
  return plan;
}

export function phaseFor(date) {
  return plan.phases.find((p) => date >= p.start && (!p.end || date <= p.end)) || null;
}

export function specialFor(date) {
  return (plan.specialDates || []).find((s) => s.date === date) || null;
}

export function weekType(date) {
  return S.weekIsHali(D.mondayOf(date)) ? 'hali' : 'hasiz';
}

export function planStart() {
  return plan.phases.reduce((m, p) => (p.start < m ? p.start : m), '9999-12-31');
}

const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

/** Günlük kontrolden ham seviye (zincir kuralı hariç). Kontrol yoksa level=null. */
function checkLevel(date) {
  const c = S.day(date).check;
  if (!c) return { level: null, reasons: [] };
  const t = plan.thresholds;
  let level = 0;
  const reasons = [];
  const fat = num(c.fatigue);
  const sleep = num(c.sleep);
  if (c.pain === 'sikisma') {
    level = 2;
    reasons.push('Hamstring/adductor sıkışması');
  }
  if (fat >= t.fatigueKirmizi) {
    level = 2;
    reasons.push(`Yorgunluk ${fat}`);
  } else if (fat >= t.fatigueSari) {
    level = Math.max(level, 1);
    reasons.push(`Yorgunluk ${fat}`);
  }
  if (!isNaN(sleep) && sleep < t.sleepMin) {
    level = Math.max(level, 1);
    reasons.push(`Uyku ${String(sleep).replace('.', ',')} sa`);
  }
  if (c.pain === 'agri') {
    level = Math.max(level, 1);
    reasons.push('Ağrı');
  }
  return { level, reasons };
}

/** Kontrol + özel tarih (ör. 1 Oca otomatik SARI). */
function baseLevel(date) {
  const c = checkLevel(date);
  let level = c.level ?? 0;
  const reasons = [...c.reasons];
  const sp = specialFor(date);
  if (sp && sp.minMode) {
    const m = LEVELS.indexOf(sp.minMode);
    if (m > level) {
      level = m;
      reasons.push(sp.title || 'Özel gün');
    }
  }
  return { level, reasons, hasCheck: c.level !== null };
}

export function modeFor(date) {
  const b = baseLevel(date);
  let level = b.level;
  const reasons = [...b.reasons];
  if (level === 1 && baseLevel(D.addDays(date, -1)).level >= 1) {
    level = 2;
    reasons.push('2 gün üst üste SARI');
  }
  const auto = level;
  const ov = S.day(date).override;
  const overridden = ov && LEVELS.includes(ov);
  if (overridden) level = LEVELS.indexOf(ov);
  const pain = S.day(date).check?.pain;
  return {
    level,
    key: LEVELS[level],
    name: plan.modes[LEVELS[level]].name,
    auto,
    autoKey: LEVELS[auto],
    overridden: !!overridden,
    reasons,
    hasCheck: b.hasCheck,
    painWarning: pain === 'agri' || pain === 'sikisma' ? plan.modes.painWarning : null,
  };
}

export function weekHasRed(date) {
  return D.weekDates(date).some((d) => modeFor(d).level === 2);
}

function passesWhen(w, ctx) {
  if (!w) return true;
  if (w.week && w.week !== ctx.weekType) return false;
  if (w.flag && !ctx.flags.includes(w.flag)) return false;
  if (w.days && !w.days.includes(ctx.dayKey)) return false;
  if (w.notDays && w.notDays.includes(ctx.dayKey)) return false;
  if (w.phases && !w.phases.includes(ctx.phaseId)) return false;
  return true;
}

function fill(s, params) {
  if (!s) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
}

function applyRule(it, rule, params) {
  it.status = { cut: 'cut', change: 'changed', replace: 'replaced' }[rule.action] || 'normal';
  it.modeNote = rule.note || null;
  if (rule.action === 'replace') it.newText = fill(rule.text, params);
  if (rule.cutBlocks) it.cutBlocks = rule.cutBlocks;
  if (rule.partialBlocks) it.partialBlocks = rule.partialBlocks;
}

/**
 * Bir günün çözümlenmiş planı.
 * Döner: { date, dayKey, phase, weekType, special, mode, weather, blocks:[{id,name,items}], items }
 */
export function resolveDay(date) {
  const dayKey = D.dayKey(date);
  const phase = phaseFor(date);
  const wt = weekType(date);
  const special = specialFor(date);
  const mode = modeFor(date);
  const dayState = S.day(date);
  const weather = !!dayState.weather;
  const blocks = plan.blocks.map((b) => ({ ...b, items: [] }));
  const byId = Object.fromEntries(blocks.map((b) => [b.id, b]));
  const result = { date, dayKey, phase, weekType: wt, special, mode, weather, blocks, items: [] };
  if (!phase) return result;

  const params = { ...(phase.params || {}) };
  const ctx = { weekType: wt, flags: phase.flags || [], dayKey, phaseId: phase.id };
  const modeDef = plan.modes[mode.key];
  const redWeek = weekHasRed(date);
  let weatherHit = null;

  const push = (blockId, raw) => {
    let it = { ...raw };
    if (special?.patch?.[it.id]) it = { ...it, ...special.patch[it.id] };
    if (it.variants && it.variants[wt]) it = { ...it, ...it.variants[wt] };
    if (!passesWhen(it.when, ctx)) return;
    if (special?.only && !special.only.includes(it.id)) return;
    it.text = fill(it.text, params);
    it.detail = fill(it.detail, params);
    if (it.byDay) it.sub = it.byDay[dayKey];
    it.block = blockId;
    it.status = 'normal';
    if (!it.keep) {
      const rule = (it.modes && it.modes[mode.key]) || modeDef.byType?.[it.type];
      if (mode.level > 0 && rule) applyRule(it, rule, params);
      const wk = plan.modes.kirmizi.weekCut?.[it.type];
      if (it.status === 'normal' && redWeek && wk) applyRule(it, wk, params);
    }
    if (weather && it.saha && it.status !== 'cut' && it.status !== 'replaced') {
      it.status = 'cut';
      it.modeNote = plan.weather.note;
      if (!weatherHit) weatherHit = it;
    }
    const us = S.itemState(date, it.id);
    it.done = !!us.done;
    it.note = us.note || '';
    it.time = us.time === '--' ? '' : us.time || it.time || '';
    if (!byId[blockId]) return;
    byId[blockId].items.push(it);
  };

  plan.everyday.forEach((it) => push('her', it));
  const src = phase.week ? phase.week[dayKey] || phase.week['*'] : plan.week[dayKey];
  ['sabah', 'gym', 'aksam'].forEach((b) => (src?.[b] || []).forEach((it) => push(b, it)));
  if (special?.add) Object.entries(special.add).forEach(([b, list]) => list.forEach((it) => push(b, it)));

  // "follows": bağlı olduğu madde kesildiyse bu da kesilir (ör. halı saha → halı saha journal)
  const all = blocks.flatMap((b) => b.items);
  all.forEach((it) => {
    if (!it.follows || it.status === 'cut') return;
    const target = all.find((x) => x.id === it.follows);
    if (target && target.status === 'cut') {
      it.status = 'cut';
      it.modeNote = target.modeNote;
    }
  });

  if (weatherHit) {
    const list = byId[weatherHit.block].items;
    const alt = { ...plan.weather.alt, block: weatherHit.block, status: 'added', modeNote: plan.weather.note };
    const us = S.itemState(date, alt.id);
    alt.done = !!us.done;
    alt.note = us.note || '';
    alt.time = us.time === '--' ? '' : us.time || '';
    list.splice(list.indexOf(weatherHit) + 1, 0, alt);
  }

  blocks.forEach((b) => {
    b.items = sortByTime(b.items);
    result.items.push(...b.items);
  });
  return result;
}

/** Bir gün için ham şablon (kullanıcı verisi ve mod olmadan): Ana plan ekranı için. */
export function templateDay(dayKey, weekType, phase) {
  const params = { ...(phase?.params || {}) };
  const ctx = { weekType, flags: phase?.flags || [], dayKey, phaseId: phase?.id };
  const src = phase?.week ? phase.week[dayKey] || phase.week['*'] : plan.week[dayKey];
  return ['sabah', 'gym', 'aksam'].map((b) => ({
    id: b,
    name: plan.blocks.find((x) => x.id === b)?.name || b,
    items: (src?.[b] || [])
      .map((raw) => (raw.variants && raw.variants[weekType] ? { ...raw, ...raw.variants[weekType] } : { ...raw }))
      .filter((it) => passesWhen(it.when, ctx))
      .map((it) => ({ ...it, text: fill(it.text, params), detail: fill(it.detail, params) })),
  }));
}

/** Günün tamamlanma oranı (kesilenler hariç). Plan dışı günde null. */
export function completion(date) {
  const day = resolveDay(date);
  if (!day.phase) return null;
  const p = progress(day);
  return p.total ? p.done / p.total : null;
}

/** Bugünden geriye: tamamlama ≥ eşik olan ardışık gün sayısı (bugün henüz bitmediyse dünden sayar). */
export function streak(today, threshold = 0.8) {
  let d = today;
  const c0 = completion(d);
  if (c0 === null || c0 < threshold) d = addDaysLocal(d, -1);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const c = completion(d);
    if (c === null || c < threshold) break;
    n++;
    d = addDaysLocal(d, -1);
  }
  return n;
}
const addDaysLocal = (d, n) => D.addDays(d, n);

/** Şu andan sonraki ilk yapılmamış, saati olan madde. */
export function nextUp(day) {
  const now = new Date();
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const open = day.items.filter((i) => !i.done && i.status !== 'cut');
  return open.filter((i) => i.time && i.time >= hm).sort((a, b) => a.time.localeCompare(b.time))[0] || open.find((i) => !i.time) || null;
}

export function sortByTime(items) {
  const timed = items.filter((i) => i.time).sort((a, b) => a.time.localeCompare(b.time));
  const untimed = items.filter((i) => !i.time);
  return [...timed, ...untimed];
}

export function progress(day) {
  const active = day.items.filter((i) => i.status !== 'cut');
  return { done: active.filter((i) => i.done).length, total: active.length };
}

/** Seans şablonu, günün moduna göre işaretlenmiş. */
export function resolveSession(day, item) {
  const tpl = plan.sessionTemplate;
  const allCut = item.status === 'cut' || item.status === 'replaced';
  return tpl.blocks.map((b) => {
    let status = 'normal';
    let note = null;
    if (allCut) {
      status = 'cut';
      note = item.modeNote;
    } else if (item.cutBlocks?.includes(b.id)) {
      status = 'cut';
      note = item.modeNote;
    } else if (item.partialBlocks?.[b.id]) {
      status = 'partial';
      note = item.partialBlocks[b.id];
    }
    return { ...b, status, note };
  });
}
