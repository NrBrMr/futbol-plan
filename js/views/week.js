import { h, add, iconBtn, ring, seg, refresh, go } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { titleOf } from './today.js';

let selected = null; // seçili gün

export function renderWeek(root, params) {
  const base = params.date && D.isValidISO(params.date) ? params.date : D.today();
  const mon = D.mondayOf(base);
  const dates = D.weekDates(mon);
  const sun = dates[6];
  const hali = S.weekIsHali(mon);
  if (!selected || !dates.includes(selected)) selected = dates.includes(base) && params.date ? base : dates.includes(D.today()) ? D.today() : mon;

  const m0 = D.parse(mon);
  const m1 = D.parse(sun);
  const range = m0.getMonth() === m1.getMonth() ? `${m0.getDate()} – ${m1.getDate()} ${D.MONTHS[m1.getMonth()]}` : `${m0.getDate()} ${D.MONTHS_SHORT[m0.getMonth()]} – ${m1.getDate()} ${D.MONTHS_SHORT[m1.getMonth()]}`;
  const phases = [...new Set(dates.map((d) => E.phaseFor(d)).filter(Boolean))];

  root.append(
    h(
      'header',
      { class: 'page-head' },
      h(
        'div',
        { class: 'week-head' },
        h('div', null, h('div', { class: 'eyebrow' }, phases.length ? phases.map((p) => p.name).join(' → ') : 'Plan dışı'), h('h1', { class: 'display', style: { fontSize: '36px' } }, range)),
        h('div', { class: 'row-flex', style: { gap: '6px' } }, iconBtn('left', 'Önceki hafta', () => go('#/hafta/' + D.addDays(mon, -7))), iconBtn('right', 'Sonraki hafta', () => go('#/hafta/' + D.addDays(mon, 7))))
      ),
      mon !== D.mondayOf(D.today()) ? h('button', { type: 'button', class: 'link', onclick: () => go('#/hafta') }, 'Bu haftaya dön') : null
    ),
    seg(
      [
        { value: 'hasiz', label: 'Halı sahasız hafta' },
        { value: 'hali', label: 'Halı sahalı hafta' },
      ],
      hali ? 'hali' : 'hasiz',
      (v) => {
        S.setWeekHali(mon, v === 'hali');
        refresh();
      },
      { full: true }
    ),
    h('p', { class: 'muted small', style: { margin: '10px 4px 0' } }, 'Halı sahalı haftada: Pzt top yok · Çar tam dinlenme · Cmt plyo yarı hacim · Paz halı saha'),
    E.weekHasRed(mon) && hali ? h('div', { class: 'warn-line' }, 'Bu hafta KIRMIZI gün oldu → Pazar halı saha yok') : null,
    strip(dates),
    detail(selected)
  );
}

function strip(dates) {
  return h(
    'div',
    { class: 'daystrip stagger' },
    dates.map((d, i) => {
      const day = E.resolveDay(d);
      const p = E.progress(day);
      const pct = day.phase && p.total ? p.done / p.total : 0;
      const m = day.mode;
      const showMode = day.phase && (m.hasCheck || m.level > 0 || m.overridden);
      return h(
        'button',
        {
          type: 'button',
          class: 'dayc' + (d === selected ? ' sel' : '') + (d === D.today() ? ' today' : ''),
          style: { '--i': i },
          'aria-pressed': d === selected ? 'true' : 'false',
          'aria-label': D.fmtLong(d),
          onclick: () => {
            selected = d;
            refresh();
          },
        },
        h('span', { class: 'd-name' }, D.DAY_SHORT[i]),
        ring(pct, { size: 40, stroke: 3, key: 'wk-' + d, val: String(D.parse(d).getDate()) }),
        h('span', { class: 'd-mode ' + (showMode ? m.key : 'none') })
      );
    })
  );
}

function detail(date) {
  const day = E.resolveDay(date);
  const card = h('section', { class: 'glass day-detail swap' });
  const p = E.progress(day);
  add(card, 
    h(
      'div',
      { class: 'row-flex' },
      h('div', { class: 'spacer' }, h('div', { class: 'eyebrow accent' }, [day.phase?.name, day.special?.title].filter(Boolean).join(' · ') || 'Plan dışı'), h('div', { class: 'h2', style: { marginTop: '4px' } }, D.fmtLong(date))),
      day.phase && p.total ? h('div', { class: 'serif', style: { fontSize: '22px' } }, `${p.done}/${p.total}`) : null
    )
  );
  if (!day.phase) {
    add(card, h('p', { class: 'muted' }, 'Bu gün plan dışında.'));
    return card;
  }
  const groups = day.blocks.filter((b) => b.items.length);
  add(card, 
    h(
      'div',
      { style: { marginTop: '12px' } },
      groups.map((b) =>
        h(
          'div',
          { class: 'mini-group' },
          h('div', { class: 'eyebrow', style: { paddingTop: '3px' } }, b.name),
          h(
            'div',
            { class: 'mini-items' },
            b.items.map((it) => h('div', { class: `mini st-${it.status}` + (it.done ? ' done' : '') }, it.time ? h('span', { class: 'm-time' }, it.time) : null, h('span', null, titleOf(it))))
          )
        )
      )
    ),
    h('button', { type: 'button', class: 'btn primary block', style: { marginTop: '16px' }, onclick: () => go('#/bugun/' + date) }, 'Günü aç')
  );
  return card;
}
