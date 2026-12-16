import { h, s, icon, iconBtn, ring, seg, scale, chips, openSheet, wheel, refresh, go, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { quoteFor } from '../meta.js';

let quoteOffset = 0;
let live = null; // yerinde güncelleme için referanslar

export const PAIN = [
  { value: 'yok', label: 'Yok' },
  { value: 'sikisma', label: 'Hamstring / adductor sıkışması', cls: 'bad' },
  { value: 'agri', label: 'Başka ağrı', cls: 'warn' },
];

export const TYPE_LABEL = {
  top: 'Top seansı', plyo: 'Plyo', sprint: 'Sprint', ivme: 'İvmelenme', teknik: 'Teknik', gym: 'Gym', gymEk: 'Gym ek',
  core: 'Core', toparlanma: 'Toparlanma', biyomekanik: 'Biyomekanik', izleme: 'İzleme', opsiyonel: 'İsteğe bağlı',
  halisaha: 'Halı saha', olcum: 'Ölçüm', kontrol: 'Kontrol', kayit: 'Video', dinlenme: 'Dinlenme', isinma: 'Isınma',
  mobilite: 'Mobilite', tenis: 'Tenis topu', uyku: 'Uyku', journal: 'Journal', bilgi: 'Not', ev: 'Ev alternatifi',
};

const pad = (n) => String(n).padStart(2, '0');
const has = (v) => v !== undefined && v !== null && v !== '';
export const fmtNum = (n) => (has(n) ? String(n).replace('.', ',') : '—');
const nowHM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export function titleOf(it) {
  if (it.status === 'replaced') return [h('span', { class: 'old' }, it.text), ' ', it.newText];
  return it.text;
}

export function tickSvg() {
  return s('svg', { viewBox: '0 0 28 28', 'aria-hidden': 'true' }, s('circle', { class: 'c', cx: 14, cy: 14, r: 12.5 }), s('path', { class: 'k', d: 'M8.5 14.5l3.8 3.8 7.4-8' }));
}

// ======================================================================

export function renderToday(root, params) {
  const date = params.date && D.isValidISO(params.date) ? params.date : D.today();
  const day = E.resolveDay(date);
  live = { date, groups: {} };

  root.append(hero(date));
  if (!day.phase) {
    const start = E.planStart();
    root.append(
      h(
        'section',
        { class: 'glass', style: { marginTop: '26px', textAlign: 'center' } },
        h('p', { class: 'serif', style: { fontSize: '20px', margin: '6px 0 16px' } }, date < start ? `Plan ${D.fmtFull(start)} tarihinde başlıyor.` : 'Bu tarih için faz tanımlı değil.'),
        date < start ? h('button', { type: 'button', class: 'btn primary', onclick: () => go('#/bugun/' + start) }, 'Başlangıca git') : null
      )
    );
    return;
  }
  root.append(summary(date, day), checkSection(date), modeCard(date, day), weatherRow(date, day), program(date, day));
}

// ---------- Üst bölüm ----------

function hero(date) {
  const isToday = date === D.today();
  const diff = D.daysBetween(D.today(), date);
  const d = D.parse(date);
  const title = isToday ? 'Bugün' : diff === 1 ? 'Yarın' : diff === -1 ? 'Dün' : D.DAY_NAMES[D.dowIndex(date)];
  return h(
    'header',
    { class: 'hero' },
    h(
      'div',
      { class: 'hero-top' },
      h('div', { class: 'eyebrow' }, `${D.DAY_NAMES[D.dowIndex(date)]} · ${d.getDate()} ${D.MONTHS[d.getMonth()]} ${d.getFullYear()}`),
      iconBtn('left', 'Önceki gün', () => go('#/bugun/' + D.addDays(date, -1)), 'bare'),
      iconBtn('right', 'Sonraki gün', () => go('#/bugun/' + D.addDays(date, 1)), 'bare'),
      iconBtn('gear', 'Ayarlar', () => go('#/ayarlar'))
    ),
    h(
      'div',
      { class: 'hero-title-row' },
      h('h1', { class: 'display' }, title),
      !isToday ? h('button', { type: 'button', class: 'btn small back-today', onclick: () => go('#/bugun') }, 'Bugüne dön') : null
    ),
    quoteEl(date)
  );
}

function quoteEl(date) {
  const q = quoteFor(date, quoteOffset);
  const words = q.text.split(/\s+/);
  const kids = [];
  words.forEach((w, i) => {
    if (i) kids.push(' ');
    kids.push(h('span', { class: 'word', style: { '--w': i } }, (i === 0 ? '“' : '') + w + (i === words.length - 1 ? '”' : '')));
  });
  const fig = h(
    'figure',
    {
      class: 'quote',
      role: 'button',
      tabindex: '0',
      'aria-label': 'Günün sözü, dokun: sonraki söz',
      onclick: () => {
        quoteOffset++;
        const next = quoteEl(date);
        next.classList.add('swap');
        fig.replaceWith(next);
      },
    },
    h('blockquote', null, kids),
    h('figcaption', null, q.author || 'Günün sözü')
  );
  return fig;
}

// ---------- Özet ----------

function summary(date, day) {
  const p = E.progress(day);
  const pct = p.total ? p.done / p.total : 0;
  const val = h('span', null, String(Math.round(pct * 100)), h('small', null, '%'));
  const sub = h('span', null, `${p.done} / ${p.total}`);
  const rg = ring(pct, { size: 124, stroke: 7, key: 'day-' + date, val, sub });
  const nextBox = h('div');
  live.ring = rg;
  live.val = val;
  live.sub = sub;
  live.next = nextBox;
  paintNext(date, day, p);
  const m = day.mode;
  return h(
    'section',
    { class: 'glass summary' },
    rg,
    h(
      'div',
      { class: 'sum-meta' },
      h('div', { class: 'eyebrow accent' }, day.phase.name + (day.special ? ' · ' + day.special.title : '')),
      h('div', { class: 'sum-phase' }, day.special?.desc || day.phase.desc),
      h(
        'div',
        { class: 'row-flex', style: { flexWrap: 'wrap', gap: '6px' } },
        h('span', { class: `pill mode-${m.key}` }, h('span', { class: 'dot' }), m.name),
        h('a', { class: 'pill', href: '#/hafta/' + date }, day.weekType === 'hali' ? 'Halı sahalı' : 'Halı sahasız')
      ),
      nextBox
    )
  );
}

function paintNext(date, day, p) {
  const box = live.next;
  if (!box) return;
  let content = null;
  if (p.total && p.done === p.total) {
    content = h('div', { class: 'next-up' }, h('div', { class: 'eyebrow accent' }, 'Gün tamam'), h('div', { class: 'n-text serif' }, 'Disiplin kazandı.'));
  } else if (date === D.today()) {
    const n = E.nextUp(day);
    if (n) content = h('div', { class: 'next-up' }, h('div', { class: 'eyebrow' }, 'Sıradaki'), h('div', { class: 'n-text' }, n.time ? h('span', { class: 'n-time' }, n.time) : null, n.newText || n.text));
  }
  box.replaceChildren(...(content ? [content] : []));
}

function updateLive(date) {
  if (!live || live.date !== date) return;
  const day = E.resolveDay(date);
  const p = E.progress(day);
  const pct = p.total ? p.done / p.total : 0;
  live.ring._set(pct);
  live.ring.classList.toggle('full', pct >= 1);
  live.val.firstChild.textContent = String(Math.round(pct * 100));
  live.sub.textContent = `${p.done} / ${p.total}`;
  day.blocks.forEach((b) => {
    const el = live.groups[b.id];
    if (el) el.textContent = blockCount(b.items);
  });
  if (live.groups.untimed) live.groups.untimed.textContent = blockCount(day.items.filter((i) => !i.time));
  paintNext(date, day, p);
  if (p.total && p.done === p.total) toast('Gün tamam. Disiplin kazandı.');
}

function blockCount(items) {
  const act = items.filter((i) => i.status !== 'cut');
  return `${act.filter((i) => i.done).length}/${act.length}`;
}

// ---------- Günlük kontrol ----------

function checkSection(date) {
  const c = S.day(date).check || {};
  const complete = has(c.sleep) && c.fatigue && c.pain;
  if (!complete) {
    return h(
      'button',
      { type: 'button', class: 'glass check-cta press', onclick: () => openCheck(date) },
      h('span', { class: 'cta-icon' }, icon('pulse')),
      h('span', { class: 'cta-text' }, h('span', { class: 'cta-title' }, 'Günlük kontrol'), h('span', { class: 'cta-sub' }, 'Uyku, yorgunluk, ağrı. Plan buna göre ayarlanır.')),
      icon('right')
    );
  }
  const t = E.getPlan().thresholds;
  const painShort = { yok: 'Yok', sikisma: 'Sıkışma', agri: 'Var' }[c.pain];
  const tile = (label, val, unit, cls) =>
    h('button', { type: 'button', class: 'glass press tile ' + (cls || ''), onclick: () => openCheck(date) }, h('div', { class: 'eyebrow' }, label), h('div', { class: 't-val' }, val, unit ? h('small', null, unit) : null));
  return h(
    'div',
    { class: 'tiles' },
    tile('Uyku', fmtNum(c.sleep), 'sa', Number(c.sleep) < t.sleepMin ? 'warn' : ''),
    tile('Yorgunluk', c.fatigue, '/10', c.fatigue >= t.fatigueKirmizi ? 'bad' : c.fatigue >= t.fatigueSari ? 'warn' : ''),
    tile('Ağrı', painShort, '', c.pain === 'sikisma' ? 'bad' : c.pain === 'agri' ? 'warn' : '')
  );
}

function fatigueWord(f) {
  if (!f) return '';
  return f <= 3 ? 'Taze' : f <= 6 ? 'Normal' : f === 7 ? 'Yorgun' : 'Çok yorgun';
}

export function openCheck(date) {
  openSheet(
    (api) => {
      const c = S.day(date).check || {};
      const m = E.modeFor(date);
      const plan = E.getPlan();
      const set = (patch) => {
        S.setCheck(date, patch);
        api.render();
      };
      const sleep = has(c.sleep) ? Number(c.sleep) : null;
      const step = (d) => set({ sleep: Math.max(0, Math.min(14, (sleep === null ? 7 : sleep) + d)) });
      const why = m.overridden ? `Elle seçildi (otomatik: ${plan.modes[m.autoKey].name})` : m.reasons.join(' · ') || (m.hasCheck ? 'Uyku ve yorgunluk yerinde' : 'Kontrolü doldur');
      return [
        h('div', { class: 'sheet-grab-title eyebrow accent' }, D.fmtLong(date)),
        h('h2', { class: 'sheet-title' }, 'Günlük kontrol'),

        h(
          'div',
          { class: 'sheet-section' },
          h('div', { class: 'field-label' }, 'Dün gece uyku'),
          h(
            'div',
            { class: 'row-flex', style: { justifyContent: 'center', gap: '22px', marginTop: '6px' } },
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Yarım saat azalt', onclick: () => step(-0.5) }, '−'),
            h('div', { class: 'time-big' + (sleep === null ? ' empty' : '') }, fmtNum(sleep), h('small', { class: 'muted', style: { fontSize: '18px', marginLeft: '6px' } }, 'sa')),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Yarım saat artır', onclick: () => step(0.5) }, '+')
          ),
          chips(
            [5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((v) => ({ value: v, label: fmtNum(v) })),
            sleep,
            (v) => v !== null && set({ sleep: v }),
            'quick'
          )
        ),

        h(
          'div',
          { class: 'sheet-section' },
          h('div', { class: 'row-flex' }, h('div', { class: 'field-label spacer' }, 'Yorgunluk'), h('div', { class: 'muted small' }, fatigueWord(c.fatigue))),
          h('div', { style: { marginTop: '10px' } }, scale(c.fatigue, (v) => set({ fatigue: v }), { name: 'Yorgunluk' }))
        ),

        h('div', { class: 'sheet-section' }, h('div', { class: 'field-label', style: { marginBottom: '10px' } }, 'Ağrı'), chips(PAIN, c.pain, (v) => set({ pain: v }))),

        h(
          'div',
          { class: `mode-card mode-${m.key}`, style: { marginTop: '22px' } },
          h('div', { class: 'm-head' }, h('span', { class: 'dot' }), h('span', { class: 'm-name' }, m.name)),
          h('div', { class: 'm-why' }, why),
          m.painWarning ? h('div', { class: 'warn-line' }, icon('warn'), m.painWarning) : null
        ),

        h(
          'div',
          { class: 'sheet-section' },
          h('div', { class: 'field-label', style: { marginBottom: '10px' } }, 'Modu elle seç'),
          seg(
            [{ value: '', label: 'Otomatik' }, ...E.LEVELS.map((k) => ({ value: k, label: plan.modes[k].name }))],
            S.day(date).override || '',
            (v) => {
              S.setOverride(date, v || null);
              api.render();
            },
            { full: true }
          )
        ),

        h(
          'div',
          { class: 'sheet-actions' },
          h('button', { type: 'button', class: 'btn primary block', onclick: api.close }, 'Tamam'),
          c.sleep !== undefined || c.fatigue || c.pain
            ? h('button', { type: 'button', class: 'btn ghost block', onclick: () => (S.clearCheck(date), api.render()) }, 'Kontrolü temizle')
            : null
        ),
      ];
    },
    { onClose: () => refresh() }
  );
}

// ---------- Mod ve hava ----------

function modeCard(date, day) {
  const m = day.mode;
  if (m.level === 0 && !m.painWarning && !m.overridden) return null;
  const plan = E.getPlan();
  const why = m.overridden ? `Elle seçildi (otomatik: ${plan.modes[m.autoKey].name})` : m.reasons.join(' · ');
  return h(
    'section',
    { class: `mode-card mode-${m.key}` },
    h('div', { class: 'm-head' }, h('span', { class: 'dot' }), h('span', { class: 'm-name' }, m.name), h('span', { class: 'spacer' }), h('button', { type: 'button', class: 'link', onclick: () => openCheck(date) }, 'Değiştir')),
    why ? h('div', { class: 'm-why' }, why) : null,
    m.level > 0 ? h('div', { class: 'm-sum' }, plan.modes[m.key].summary) : null,
    m.painWarning ? h('div', { class: 'warn-line' }, icon('warn'), m.painWarning) : null
  );
}

function weatherRow(date, day) {
  const plan = E.getPlan();
  return h(
    'div',
    null,
    h(
      'div',
      { class: 'weather-row' },
      h('div', { class: 'eyebrow' }, 'Hava'),
      seg(
        [
          { value: 'iyi', label: 'Normal', icon: 'sun' },
          { value: 'kotu', label: 'Buz / kar / fırtına', icon: 'snow' },
        ],
        day.weather ? 'kotu' : 'iyi',
        (v) => {
          S.setWeather(date, v === 'kotu');
          refresh();
        }
      )
    ),
    day.weather ? h('div', { class: 'weather-note' }, 'Saha seansları kapalı → ' + plan.weather.alt.text) : null
  );
}

// ---------- Program ----------

function program(date, day) {
  const mode = S.get().settings.view === 'blocks' ? 'blocks' : 'time';
  const head = h(
    'div',
    { class: 'section-head' },
    h('h2', { class: 'h2' }, 'Program'),
    seg(
      [
        { value: 'time', label: 'Zaman' },
        { value: 'blocks', label: 'Bloklar' },
      ],
      mode,
      (v) => {
        S.setSetting('view', v);
        refresh();
      }
    )
  );
  const out = [head];
  if (!day.items.length) out.push(h('p', { class: 'empty' }, 'Bu gün için madde yok.'));

  if (mode === 'time') {
    const timed = E.sortByTime(day.items.filter((i) => i.time));
    const untimed = day.items.filter((i) => !i.time);
    if (timed.length) {
      const list = h('div', { class: 'list timeline' });
      const isToday = date === D.today();
      const hm = nowHM();
      let placed = !isToday;
      timed.forEach((it) => {
        if (!placed && it.time > hm) {
          list.appendChild(nowLine(hm));
          placed = true;
        }
        list.appendChild(row(date, it, { tag: blockName(it.block) }));
      });
      if (!placed) list.appendChild(nowLine(hm));
      out.push(list);
    }
    if (untimed.length) {
      const cnt = h('span', { class: 'g-count' }, blockCount(untimed));
      live.groups.untimed = cnt;
      out.push(
        h('div', { class: 'group-title' }, h('span', { class: 'eyebrow' }, timed.length ? 'Saati belirlenmemiş' : 'Saat atayarak gününü planla'), cnt),
        h('div', { class: 'list' }, untimed.map((it) => row(date, it, { tag: blockName(it.block) })))
      );
    }
  } else {
    day.blocks.forEach((b) => {
      if (!b.items.length) return;
      const cnt = h('span', { class: 'g-count' }, blockCount(b.items));
      live.groups[b.id] = cnt;
      out.push(h('div', { class: 'group-title' }, h('span', { class: 'eyebrow' }, b.name), cnt), h('div', { class: 'list' }, b.items.map((it) => row(date, it))));
    });
  }
  return h('section', { class: 'section' }, out);
}

function nowLine(hm) {
  return h('div', { class: 'now-line', 'data-flip': '__now' }, h('span', { class: 'n-dot' }), 'ŞİMDİ ' + hm, h('span', { class: 'n-bar' }));
}

function blockName(id) {
  return E.getPlan().blocks.find((b) => b.id === id)?.name || '';
}

export function row(date, it, { tag } = {}) {
  const sub = [it.sub, it.detail].filter(Boolean).join(' · ');
  const el = h('div', { class: `row st-${it.status}` + (it.done ? ' done' : ''), 'data-flip': it.id });
  const tick = h(
    'button',
    {
      type: 'button',
      class: 'tick',
      role: 'checkbox',
      'aria-checked': it.done ? 'true' : 'false',
      'aria-label': 'Tamamla: ' + it.text,
      onclick: (e) => {
        e.stopPropagation();
        const done = !el.classList.contains('done');
        S.setItem(date, it.id, { done });
        el.classList.toggle('done', done);
        tick.setAttribute('aria-checked', done ? 'true' : 'false');
        el.classList.remove('just');
        void el.offsetWidth;
        el.classList.add('just');
        updateLive(date);
      },
    },
    tickSvg()
  );
  const main = h(
    'div',
    {
      class: 'row-main',
      role: 'button',
      tabindex: '0',
      onclick: () => (it.session ? go(`#/seans/${date}/${encodeURIComponent(it.id)}`) : openItem(date, it.id)),
      onkeydown: (e) => e.key === 'Enter' && e.currentTarget.click(),
    },
    tag ? h('div', { class: 'r-tag' }, tag) : null,
    h('div', { class: 'r-title' }, titleOf(it)),
    sub ? h('div', { class: 'r-sub' }, sub) : null,
    it.modeNote ? h('div', { class: 'r-badge' }, it.modeNote) : null,
    it.note ? h('div', { class: 'r-note' }, '“' + it.note + '”') : null,
    it.session ? h('div', { class: 'r-link' }, icon('ball'), 'Seans akışı', icon('right')) : null
  );
  const tp = h(
    'button',
    {
      type: 'button',
      class: 'time-pill' + (it.time ? ' set' : ''),
      'aria-label': it.time ? `Saat ${it.time}, değiştir` : 'Saat ata',
      onclick: (e) => {
        e.stopPropagation();
        openItem(date, it.id);
      },
    },
    it.time ? it.time : [icon('plus'), 'Saat']
  );
  el.append(tick, main, tp);
  return el;
}

// ---------- Madde paneli ----------

function suggestTime(date) {
  if (date !== D.today()) return '07:00';
  const d = new Date(Date.now() + 30 * 60000);
  const m = Math.ceil(d.getMinutes() / 15) * 15;
  if (m === 60) return `${pad((d.getHours() + 1) % 24)}:00`;
  return `${pad(d.getHours())}:${pad(m)}`;
}

export function openItem(date, id) {
  let changed = false;
  openSheet(
    (api) => {
      const day = E.resolveDay(date);
      const it = day.items.find((i) => i.id === id);
      if (!it) return h('p', { class: 'empty' }, 'Madde bulunamadı.');
      const sub = [it.sub, it.detail].filter(Boolean).join(' · ');
      const actions = [];
      if (it.session) actions.push(h('button', { type: 'button', class: 'btn block', onclick: () => (api.close(), go(`#/seans/${date}/${encodeURIComponent(it.id)}`)) }, icon('ball'), 'Seans akışını aç'));
      if (it.link === 'journal')
        actions.push(h('button', { type: 'button', class: 'btn block', onclick: () => (api.close(), go(`#/journal/yeni?date=${date}${it.journalType ? '&type=' + encodeURIComponent(it.journalType) : ''}`)) }, icon('book'), 'Journal yaz'));
      if (it.link === 'body') actions.push(h('button', { type: 'button', class: 'btn block', onclick: () => (api.close(), go(`#/istatistik/kayit/body/yeni?date=${date}`)) }, icon('stats'), 'Kilo / bel gir'));
      if (it.link === 'tests') actions.push(h('button', { type: 'button', class: 'btn block', onclick: () => (api.close(), go(`#/istatistik/kayit/tests/yeni?date=${date}`)) }, icon('stats'), 'Test sonuçlarını gir'));

      return [
        h('div', { class: 'eyebrow accent' }, [blockName(it.block), TYPE_LABEL[it.type]].filter(Boolean).join(' · ')),
        h('h2', { class: 'sheet-title' }, titleOf(it)),
        sub ? h('div', { class: 'muted', style: { marginTop: '6px' } }, sub) : null,
        it.modeNote ? h('div', { class: 'r-badge' }, it.modeNote) : null,

        h(
          'div',
          { class: 'sheet-section' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn block ' + (it.done ? '' : 'primary'),
              onclick: () => {
                S.setItem(date, id, { done: !it.done });
                changed = true;
                if (!it.done) setTimeout(api.close, 260);
                api.render();
              },
            },
            icon('check'),
            it.done ? 'Tamamlandı · geri al' : 'Tamamla'
          )
        ),

        timeSection(date, it, api, () => (changed = true)),

        h(
          'div',
          { class: 'sheet-section' },
          h('div', { class: 'field-label', style: { marginBottom: '8px' } }, 'Not'),
          h('textarea', {
            rows: '2',
            maxlength: '280',
            placeholder: 'Kısa not…',
            value: it.note || '',
            oninput: (e) => {
              S.setItem(date, id, { note: e.target.value });
              changed = true;
            },
          })
        ),
        actions.length ? h('div', { class: 'sheet-actions' }, actions) : null,
      ];
    },
    { onClose: () => changed && refresh() }
  );
}

function timeSection(date, it, api, mark) {
  const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
  const MINS = Array.from({ length: 12 }, (_, i) => pad(i * 5));
  let [hh, mm] = (it.time || suggestTime(date)).split(':');
  mm = pad((Math.round(Number(mm) / 5) * 5) % 60);
  const big = h('div', { class: 'time-big' + (it.time ? '' : ' empty') }, it.time || '--:--');
  const commit = () => {
    const t = `${hh}:${mm}`;
    S.setItem(date, it.id, { time: t });
    it.time = t;
    big.textContent = t;
    big.classList.remove('empty');
    clearBtn.classList.remove('hidden');
    mark();
  };
  const wh = wheel(HOURS, hh, (v, user) => ((hh = v), user && commit()), { label: 'Saat' });
  const wm = wheel(MINS, mm, (v, user) => ((mm = v), user && commit()), { label: 'Dakika' });
  const quickSet = (t) => {
    [hh, mm] = t.split(':');
    wh.set(hh, true);
    wm.set(mm, true);
    commit();
  };
  const now = new Date();
  const nowRounded = `${pad(now.getHours())}:${pad((Math.round(now.getMinutes() / 5) * 5) % 60)}`;
  const quick = [{ value: nowRounded, label: 'Şimdi' }, ...['07:00', '09:00', '12:00', '15:00', '17:00', '19:00', '21:00'].map((t) => ({ value: t, label: t }))];
  const clearBtn = h(
    'button',
    {
      type: 'button',
      class: 'link' + (it.time ? '' : ' hidden'),
      onclick: () => {
        S.setItem(date, it.id, { time: '--' });
        mark();
        api.render();
      },
    },
    'Saati kaldır'
  );
  return h(
    'div',
    { class: 'sheet-section' },
    h('div', { class: 'row-flex' }, h('div', { class: 'field-label spacer' }, 'Saat'), clearBtn),
    big,
    h('div', { class: 'wheels' }, wh.el, h('div', { class: 'wheel-colon' }, ':'), wm.el),
    h(
      'div',
      { class: 'chips scroll quick' },
      quick.map((q) => h('button', { type: 'button', class: 'chip', onclick: () => quickSet(q.value) }, q.label))
    )
  );
}
