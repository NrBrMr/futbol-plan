import { h, icon, iconBtn, seg, refresh, go } from '../ui.js';
import * as D from '../dates.js';
import * as E from '../engine.js';

let selPhase = null;
let selDay = null;
let selWeek = 'hasiz';
const openAcc = new Set(['sari']);

export function renderPlan(root) {
  const plan = E.getPlan();
  const today = D.today();
  const cur = E.phaseFor(today);
  if (!selPhase) selPhase = (cur || plan.phases[0]).id;
  if (!selDay) selDay = D.dayKey(today);

  root.append(
    h(
      'header',
      { class: 'page-head' },
      h('div', { class: 'row-flex' }, h('div', { class: 'eyebrow spacer' }, 'Ana plan'), iconBtn('gear', 'Ayarlar', () => go('#/ayarlar'))),
      h('h1', { class: 'display' }, 'Plan')
    ),
    phases(plan, today, cur),
    weekly(plan),
    rulesOfCut(plan),
    template(plan),
    rules(plan),
    specials(plan)
  );
}

// ---------- Fazlar ----------

function phases(plan, today, cur) {
  const p = plan.phases.find((x) => x.id === selPhase) || plan.phases[0];
  const len = (x) => (x.end ? D.daysBetween(x.start, x.end) + 1 : 14);
  const track = h(
    'div',
    { class: 'phase-track' },
    plan.phases.map((x) => {
      let fill = 0;
      if (today > (x.end || '9999')) fill = 1;
      else if (today >= x.start) fill = x.end ? (D.daysBetween(x.start, today) + 1) / len(x) : 0.15;
      return h(
        'button',
        {
          type: 'button',
          class: 'ph-seg' + (cur?.id === x.id ? ' cur' : '') + (x.id === p.id ? ' sel' : ''),
          style: { flex: String(Math.max(3, len(x))) },
          onclick: () => {
            selPhase = x.id;
            refresh();
          },
        },
        h('span', { class: 'ph-fill', style: { width: fill * 100 + '%' } }),
        h('span', null, x.name.replace('Faz ', 'F'))
      );
    })
  );

  const isCur = cur?.id === p.id;
  const started = today >= p.start;
  const ended = p.end && today > p.end;
  const counts = [];
  if (!started) counts.push(['Başlamasına', D.daysBetween(today, p.start), 'gün']);
  else if (isCur && p.end) {
    counts.push(['Gün', D.daysBetween(p.start, today) + 1, '/ ' + len(p)]);
    counts.push(['Kalan', D.daysBetween(today, p.end), 'gün']);
  } else if (isCur) counts.push(['Gün', D.daysBetween(p.start, today) + 1, '']);
  else if (ended) counts.push(['Durum', 'Bitti', '']);

  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'eyebrow' }, 'Fazlar'),
    track,
    h(
      'div',
      { class: 'glass ph-card swap' },
      h('div', { class: 'row-flex' }, h('div', { class: 'h2 spacer' }, p.name), isCur ? h('span', { class: 'pill accent' }, 'Şu an') : null),
      h('div', { class: 'ph-dates' }, p.end ? `${D.fmtFull(p.start)} – ${D.fmtFull(p.end)}` : `${D.fmtFull(p.start)} sonrası`),
      h('div', { class: 'ph-desc' }, p.desc),
      counts.length
        ? h(
            'div',
            { class: 'ph-count' },
            counts.map(([l, v, u]) => h('div', null, h('div', { class: 'eyebrow' }, l), h('div', { class: 'c-val' }, String(v), h('small', { class: 'muted', style: { fontSize: '13px', marginLeft: '4px' } }, u))))
          )
        : null
    )
  );
}

// ---------- Haftalık şablon ----------

function weekly(plan) {
  const phase = plan.phases.find((x) => x.id === selPhase) || plan.phases[0];
  const blocks = E.templateDay(selDay, selWeek, phase);
  const ev = plan.everyday.filter((it) => !(it.when?.notDays || []).includes(selDay));
  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Haftalık şablon'), h('span', { class: 'muted small' }, phase.name)),
    h(
      'div',
      { class: 'chips daychips' },
      D.DAY_KEYS.map((k, i) =>
        h(
          'button',
          {
            type: 'button',
            class: 'chip' + (k === selDay ? ' on' : ''),
            onclick: () => {
              selDay = k;
              refresh();
            },
          },
          D.DAY_SHORT[i]
        )
      )
    ),
    h(
      'div',
      { style: { marginTop: '10px' } },
      seg(
        [
          { value: 'hasiz', label: 'Halı sahasız' },
          { value: 'hali', label: 'Halı sahalı' },
        ],
        selWeek,
        (v) => {
          selWeek = v;
          refresh();
        },
        { full: true }
      )
    ),
    h(
      'div',
      { class: 'glass tpl-day swap', style: { animation: 'rise .45s var(--ease-out) both' } },
      h('div', { class: 'eyebrow accent' }, D.DAY_NAMES[D.DAY_KEYS.indexOf(selDay)]),
      blocks.filter((b) => b.items.length).length
        ? blocks
            .filter((b) => b.items.length)
            .map((b) =>
              h(
                'div',
                { class: 'mini-group' },
                h('div', { class: 'eyebrow', style: { paddingTop: '3px' } }, b.name),
                h('div', { class: 'mini-items' }, b.items.map((it) => h('div', { class: 'mini' }, it.time ? h('span', { class: 'm-time' }, it.time) : null, h('span', null, it.text, it.detail ? h('span', { class: 'muted' }, ' · ' + it.detail) : null))))
              )
            )
        : h('p', { class: 'muted' }, 'Bu gün için ek madde yok.'),
      h(
        'div',
        { class: 'mini-group' },
        h('div', { class: 'eyebrow', style: { paddingTop: '3px' } }, 'Her gün'),
        h('div', { class: 'mini-items' }, ev.map((it) => h('div', { class: 'mini' }, h('span', null, it.text, it.byDay ? h('span', { class: 'muted' }, ' · ' + (it.byDay[selDay] || '')) : null))))
      )
    )
  );
}

