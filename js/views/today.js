import { h, icon, iconBtn, scale, chips, toggle, refresh, go, topbar } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';

let expanded = null; // "tarih|id"
const checkOpen = {}; // tarih -> bool

const PAIN = [
  { value: 'yok', label: 'Yok' },
  { value: 'sikisma', label: 'Hamstring / adductor sıkışması', cls: 'warn' },
  { value: 'agri', label: 'Başka ağrı', cls: 'warn' },
];

export function renderToday(root, params) {
  const date = params.date && D.isValidISO(params.date) ? params.date : D.today();
  const day = E.resolveDay(date);
  root.append(header(date), phaseLine(date, day));
  if (!day.phase) {
    root.append(notStarted(date));
    return;
  }
  root.append(checkCard(date, day), modeBanner(date, day), weatherRow(date, day), itemsSection(date, day));
}

function header(date) {
  const isToday = date === D.today();
  return topbar({
    title: D.fmtLong(date),
    sub: isToday
      ? h('span', { class: 'muted' }, 'Bugün')
      : h('button', { type: 'button', class: 'link-btn', onclick: () => go('#/bugun') }, 'Bugüne dön'),
    left: iconBtn('left', 'Önceki gün', () => go('#/bugun/' + D.addDays(date, -1))),
    right: iconBtn('right', 'Sonraki gün', () => go('#/bugun/' + D.addDays(date, 1))),
  });
}

function phaseLine(date, day) {
  const kids = [];
  if (day.phase) {
    kids.push(h('span', { class: 'pill phase' }, h('b', null, day.phase.name), ' ', day.phase.desc));
    kids.push(
      h(
        'a',
        { class: 'pill', href: '#/hafta/' + D.mondayOf(date) },
        day.weekType === 'hali' ? 'Halı sahalı hafta' : 'Halı sahasız hafta'
      )
    );
  }
  if (day.special) {
    kids.push(h('span', { class: 'pill special' }, '★ ', day.special.title, day.special.desc ? h('span', { class: 'pill-sub' }, day.special.desc) : null));
  }
  return h('div', { class: 'pills' }, kids);
}

function notStarted(date) {
  const start = E.planStart();
  const before = date < start;
  return h(
    'section',
    { class: 'card center' },
    h('p', null, before ? `Plan ${D.fmtFull(start)} tarihinde başlıyor.` : 'Bu tarih için faz tanımlı değil.'),
    before ? h('button', { type: 'button', class: 'btn', onclick: () => go('#/bugun/' + start) }, 'Plan başlangıcına git') : null
  );
}

// ---------- Günlük kontrol ----------

function checkCard(date, day) {
  const c = S.day(date).check || {};
  const complete = c.sleep !== undefined && c.sleep !== null && c.sleep !== '' && c.fatigue && c.pain;
  const open = checkOpen[date] ?? !complete;

  if (!open) {
    const painLabel = PAIN.find((p) => p.value === c.pain)?.label || '—';
    return h(
      'button',
      { type: 'button', class: 'card check-summary', onclick: () => ((checkOpen[date] = true), refresh()) },
      h('span', { class: 'cs-title' }, 'Günlük kontrol'),
      h(
        'span',
        { class: 'cs-values' },
        `Uyku ${fmtNum(c.sleep)} sa · Yorgunluk ${c.fatigue} · Ağrı: ${painLabel.toLowerCase()}`
      ),
      h('span', { class: 'cs-edit' }, 'Düzenle')
    );
  }

  const setSleep = (v) => {
    if (v === null || isNaN(v)) S.setCheck(date, { sleep: null });
    else S.setCheck(date, { sleep: Math.max(0, Math.min(14, Math.round(v * 4) / 4)) });
    refresh();
  };
  const cur = c.sleep === undefined || c.sleep === null || c.sleep === '' ? null : Number(c.sleep);
  const sleepInput = h('input', {
    type: 'text',
    inputmode: 'decimal',
    class: 'num-input',
    value: cur === null ? '' : fmtNum(cur),
    placeholder: '—',
    'aria-label': 'Uyku saati',
    onchange: (e) => {
      const raw = e.target.value.trim().replace(',', '.');
      setSleep(raw === '' ? null : Number(raw));
    },
  });

  return h(
    'section',
    { class: 'card check' },
    h('h2', { class: 'card-title' }, 'Günlük kontrol'),
    h('div', { class: 'field-label' }, 'Dün gece kaç saat uyudun?'),
    h(
      'div',
      { class: 'stepper' },
      h('button', { type: 'button', class: 'step-btn', 'aria-label': 'Azalt', onclick: () => setSleep(cur === null ? 7 : cur - 0.5) }, '−'),
      sleepInput,
      h('span', { class: 'unit' }, 'saat'),
      h('button', { type: 'button', class: 'step-btn', 'aria-label': 'Artır', onclick: () => setSleep(cur === null ? 7 : cur + 0.5) }, '+')
    ),
    h('div', { class: 'field-label' }, 'Yorgunluk (1-10)'),
    scale(c.fatigue, (v) => (S.setCheck(date, { fatigue: v }), refresh()), { name: 'Yorgunluk' }),
    h('div', { class: 'field-label' }, 'Ağrı var mı?'),
    chips(PAIN, c.pain, (v) => (S.setCheck(date, { pain: v }), refresh()), 'stack'),
    h(
      'div',
      { class: 'row-end' },
      c.sleep !== undefined || c.fatigue || c.pain
        ? h('button', { type: 'button', class: 'link-btn danger', onclick: () => (S.clearCheck(date), refresh()) }, 'Temizle')
        : null,
      complete ? h('button', { type: 'button', class: 'btn', onclick: () => ((checkOpen[date] = false), refresh()) }, 'Tamam') : null
    )
  );
}

