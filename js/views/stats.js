import { h, icon, seg, go, pagebar, toast, countUp } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { lineChart, sparkline, fmtVal } from '../chart.js';

const SERIES = ['var(--series-1)', 'var(--series-2)'];

function defsOf(kind) {
  const plan = E.getPlan();
  return kind === 'body' ? plan.body : plan.tests;
}
function findDef(id) {
  const plan = E.getPlan();
  const t = plan.tests.find((d) => d.id === id);
  if (t) return { def: t, kind: 'tests' };
  const b = plan.body.find((d) => d.id === id);
  return b ? { def: b, kind: 'body' } : null;
}
function fieldsOf(def) {
  if (def.fields?.length) return def.fields.map((f) => ({ key: `${def.id}.${f.id}`, label: f.label }));
  return [{ key: def.id, label: def.name }];
}
const unitOf = (def) => (def.max ? `/${def.max}` : def.unit || '');
function pointsOf(entries, key) {
  return entries
    .filter((e) => e.values && e.values[key] !== undefined && e.values[key] !== null && e.values[key] !== '')
    .map((e) => ({ date: e.date, value: Number(e.values[key]), id: e.id }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ======================================================================

export function renderStats(root, { tab }) {
  root.append(
    h('header', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Takip'), h('h1', { class: 'display' }, 'İstatistik')),
    seg(
      [
        { value: 'genel', label: 'Genel' },
        { value: 'testler', label: 'Testler' },
        { value: 'vucut', label: 'Kilo / bel' },
      ],
      tab,
      (v) => go('#/istatistik/' + v),
      { full: true }
    )
  );
  if (tab === 'genel') overview(root);
  else tiles(root, tab === 'vucut' ? 'body' : 'tests');
}

// ---------- Genel ----------

function overview(root) {
  const today = D.today();
  const start = E.planStart();
  const streak = E.streak(today);

  const last = (n) => Array.from({ length: n }, (_, i) => D.addDays(today, i - n + 1)).filter((d) => d >= start);
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const comp = (dates) => avg(dates.map((d) => E.completion(d)).filter((c) => c !== null));

  const weekDates = D.weekDates(today).filter((d) => d <= today && d >= start);
  const wk = comp(weekDates);
  const m30 = comp(last(30));

  const streakVal = h('span', null, '0');
  countUp(streakVal, streak, { duration: 1100 });
  const wkVal = h('span', null, '—');
  if (wk !== null) countUp(wkVal, Math.round(wk * 100));
  const mVal = h('span', null, '—');
  if (m30 !== null) countUp(mVal, Math.round(m30 * 100));

  // son 14 gün
  const days14 = Array.from({ length: 14 }, (_, i) => D.addDays(today, i - 13));
  const bars = h(
    'div',
    { class: 'bars' },
    days14.map((d, i) => {
      const c = d >= start ? E.completion(d) : null;
      const pct = c === null ? 0 : c;
      return h(
        'div',
        { class: 'bar' + (d === today ? ' today' : ''), title: `${D.fmtShort(d)}: ${c === null ? '—' : Math.round(pct * 100) + '%'}` },
        h('div', { class: 'b-col' + (pct === 0 ? ' zero' : ''), style: { height: Math.max(3, pct * 100) + '%', '--i': i } }),
        h('div', { class: 'b-lab' }, String(D.parse(d).getDate()))
      );
    })
  );

  // mod dağılımı ve kontrol ortalamaları (son 30 gün)
  const dates30 = last(30);
  const counts = { normal: 0, sari: 0, kirmizi: 0 };
  const sleeps = [];
  const fats = [];
  dates30.forEach((d) => {
    const c = S.day(d).check;
    if (!c) return;
    counts[E.modeFor(d).key]++;
    if (c.sleep !== undefined && c.sleep !== null && c.sleep !== '') sleeps.push({ date: d, value: Number(c.sleep) });
    if (c.fatigue) fats.push({ date: d, value: Number(c.fatigue) });
  });
  const totalChecks = counts.normal + counts.sari + counts.kirmizi;
  const plan = E.getPlan();

  root.append(
    h(
      'section',
      { class: 'section kpis stagger' },
      h(
        'div',
        { class: 'glass kpi hero-kpi', style: { '--i': 0 } },
        h('div', { class: 'flame' }, icon('flame')),
        h('div', null, h('div', { class: 'eyebrow accent' }, 'Disiplin serisi'), h('div', { class: 'k-val' }, streakVal, h('small', null, 'gün')), h('div', { class: 'k-sub' }, 'Planın en az %80\'ini tamamladığın ardışık günler'))
      ),
      h('div', { class: 'glass kpi', style: { '--i': 1 } }, h('div', { class: 'eyebrow' }, 'Bu hafta'), h('div', { class: 'k-val' }, wkVal, h('small', null, '%')), h('div', { class: 'k-sub' }, 'ortalama tamamlama')),
      h('div', { class: 'glass kpi', style: { '--i': 2 } }, h('div', { class: 'eyebrow' }, 'Son 30 gün'), h('div', { class: 'k-val' }, mVal, h('small', null, '%')), h('div', { class: 'k-sub' }, 'ortalama tamamlama'))
    ),

    h('section', { class: 'section glass' }, h('div', { class: 'row-flex' }, h('div', { class: 'eyebrow spacer' }, 'Son 14 gün'), h('span', { class: 'muted small' }, 'tamamlama %')), bars),

    h(
      'section',
      { class: 'section glass' },
      h('div', { class: 'row-flex' }, h('div', { class: 'eyebrow spacer' }, 'Mod dağılımı'), h('span', { class: 'muted small' }, `${totalChecks} kontrol · 30 gün`)),
      totalChecks
        ? [
            h(
              'div',
              { class: 'stackbar' },
              ['normal', 'sari', 'kirmizi'].map((k) => (counts[k] ? h('span', { style: { flex: String(counts[k]), background: `var(--${k === 'normal' ? 'ok' : k === 'sari' ? 'warn' : 'bad'})` } }) : null))
            ),
            h(
              'div',
              { class: 'legend' },
              ['normal', 'sari', 'kirmizi'].map((k) => h('span', { class: 'lg' }, h('span', { class: 'dot ' + k }), plan.modes[k].name, ' ', h('b', null, String(counts[k]))))
            ),
          ]
        : h('p', { class: 'muted small' }, 'Günlük kontrol girdikçe burada görünür.')
    ),

    h(
      'section',
      { class: 'section kpis' },
      miniKpi('Ort. uyku', sleeps, 'sa', 1),
      miniKpi('Ort. yorgunluk', fats, '/10', 1)
    ),

    h(
      'section',
      { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Testler'), h('button', { type: 'button', class: 'link', onclick: () => go('#/istatistik/testler') }, 'Tümü →')),
      testsPreview()
    )
  );
}

function miniKpi(label, pts, unit, dec) {
  const last7 = pts.slice(-7);
  const a = last7.length ? last7.reduce((s, p) => s + p.value, 0) / last7.length : null;
  const v = h('span', null, '—');
  if (a !== null) countUp(v, a, { decimals: dec });
  return h('div', { class: 'glass kpi' }, h('div', { class: 'eyebrow' }, label), h('div', { class: 'k-val', style: { fontSize: '32px' } }, v, h('small', null, unit)), h('div', { class: 'k-sub' }, last7.length ? `son ${last7.length} kontrol` : 'veri yok'), pts.length > 1 ? sparkline(pts.slice(-14)) : null);
}

function testsPreview() {
  const entries = S.get().tests;
  if (!entries.length) return h('button', { type: 'button', class: 'glass press', style: { width: '100%', textAlign: 'left' }, onclick: () => go('#/istatistik/kayit/tests/yeni') }, h('div', { class: 'h3' }, 'İlk test sonuçlarını gir'), h('div', { class: 'muted small', style: { marginTop: '4px' } }, 'Haftalık testler grafiğe dönüşür.'));
  const defs = defsOf('tests').filter((d) => fieldsOf(d).some((f) => pointsOf(entries, f.key).length));
  return h('div', { class: 'tgrid stagger' }, defs.slice(0, 4).map((d, i) => tile(d, entries, i)));
}

// ---------- Test kutuları ----------

function tiles(root, kind) {
  const entries = S.get()[kind];
  const defs = defsOf(kind);
  root.append(h('section', { class: 'section tgrid stagger' }, defs.map((d, i) => tile(d, entries, i))));
  if (!entries.length) root.append(h('p', { class: 'empty' }, kind === 'body' ? 'Pzt ve Per sabah aç kiloyu, Pzt beli gir.' : 'Haftalık test sonuçlarını gir; her test için grafik oluşur.'));
  root.append(h('button', { type: 'button', class: 'fab', onclick: () => go(`#/istatistik/kayit/${kind}/yeni`) }, icon('plus'), kind === 'body' ? 'Ölçüm' : 'Test gir'));
}

function tile(def, entries, i) {
  const fields = fieldsOf(def);
  const p0 = pointsOf(entries, fields[0].key);
  const last = p0[p0.length - 1];
  const prev = p0[p0.length - 2];
  const delta = last && prev ? last.value - prev.value : null;
  const second = fields[1] ? pointsOf(entries, fields[1].key) : null;
  return h(
    'a',
    { class: 'glass press ttile' + (last ? '' : ' empty-t'), href: '#/istatistik/test/' + def.id, style: { '--i': i } },
    h('div', { class: 'tt-name' }, def.name),
    h('div', { class: 'tt-val' }, last ? fmtVal(last.value) : '—', h('small', null, (fields.length > 1 ? fields[0].label + ' ' : '') + unitOf(def))),
    second && second.length ? h('div', { class: 'tt-delta' }, `${fields[1].label} ${fmtVal(second[second.length - 1].value)}`) : null,
    delta !== null && delta !== 0 ? h('div', { class: 'tt-delta ' + (delta > 0 ? 'delta-up' : 'delta-down') }, fmtVal(Math.abs(delta)) + ' son ölçüme göre') : h('div', { class: 'tt-delta' }, last ? D.fmtShort(last.date) : def.hint || ''),
    p0.length > 1 ? sparkline(p0, { max: def.max }) : null
  );
}

// ---------- Test detayı ----------

export function renderTestDetail(root, { id }) {
  const found = findDef(id);
  if (!found) {
    root.append(pagebar({ back: '#/istatistik/testler', title: 'Bulunamadı' }));
    return;
  }
  const { def, kind } = found;
  const entries = S.get()[kind];
  const fields = fieldsOf(def);
  const series = fields.map((f, i) => ({ label: f.label, color: SERIES[i], dash: i === 1, points: pointsOf(entries, f.key) }));
  const has = series.some((x) => x.points.length);

  root.append(
    pagebar({ back: kind === 'body' ? '#/istatistik/vucut' : '#/istatistik/testler', eyebrow: kind === 'body' ? 'Kilo / bel' : 'Test' }),
    h('header', { class: 'page-head' }, h('h1', { class: 'display', style: { fontSize: '36px' } }, def.name), def.hint ? h('div', { class: 'muted', style: { marginTop: '6px' } }, def.hint) : null)
  );

  if (!has) {
    root.append(h('p', { class: 'empty' }, 'Bu test için henüz kayıt yok.'));
  } else {
    const read = h('div', { class: 'chart-read' });
    const paintRead = (date) => {
      const parts = series
        .filter((x) => x.points.length)
        .map((x) => {
          const p = date ? x.points.find((q) => q.date === date) : x.points[x.points.length - 1];
          return h('span', null, series.length > 1 ? h('span', { class: 'muted small' }, x.label + ' ') : null, h('span', { class: 'serif', style: { fontSize: '28px' } }, p ? fmtVal(p.value) : '—'), h('span', { class: 'muted small' }, ' ' + unitOf(def)));
        });
      const d = date || series.flatMap((x) => x.points).map((p) => p.date).sort().pop();
      read.replaceChildren(h('div', { class: 'row-flex', style: { gap: '16px' } }, parts), h('span', { class: 'muted small' }, D.fmtFull(d)));
    };
    paintRead(null);
    root.append(
      h(
        'section',
        { class: 'glass' },
        read,
        series.length > 1
          ? h(
              'div',
              { class: 'legend' },
              series.map((x) => h('span', { class: 'lg' }, h('span', { class: 'sw' + (x.dash ? ' dash' : ''), style: x.dash ? null : { background: x.color } }), x.label))
            )
          : null,
        lineChart(series, { max: def.max, onPick: paintRead, height: 210 })
      )
    );

    series.forEach((x) => {
      if (!x.points.length) return;
      const vals = x.points.map((p) => p.value);
      const first = vals[0];
      const lastV = vals[vals.length - 1];
      const ch = lastV - first;
      const pct = first ? (ch / Math.abs(first)) * 100 : null;
      const stat = (l, v) => h('div', null, h('div', { class: 'eyebrow' }, l), h('div', { class: 's-val' }, v));
      root.append(
        h(
          'section',
          { class: 'section' },
          series.length > 1 ? h('div', { class: 'eyebrow accent', style: { marginBottom: '-4px' } }, x.label) : null,
          h(
            'div',
            { class: 'statgrid' },
            stat('Son', fmtVal(lastV)),
            stat('Değişim', (ch > 0 ? '+' : ch < 0 ? '−' : '') + fmtVal(Math.abs(ch)) + (pct !== null && ch !== 0 ? ` (${ch > 0 ? '+' : '−'}${fmtVal(Math.abs(pct), 0)}%)` : '')),
            stat('Ortalama', fmtVal(vals.reduce((a, b) => a + b, 0) / vals.length)),
            stat('En yüksek', fmtVal(Math.max(...vals))),
            stat('En düşük', fmtVal(Math.min(...vals))),
            stat('Kayıt', String(vals.length))
          )
        )
      );
    });
  }

  // geçmiş
  const rows = entries
    .filter((e) => fields.some((f) => e.values?.[f.key] !== undefined && e.values[f.key] !== ''))
    .map((e) =>
      h(
        'a',
        { href: `#/istatistik/kayit/${kind}/${e.id}` },
        h('span', null, D.fmtFull(e.date)),
        h('span', { class: 'h-val' }, fields.map((f) => (e.values[f.key] !== undefined ? (fields.length > 1 ? f.label + ' ' : '') + fmtVal(e.values[f.key]) : null)).filter(Boolean).join(' · '), h('span', { class: 'muted small' }, ' ' + unitOf(def)))
      )
    );
  if (rows.length) root.append(h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Geçmiş')), h('div', { class: 'glass hist', style: { padding: '4px 18px' } }, rows)));
  root.append(h('button', { type: 'button', class: 'fab', onclick: () => go(`#/istatistik/kayit/${kind}/yeni`) }, icon('plus'), 'Yeni kayıt'));
}

// ---------- Kayıt formu ----------

export function renderEntryForm(root, { kind, id, query }) {
  const isNew = id === 'yeni';
  const list = S.get()[kind];
  const existing = isNew ? null : list.find((e) => e.id === id);
  const back = kind === 'body' ? '#/istatistik/vucut' : '#/istatistik/testler';
  if (!isNew && !existing) {
    root.append(pagebar({ back, title: 'Kayıt bulunamadı' }));
    return;
  }
  const d0 = query.get('date');
  const e = existing ? { ...existing, values: { ...existing.values } } : { date: d0 && D.isValidISO(d0) ? d0 : D.today(), values: {}, createdAt: Date.now() };
  const defs = defsOf(kind);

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

  const form = h(
    'form',
    {
      onsubmit: (ev) => {
        ev.preventDefault();
        const vals = {};
        for (const [k, v] of Object.entries(e.values)) {
          const n = Number(v);
          if (isNaN(n)) return toast('Sayı değil: ' + v);
          vals[k] = n;
        }
        if (!Object.keys(vals).length) return toast('En az bir değer gir');
        S.upsert(kind, { ...e, values: vals });
        toast('Kaydedildi');
        go(back);
      },
    },
    h('section', { class: 'glass' }, h('label', { class: 'field', style: { marginTop: 0 } }, h('span', { class: 'field-label' }, 'Tarih'), h('input', { type: 'date', value: e.date, required: true, onchange: (ev) => (e.date = ev.target.value) }))),
    h(
      'section',
      { class: 'glass section' },
      h('p', { class: 'muted small', style: { margin: '0 0 4px' } }, 'Yaptıklarını doldur, diğerlerini boş bırak.'),
      defs.map((def) =>
        h(
          'div',
          { class: 'm-row' },
          h('div', null, h('div', { style: { fontWeight: 600 } }, def.name), def.hint ? h('div', { class: 'muted small' }, def.hint) : null),
          h('div', { class: 'm-inputs' }, fieldsOf(def).map((f) => h('label', { class: 'm-input' }, def.fields ? h('span', { class: 'muted small' }, f.label) : null, input(def, f), h('span', { class: 'muted small' }, unitOf(def)))))
        )
      )
    ),
    h(
      'div',
      { class: 'form-actions' },
      !isNew
        ? h(
            'button',
            {
              type: 'button',
              class: 'btn danger',
              onclick: () => {
                if (confirm('Bu kayıt silinsin mi?')) {
                  S.remove(kind, e.id);
                  go(back);
                }
              },
            },
            icon('trash')
          )
        : null,
      h('button', { type: 'submit', class: 'btn primary' }, 'Kaydet')
    )
  );

  root.append(pagebar({ back, eyebrow: kind === 'body' ? 'Sabah aç' : 'Haftalık test', title: isNew ? (kind === 'body' ? 'Yeni ölçüm' : 'Yeni test sonucu') : 'Kaydı düzenle' }), form);
}