// ---------- Kesme kuralları ----------

function acc(id, cls, title, sub, body) {
  const open = openAcc.has(id);
  const el = h(
    'div',
    { class: `acc ${cls}` + (open ? ' open' : '') },
    h(
      'button',
      {
        type: 'button',
        class: 'acc-head',
        'aria-expanded': open ? 'true' : 'false',
        onclick: () => {
          const now = !el.classList.contains('open');
          el.classList.toggle('open', now);
          now ? openAcc.add(id) : openAcc.delete(id);
        },
      },
      cls.startsWith('mode-') ? h('span', { class: 'dot' }) : null,
      h('span', { class: 'a-title' }, title, sub ? h('div', { class: 'muted small', style: { fontWeight: 500, marginTop: '2px' } }, sub) : null),
      h('span', { class: 'chev' }, icon('down'))
    ),
    h('div', { class: 'acc-body' }, h('div', null, h('div', { class: 'acc-inner' }, body)))
  );
  return el;
}

function rulesOfCut(plan) {
  const t = plan.thresholds;
  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Kesme kuralları')),
    acc('keep', '', 'Asla kesilmez', null, plan.modes.neverCut.join(' · ')),
    acc('normal', 'mode-normal', plan.modes.normal.name, 'Uyku ve yorgunluk yerinde', plan.modes.normal.summary),
    acc('sari', 'mode-sari', plan.modes.sari.name, plan.modes.sari.trigger, plan.modes.sari.summary),
    acc('kirmizi', 'mode-kirmizi', plan.modes.kirmizi.name, plan.modes.kirmizi.trigger, [plan.modes.kirmizi.summary, h('div', { style: { marginTop: '8px' } }, `Ağrı ya da sıkışmada: "${plan.modes.painWarning}".`)]),
    acc(
      'esik',
      '',
      'Eşikler',
      null,
      `Uyku < ${t.sleepMin} sa → SARI · Yorgunluk ${t.fatigueSari} → SARI · Yorgunluk ≥ ${t.fatigueKirmizi} → KIRMIZI · Başka ağrı → en az SARI · Sıkışma → KIRMIZI · 2 gün üst üste SARI → KIRMIZI`
    ),
    acc('hava', '', plan.weather.name, plan.weather.desc, `Saha seansları kapanır → ${plan.weather.alt.text}.`)
  );
}

// ---------- Seans şablonu ----------

function template(plan) {
  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Top seansı şablonu')),
    h(
      'div',
      { class: 'steps' },
      plan.sessionTemplate.blocks.map((b, i) =>
        h('div', { class: 'step' }, h('div', { class: 's-num' }, String(i + 1)), h('div', null, h('div', { class: 's-name' }, b.name, h('span', { class: 'muted', style: { fontWeight: 500 } }, ' · ' + b.duration)), b.items.length ? h('div', { class: 's-sub' }, b.items.join(' · ')) : null))
      )
    )
  );
}

// ---------- Kurallar ----------

function rules(plan) {
  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Kurallar'), h('span', { class: 'muted small' }, `${plan.rules.length} kural`)),
    h(
      'div',
      { class: 'glass rules-list' },
      plan.rules.map((r, i) => h('div', { class: 'rule' }, h('span', { class: 'r-n' }, String(i + 1).padStart(2, '0')), h('span', null, r)))
    )
  );
}

function specials(plan) {
  return h(
    'section',
    { class: 'section' },
    h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Özel tarihler')),
    h(
      'div',
      { class: 'glass hist' },
      plan.specialDates.map((s) =>
        h('a', { href: '#/bugun/' + s.date }, h('span', null, h('span', { class: 'serif', style: { fontSize: '18px', marginRight: '10px' } }, D.fmtShort(s.date)), s.title), icon('right'))
      )
    )
  );
}