function fmtNum(n) {
  if (n === undefined || n === null || n === '') return '—';
  return String(n).replace('.', ',');
}

// ---------- Mod ----------

function modeBanner(date, day) {
  const m = day.mode;
  const plan = E.getPlan();
  const def = plan.modes[m.key];
  let why;
  if (m.overridden) why = `Elle seçildi (otomatik: ${plan.modes[m.autoKey].name})`;
  else if (m.reasons.length) why = m.reasons.join(' · ');
  else if (m.hasCheck) why = 'Uyku ve yorgunluk yerinde';
  else why = 'Kontrol girilmedi, plan NORMAL gösteriliyor';

  const select = h(
    'select',
    {
      class: 'mode-select',
      'aria-label': 'Modu elle seç',
      onchange: (e) => (S.setOverride(date, e.target.value || null), refresh()),
    },
    h('option', { value: '', selected: !m.overridden }, 'Otomatik'),
    E.LEVELS.map((k) => h('option', { value: k, selected: m.overridden && m.key === k }, plan.modes[k].name))
  );

  return h(
    'section',
    { class: `mode mode-${m.key}` },
    h(
      'div',
      { class: 'mode-head' },
      h('span', { class: 'mode-dot' }),
      h('span', { class: 'mode-name' }, def.name),
      h('label', { class: 'mode-pick' }, select)
    ),
    h('div', { class: 'mode-why' }, why),
    m.level > 0 ? h('div', { class: 'mode-summary' }, def.summary) : null,
    m.painWarning ? h('div', { class: 'warn-row' }, icon('warn'), h('b', null, m.painWarning)) : null
  );
}

function weatherRow(date, day) {
  const plan = E.getPlan();
  return h(
    'section',
    { class: 'card tight' + (day.weather ? ' weather-on' : '') },
    toggle(day.weather, (on) => (S.setWeather(date, on), refresh()), plan.weather.name, `${plan.weather.desc} → saha seansları ev alternatifine döner`)
  );
}

// ---------- Maddeler ----------

function itemsSection(date, day) {
  const p = E.progress(day);
  const view = S.get().settings.view === 'time' ? 'time' : 'blocks';
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;

  const bar = h(
    'div',
    { class: 'progress-row' },
    h('div', { class: 'progress-text' }, h('b', null, `${p.done}/${p.total}`), ' tamam'),
    h(
      'div',
      { class: 'seg' },
      ['blocks', 'time'].map((v) =>
        h(
          'button',
          { type: 'button', class: 'seg-btn' + (view === v ? ' on' : ''), onclick: () => (S.setSetting('view', v), refresh()) },
          v === 'blocks' ? 'Bloklar' : 'Saat sırası'
        )
      )
    )
  );
  const meter = h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: pct + '%' } }));

  const out = [bar, meter];
  if (view === 'blocks') {
    day.blocks.forEach((b) => {
      if (!b.items.length) return;
      out.push(
        h(
          'section',
          { class: 'block' },
          h('h3', { class: 'block-title' }, b.name, h('span', { class: 'block-count' }, blockCount(b.items))),
          h('div', { class: 'items' }, b.items.map((it) => itemRow(date, it, false)))
        )
      );
    });
  } else {
    const all = E.sortByTime(day.items);
    const timed = all.filter((it) => it.time);
    const untimed = all.filter((it) => !it.time);
    out.push(
      h('section', { class: 'block' }, h('div', { class: 'items' }, timed.map((it) => itemRow(date, it, true)))),
      untimed.length
        ? h(
            'section',
            { class: 'block' },
            h('h3', { class: 'block-title' }, 'Saati yok', h('span', { class: 'block-count' }, blockCount(untimed))),
            h('div', { class: 'items' }, untimed.map((it) => itemRow(date, it, true)))
          )
        : null
    );
  }
  if (!day.items.length) out.push(h('p', { class: 'empty' }, 'Bu gün için madde yok.'));
  return h('div', { class: 'items-section' }, out);
}

