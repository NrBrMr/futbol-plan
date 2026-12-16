import { h, iconBtn, toggle, refresh, go, topbar } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';

export function renderWeek(root, params) {
  const base = params.date && D.isValidISO(params.date) ? params.date : D.today();
  const mon = D.mondayOf(base);
  const dates = D.weekDates(mon);
  const sun = dates[6];
  const hali = S.weekIsHali(mon);
  const plan = E.getPlan();

  const phases = [...new Set(dates.map((d) => E.phaseFor(d)).filter(Boolean))];
  const range =
    D.parse(mon).getMonth() === D.parse(sun).getMonth()
      ? `${D.parse(mon).getDate()}–${D.fmtShort(sun)}`
      : `${D.fmtShort(mon)} – ${D.fmtShort(sun)}`;

  root.append(
    topbar({
      title: range,
      sub: phases.length ? phases.map((p) => p.name).join(' → ') : h('span', { class: 'muted' }, 'Plan dışı'),
      left: iconBtn('left', 'Önceki hafta', () => go('#/hafta/' + D.addDays(mon, -7))),
      right: iconBtn('right', 'Sonraki hafta', () => go('#/hafta/' + D.addDays(mon, 7))),
    }),
    mon !== D.mondayOf(D.today()) ? h('div', { class: 'center-row' }, h('button', { type: 'button', class: 'link-btn', onclick: () => go('#/hafta') }, 'Bu haftaya dön')) : null,
    h(
      'section',
      { class: 'card tight' + (hali ? ' hali-on' : '') },
      toggle(hali, (on) => (S.setWeekHali(mon, on), refresh()), 'Halı sahalı hafta', 'Pzt top yok · Çar tam dinlenme · Cmt plyo yarı hacim · Paz halı saha')
    ),
    E.weekHasRed(mon) && hali ? h('div', { class: 'warn-row card' }, 'Bu hafta KIRMIZI gün oldu → Pazar halı saha yok') : null,
    h(
      'div',
      { class: 'week-list' },
      dates.map((d) => dayCard(d, plan))
    )
  );
}

function dayCard(date, plan) {
  const day = E.resolveDay(date);
  const isToday = date === D.today();
  const i = D.dowIndex(date);
  const p = E.progress(day);
  const head = h(
    'div',
    { class: 'dc-head' },
    h('span', { class: 'dc-day' }, D.DAY_SHORT[i]),
    h('span', { class: 'dc-date' }, D.fmtShort(date)),
    day.special ? h('span', { class: 'dc-special' }, '★ ' + day.special.title) : null,
    h('span', { class: 'dc-spacer' }),
    day.phase && (day.mode.hasCheck || day.mode.level > 0 || day.mode.overridden)
      ? h('span', { class: `dc-mode mode-${day.mode.key}` }, day.mode.name)
      : null,
    day.weather ? h('span', { class: 'dc-flag' }, 'Kötü hava') : null,
    day.phase && p.total ? h('span', { class: 'dc-prog' + (p.done === p.total ? ' full' : '') }, `${p.done}/${p.total}`) : null
  );

  let body;
  if (!day.phase) {
    body = h('div', { class: 'dc-empty' }, 'Plan dışı');
  } else {
    const tenis = day.items.find((it) => it.id === 'ev-tenis' && it.status !== 'cut');
    body = h(
      'div',
      { class: 'dc-rows' },
      day.blocks
        .filter((b) => b.id !== 'her' && b.items.length)
        .map((b) =>
          h(
            'div',
            { class: 'dc-row' },
            h('span', { class: 'dc-label' }, b.name),
            h(
              'span',
              { class: 'dc-items' },
              b.items.map((it, idx) => [idx ? h('span', { class: 'sep' }, ' · ') : null, miniItem(it)])
            )
          )
        ),
      tenis?.sub ? h('div', { class: 'dc-row' }, h('span', { class: 'dc-label' }, 'Tenis'), h('span', { class: 'dc-items' }, tenis.sub)) : null
    );
  }
  return h('a', { class: 'card day-card' + (isToday ? ' today' : ''), href: '#/bugun/' + date }, head, body);
}

function miniItem(it) {
  const cls = 'mi st-' + it.status + (it.done ? ' done' : '');
  if (it.status === 'replaced') return h('span', { class: cls }, h('s', null, it.text), ' → ', h('b', null, it.newText));
  return h('span', { class: cls }, it.time ? h('span', { class: 'mi-time' }, it.time + ' ') : null, it.text);
}
