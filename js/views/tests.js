import { h, icon, iconBtn, go, topbar, backBtn, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { lineChart, fmtVal } from '../chart.js';

const COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'];

function cfg(kind) {
  const plan = E.getPlan();
  return kind === 'body'
    ? { list: 'body', defs: plan.body, base: '#/testler/vucut', title: 'Vücut', addLabel: 'Yeni kilo / bel ölçümü' }
    : { list: 'tests', defs: plan.tests, base: '#/testler', title: 'Testler', addLabel: 'Yeni test sonucu' };
}

/** Bir tanımın grafik serileri: [{ key, label }] */
function fieldsOf(def) {
  if (def.fields?.length) return def.fields.map((f) => ({ key: `${def.id}.${f.id}`, label: f.label }));
  return [{ key: def.id, label: def.name }];
}

const unitOf = (def) => (def.max ? `/${def.max}` : def.unit ? ` ${def.unit}` : '');

export function renderTests(root, { kind }) {
  const c = cfg(kind);
  const entries = S.get()[c.list];
  root.append(
    topbar({ title: 'Testler ve ölçümler', sub: `${S.get().tests.length} test · ${S.get().body.length} vücut kaydı`, right: iconBtn('plus', c.addLabel, () => go(c.base + '/yeni')) }),
    h(
      'div',
      { class: 'seg wide' },
      [
        ['tests', 'Testler', '#/testler'],
        ['body', 'Kilo / bel', '#/testler/vucut'],
      ].map(([k, label, href]) => h('a', { class: 'seg-btn' + (kind === k ? ' on' : ''), href }, label))
    ),
    h('button', { type: 'button', class: 'btn block-btn', onclick: () => go(c.base + '/yeni') }, icon('plus'), c.addLabel)
  );

  if (!entries.length) {
    root.append(h('p', { class: 'empty' }, kind === 'body' ? 'Pzt ve Per sabah aç kiloyu, Pzt beli buraya gir.' : 'Haftalık test sonuçlarını girince her test için grafik çıkar.'));
  }

  c.defs.forEach((def) => {
    const fields = fieldsOf(def);
    const series = fields.map((f, i) => ({
      label: f.label,
      color: COLORS[i],
      points: entries
        .filter((e) => e.values && e.values[f.key] !== undefined && e.values[f.key] !== null && e.values[f.key] !== '')
        .map((e) => ({ date: e.date, value: Number(e.values[f.key]) }))
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    }));
    if (!series.some((s) => s.points.length) && entries.length) {
      root.append(h('section', { class: 'card chart-card dim' }, h('div', { class: 'cc-head' }, h('div', null, h('div', { class: 'cc-name' }, def.name), def.hint ? h('div', { class: 'muted small' }, def.hint) : null), h('span', { class: 'muted small' }, 'veri yok'))));
      return;
    }
    if (!entries.length) return;

    const readout = h('div', { class: 'cc-read' });
    const paint = (date) => {
      const target = date;
      readout.replaceChildren(
        ...series.map((s) => {
          const pts = s.points;
          if (!pts.length) return null;
          const idx = target ? pts.findIndex((p) => p.date === target) : pts.length - 1;
          if (idx < 0) return h('div', { class: 'cc-val' }, h('span', { class: 'muted small' }, (series.length > 1 ? s.label + ' ' : '') + '—'));
          const p = pts[idx];
          const prev = pts[idx - 1];
          const delta = prev ? p.value - prev.value : null;
          return h(
            'div',
            { class: 'cc-val' },
            series.length > 1 ? h('span', { class: 'cc-sw', style: { background: s.color } }) : null,
            series.length > 1 ? h('span', { class: 'cc-lab' }, s.label) : null,
            h('b', null, fmtVal(p.value)),
            h('span', { class: 'muted' }, unitOf(def)),
            delta !== null && delta !== 0 ? h('span', { class: 'cc-delta' }, (delta > 0 ? '+' : '−') + fmtVal(Math.abs(delta))) : null
          );
        }),
        h('div', { class: 'muted small cc-date' }, target ? D.fmtFull(target) : 'Son: ' + D.fmtFull(series.flatMap((s) => s.points).map((p) => p.date).sort().pop()))
      );
    };
    paint(null);
    const chart = lineChart(series, { max: def.max, onPick: paint });

    root.append(
      h(
        'section',
        { class: 'card chart-card' },
        h('div', { class: 'cc-head' }, h('div', null, h('div', { class: 'cc-name' }, def.name, def.unit ? h('span', { class: 'muted' }, ` (${def.unit})`) : null), def.hint ? h('div', { class: 'muted small' }, def.hint) : null), readout),
        series.length > 1
          ? h('div', { class: 'legend' }, series.map((s) => h('span', { class: 'lg' }, h('span', { class: 'cc-sw', style: { background: s.color } }), s.label)))
          : null,
        chart
      )
    );
  });

  if (entries.length) {
    root.append(
      h('h3', { class: 'block-title' }, 'Kayıtlar'),
      h(
        'div',
        { class: 'rec-list' },
        entries.map((e) =>
          h(
            'a',
            { class: 'card rec', href: `${c.base}/kayit/${e.id}` },
            h('b', null, D.fmtFull(e.date)),
            h(
              'div',
              { class: 'rec-vals' },
              c.defs.flatMap((def) =>
                fieldsOf(def)
                  .filter((f) => e.values?.[f.key] !== undefined && e.values[f.key] !== '')
                  .map((f) => h('span', null, (def.fields ? `${def.name} ${f.label}` : def.name) + ': ', h('b', null, fmtVal(e.values[f.key])), unitOf(def)))
              )
            )
          )
        )
      )
    );
  }
}

export function renderTestForm(root, { kind, id, query }) {
  const c = cfg(kind);
  const isNew = id === 'yeni';
  const existing = isNew ? null : S.get()[c.list].find((e) => e.id === id);
  if (!isNew && !existing) {
    root.append(topbar({ title: c.title, left: backBtn(c.base) }), h('p', { class: 'empty' }, 'Kayıt bulunamadı.'));
    return;
  }
  const d0 = query.get('date');
  const e = existing ? { ...existing, values: { ...existing.values } } : { date: d0 && D.isValidISO(d0) ? d0 : D.today(), values: {}, createdAt: Date.now() };

  const input = (def, f) =>
    h('input', {
      type: 'text',
      inputmode: 'decimal',
      class: 'num-field',
      placeholder: def.max ? `0-${def.max}` : '—',
      value: e.values[f.key] !== undefined ? String(e.values[f.key]).replace('.', ',') : '',
      'aria-label': def.name + (def.fields ? ' ' + f.label : ''),
      oninput: (ev) => {
        const raw = ev.target.value.trim().replace(',', '.');
        if (raw === '') delete e.values[f.key];
        else e.values[f.key] = raw;
      },
    });

  const rows = c.defs.map((def) => {
    const fields = fieldsOf(def);
    return h(
      'div',
      { class: 'm-row' },
      h('div', { class: 'm-name' }, h('b', null, def.name), def.hint ? h('div', { class: 'muted small' }, def.hint) : null),
      h(
        'div',
        { class: 'm-inputs' },
        fields.map((f) => h('label', { class: 'm-input' }, def.fields ? h('span', { class: 'muted small' }, f.label) : null, input(def, f), h('span', { class: 'muted small' }, def.max ? '/' + def.max : def.unit || '')))
      )
    );
  });

  const form = h(
    'form',
    {
      class: 'mform',
      onsubmit: (ev) => {
        ev.preventDefault();
        const vals = {};
        for (const [k, v] of Object.entries(e.values)) {
          const n = Number(v);
          if (isNaN(n)) return toast('Sayı değil: ' + v);
          vals[k] = n;
        }
        if (!Object.keys(vals).length) return toast('En az bir değer gir');
        S.upsert(c.list, { ...e, values: vals });
        toast('Kaydedildi');
        go(c.base);
      },
    },
    h('section', { class: 'card' }, h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tarih'), h('input', { type: 'date', value: e.date, required: true, onchange: (ev) => (e.date = ev.target.value) }))),
    h('section', { class: 'card' }, h('p', { class: 'muted small' }, 'Yaptığın testleri doldur, diğerlerini boş bırak.'), rows),
    h(
      'div',
      { class: 'form-actions' },
      !isNew
        ? h(
            'button',
            {
              type: 'button',
              class: 'btn ghost danger',
              onclick: () => {
                if (confirm('Bu kayıt silinsin mi?')) {
                  S.remove(c.list, e.id);
                  go(c.base);
                }
              },
            },
            icon('trash'),
            'Sil'
          )
        : null,
      h('button', { type: 'submit', class: 'btn primary' }, 'Kaydet')
    )
  );

  root.append(topbar({ title: isNew ? c.addLabel : c.title, sub: kind === 'body' ? 'Sabah aç' : 'Haftalık test', left: backBtn(c.base) }), form);
}