function blockCount(items) {
  const act = items.filter((i) => i.status !== 'cut');
  return `${act.filter((i) => i.done).length}/${act.length}`;
}

function blockName(id) {
  return E.getPlan().blocks.find((b) => b.id === id)?.name || id;
}

export function itemText(it) {
  if (it.status === 'replaced') return [h('s', { class: 'old' }, it.text), ' ', h('span', { class: 'new' }, it.newText)];
  return it.text;
}

function itemRow(date, it, showBlock) {
  const key = date + '|' + it.id;
  const isOpen = expanded === key;
  const cls = ['item', 'st-' + it.status, it.done ? 'done' : '', isOpen ? 'open' : ''].join(' ');
  const sub = [it.sub, it.detail].filter(Boolean).join(' · ');

  const onMain = () => {
    if (it.session) return go(`#/seans/${date}/${encodeURIComponent(it.id)}`);
    expanded = isOpen ? null : key;
    refresh();
  };

  const row = h(
    'div',
    { class: cls },
    h(
      'button',
      {
        type: 'button',
        class: 'chk',
        role: 'checkbox',
        'aria-checked': it.done ? 'true' : 'false',
        'aria-label': (it.done ? 'Tamamlandı: ' : 'Tamamla: ') + it.text,
        onclick: () => (S.setItem(date, it.id, { done: !it.done }), refresh()),
      },
      icon('check')
    ),
    h(
      'div',
      { class: 'it-main', role: 'button', tabindex: '0', onclick: onMain, onkeydown: (e) => e.key === 'Enter' && onMain() },
      showBlock ? h('span', { class: 'it-block' }, blockName(it.block)) : null,
      h('div', { class: 'it-text' }, itemText(it)),
      sub ? h('div', { class: 'it-sub' }, sub) : null,
      it.modeNote ? h('div', { class: 'it-badge' }, it.modeNote) : null,
      it.note && !isOpen ? h('div', { class: 'it-note' }, icon('note'), it.note) : null,
      it.session ? h('div', { class: 'it-link' }, icon('ball'), 'Seans detayı', icon('right')) : null
    ),
    timeChip(date, it)
  );
  if (!isOpen) return row;
  return h('div', { class: 'item-wrap' }, row, moreRow(date, it));
}

export function timeChip(date, it) {
  const label = h('span', { class: 'time-label' }, it.time ? it.time : icon('clock'));
  const input = h('input', { type: 'time', class: 'time-input', value: it.time || '', 'aria-label': 'Saat ata: ' + it.text });
  let pending = null;
  const commit = () => {
    if (pending === null || pending === (it.time || '')) return;
    S.setItem(date, it.id, { time: pending || '--' });
    pending = null;
    refresh();
  };
  const onVal = () => {
    pending = input.value;
    label.textContent = input.value || '';
    if (document.activeElement !== input) commit();
  };
  input.addEventListener('input', onVal);
  input.addEventListener('change', onVal);
  input.addEventListener('blur', commit);
  return h('label', { class: 'time-chip' + (it.time ? ' set' : '') }, label, input);
}

function moreRow(date, it) {
  const note = h('textarea', {
    class: 'note-input',
    rows: '2',
    maxlength: '280',
    placeholder: 'Kısa not…',
    value: it.note || '',
    oninput: (e) => S.setItem(date, it.id, { note: e.target.value }),
  });
  const actions = [];
  if (it.link === 'journal')
    actions.push(
      h('button', { type: 'button', class: 'btn small', onclick: () => go(`#/journal/yeni?date=${date}${it.journalType ? '&type=' + encodeURIComponent(it.journalType) : ''}`) }, 'Journal yaz')
    );
  if (it.link === 'body') actions.push(h('button', { type: 'button', class: 'btn small', onclick: () => go(`#/testler/vucut/yeni?date=${date}`) }, 'Kilo / bel gir'));
  if (it.link === 'tests') actions.push(h('button', { type: 'button', class: 'btn small', onclick: () => go(`#/testler/yeni?date=${date}`) }, 'Test sonuçlarını gir'));
  if (it.time)
    actions.push(h('button', { type: 'button', class: 'btn small ghost', onclick: () => (S.setItem(date, it.id, { time: '--' }), refresh()) }, 'Saati kaldır'));
  actions.push(h('button', { type: 'button', class: 'btn small ghost', onclick: () => ((expanded = null), refresh()) }, 'Kapat'));
  return h('div', { class: 'it-more' }, note, h('div', { class: 'row-wrap' }, actions));
}
