import { h, iconBtn, go, topbar } from '../ui.js';
import * as D from '../dates.js';
import * as E from '../engine.js';

const WHEN_LABEL = (w) => {
  if (!w) return [];
  const out = [];
  if (w.week === 'hali') out.push('Halı sahalı hafta');
  if (w.week === 'hasiz') out.push('Halı sahasız hafta');
  if (w.flag === 'ivme') out.push("Faz 2'den itibaren");
  if (w.notDays) out.push(w.notDays.map((k) => D.DAY_SHORT[D.DAY_KEYS.indexOf(k)]).join(', ') + ' hariç');
  return out;
};

export function renderRules(root) {
  const plan = E.getPlan();
  const today = D.today();
  const cur = E.phaseFor(today);

  root.append(
    topbar({ title: 'Kurallar ve plan', sub: 'Salt okunur · data/plan.json', right: iconBtn('gear', 'Ayarlar', () => go('#/ayarlar')) }),
    nav(),

    sec(
      'fazlar',
      'Fazlar',
      h(
        'ol',
        { class: 'phase-list' },
        plan.phases.map((p) =>
          h(
            'li',
            { class: cur?.id === p.id ? 'current' : '' },
            h('div', { class: 'ph-head' }, h('b', null, p.name), h('span', { class: 'ph-date' }, p.end ? `${D.fmtShort(p.start)} – ${D.fmtFull(p.end)}` : `${D.fmtFull(p.start)} sonrası`), cur?.id === p.id ? h('span', { class: 'pill now' }, 'Şu an') : null),
            h('div', { class: 'ph-desc' }, p.desc)
          )
        )
      )
    ),

    sec(
      'kesme',
      'Kesme kuralları',
      h('div', { class: 'rule-box keep' }, h('div', { class: 'rb-title' }, 'Asla kesilmez'), h('div', null, plan.modes.neverCut.join(' · '))),
      ['sari', 'kirmizi'].map((k) =>
        h(
          'div',
          { class: `rule-box mode-${k}` },
          h('div', { class: 'rb-title' }, plan.modes[k].name, h('span', { class: 'rb-trigger' }, plan.modes[k].trigger)),
          h('div', null, plan.modes[k].summary)
        )
      ),
      h(
        'div',
        { class: 'rule-box' },
        h('div', { class: 'rb-title' }, 'Eşikler'),
        h(
          'div',
          null,
          `Uyku < ${plan.thresholds.sleepMin} sa → SARI · Yorgunluk ${plan.thresholds.fatigueSari} → SARI · Yorgunluk ≥ ${plan.thresholds.fatigueKirmizi} → KIRMIZI · Ağrı → en az SARI · Sıkışma → KIRMIZI · Ağrı/sıkışmada "${plan.modes.painWarning}" uyarısı`
        )
      ),
      h('div', { class: 'rule-box' }, h('div', { class: 'rb-title' }, plan.weather.name), h('div', null, `${plan.weather.desc} → saha seansları: ${plan.weather.alt.text}`))
    ),

    sec('kurallar', 'Önemli kurallar', h('ol', { class: 'rules' }, plan.rules.map((r) => h('li', null, r)))),

    sec(
      'sablon',
      'Top seansı şablonu',
      h(
        'ol',
        { class: 'tpl' },
        plan.sessionTemplate.blocks.map((b) =>
          h('li', null, h('div', { class: 'ph-head' }, h('b', null, b.name), h('span', { class: 'ph-date' }, b.duration)), b.items.length ? h('div', { class: 'ph-desc' }, b.items.join(' · ')) : null)
        )
      )
    ),

    sec(
      'hergun',
      'Her gün',
      h(
        'ul',
        { class: 'plain' },
        plan.everyday.map((it) =>
          h(
            'li',
            null,
            h('b', null, it.text),
            it.detail ? ` · ${it.detail}` : '',
            it.byDay
              ? h(
                  'div',
                  { class: 'byday' },
                  D.DAY_KEYS.map((k, i) => h('span', null, h('b', null, D.DAY_SHORT[i]), ' ', it.byDay[k] || '—'))
                )
              : null,
            tags(WHEN_LABEL(it.when))
          )
        )
      )
    ),

    sec(
      'hafta',
      'Haftalık plan',
      h('p', { class: 'muted small' }, 'Top süresi ve plyo temas sayısı faza göre: ' + plan.phases.filter((p) => p.params?.top).map((p) => `${p.name}: top ${p.params.top} dk, plyo ${p.params.plyo}`).join(' · ')),
      D.DAY_KEYS.map((k, i) => {
        const d = plan.week[k] || {};
        return h(
          'div',
          { class: 'wk-day' },
          h('div', { class: 'wk-name' }, D.DAY_NAMES[i]),
          ['sabah', 'gym', 'aksam'].map((b) =>
            (d[b] || []).length
              ? h(
                  'div',
                  { class: 'wk-block' },
                  h('span', { class: 'dc-label' }, plan.blocks.find((x) => x.id === b).name),
                  h(
                    'ul',
                    { class: 'plain' },
                    d[b].map((it) =>
                      h(
                        'li',
                        null,
                        it.text,
                        it.detail ? h('span', { class: 'muted' }, ' · ' + it.detail) : null,
                        tags([...WHEN_LABEL(it.when), ...(it.variants?.hali ? ['Halı sahalı haftada: ' + (it.variants.hali.detail || it.variants.hali.text)] : []), ...(it.time ? [it.time] : [])])
                      )
                    )
                  )
                )
              : null
          )
        );
      }),
      plan.phases.filter((p) => p.week).map((p) => h('p', { class: 'muted small' }, `${p.name} (${D.fmtShort(p.start)} – ${D.fmtShort(p.end)}) kendi planını kullanır: ` + Object.values(p.week).flatMap((d) => Object.values(d).flat()).map((it) => it.text).join(', ') + ' + her gün maddeleri.'))
    ),

    sec(
      'ozel',
      'Özel tarihler',
      h(
        'ul',
        { class: 'plain' },
        plan.specialDates.map((s) =>
          h('li', null, h('a', { href: '#/bugun/' + s.date }, h('b', null, D.fmtShort(s.date))), ' · ', s.title, s.desc ? h('div', { class: 'muted small' }, s.desc) : null)
        )
      )
    )
  );
}

function nav() {
  const items = [
    ['fazlar', 'Fazlar'],
    ['kesme', 'Kesme'],
    ['kurallar', 'Kurallar'],
    ['sablon', 'Şablon'],
    ['hafta', 'Hafta'],
    ['ozel', 'Özel'],
  ];
  return h(
    'div',
    { class: 'chips scroll' },
    items.map(([id, label]) =>
      h('button', { type: 'button', class: 'chip', onclick: () => document.getElementById('r-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, label)
    )
  );
}

function sec(id, title, ...kids) {
  return h('section', { class: 'card', id: 'r-' + id }, h('h2', { class: 'card-title' }, title), ...kids);
}

function tags(list) {
  if (!list.length) return null;
  return h('span', { class: 'tags' }, list.map((t) => h('span', { class: 'tag' }, t)));
}
