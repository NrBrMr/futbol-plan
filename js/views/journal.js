import { h, icon, scale, chips, go, pagebar, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';

export function renderJournalList(root) {
  const list = S.get().journal;
  root.append(
    h(
      'header',
      { class: 'page-head' },
      h('div', { class: 'eyebrow' }, `${list.length} kayıt`),
      h('h1', { class: 'display' }, 'Journal'),
      h('p', { class: 'muted', style: { margin: '8px 0 0' } }, 'Her toplu seans ve maç sonrası. Bir sonraki seansın tek hedefi buradan çıkar.')
    )
  );
  const goal = list.find((e) => e.nextGoal && e.nextGoal.trim());
  if (goal) {
    root.append(
      h(
        'section',
        { class: 'glass accent goal-card' },
        h('div', { class: 'row-flex' }, icon('target'), h('div', { class: 'eyebrow accent spacer' }, 'Sıradaki seansın hedefi')),
        h('div', { class: 'g-text' }, goal.nextGoal),
        h('div', { class: 'muted small', style: { marginTop: '6px' } }, `${D.fmtShort(goal.date)} kaydından`)
      )
    );
  }
  if (!list.length) {
    root.append(h('p', { class: 'empty' }, 'Henüz kayıt yok. İlk seanstan sonra buradan yaz.'));
  } else {
    root.append(h('section', { class: 'section stagger' }, list.map((e, i) => card(e, i))));
  }
  root.append(h('button', { type: 'button', class: 'fab', onclick: () => go('#/journal/yeni') }, icon('plus'), 'Yeni kayıt'));
}

function card(e, i) {
  const d = D.parse(e.date);
  const meter = (label, v) =>
    v
      ? h(
          'div',
          null,
          h('div', { class: 'row-flex' }, h('span', { class: 'eyebrow spacer' }, label), h('span', { class: 'serif', style: { fontSize: '15px' } }, String(v))),
          h('div', { class: 'meter-b' }, h('span', { style: { width: v * 10 + '%' } }))
        )
      : null;
  const meters = [meter('Yorgunluk', e.fatigue), meter('Özgüven', e.confidence), meter('Agresiflik', e.aggression)].filter(Boolean);
  return h(
    'a',
    { class: 'glass press jcard', href: '#/journal/' + e.id, style: { '--i': i } },
    h(
      'div',
      { class: 'j-head' },
      h('div', { class: 'j-date' }, h('span', { class: 'j-day' }, String(d.getDate())), h('span', { class: 'j-mon' }, D.MONTHS_SHORT[d.getMonth()] + ' · ' + D.DAY_SHORT[D.dowIndex(e.date)])),
      h('div', { class: 'j-tags' }, e.type ? h('span', { class: 'pill accent' }, e.type) : null, e.duration ? h('span', { class: 'pill' }, `${e.duration} dk`) : null, e.surface ? h('span', { class: 'pill' }, e.surface) : null)
    ),
    e.nextGoal ? h('div', { class: 'j-goal' }, '“' + e.nextGoal + '”') : null,
    e.good ? h('div', { class: 'j-line' }, h('span', { class: 'eyebrow' }, 'İyi giden'), ' ', e.good) : null,
    meters.length ? h('div', { class: 'meters' }, meters) : null
  );
}

export function renderJournalForm(root, { id, query }) {
  const plan = E.getPlan();
  const isNew = id === 'yeni';
  const existing = isNew ? null : S.get().journal.find((e) => e.id === id);
  if (!isNew && !existing) {
    root.append(pagebar({ back: '#/journal', title: 'Kayıt bulunamadı' }));
    return;
  }
  const date0 = query.get('date');
  const e = existing ? { ...existing } : { date: date0 && D.isValidISO(date0) ? date0 : D.today(), type: query.get('type') || '', createdAt: Date.now() };
  const prev = S.get().journal.find((x) => x.id !== e.id && x.date <= e.date && x.nextGoal);

  const text = (key, label, ph, rows = 2) =>
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), h('textarea', { rows: String(rows), placeholder: ph || '', value: e[key] || '', oninput: (ev) => (e[key] = ev.target.value) }));

  const pick = (key, options) => {
    const box = h('div');
    const paint = () => box.replaceChildren(chips(options, e[key] || null, (v) => ((e[key] = v || ''), paint())));
    paint();
    return box;
  };
  const pickScale = (key, label) => {
    const box = h('div', { class: 'field' });
    const cap = h('span', { class: 'serif', style: { fontSize: '18px' } });
    const paint = () => {
      cap.textContent = e[key] ? String(e[key]) : '—';
      box.replaceChildren(h('div', { class: 'row-flex' }, h('span', { class: 'field-label spacer' }, label), cap), scale(e[key], (v) => ((e[key] = v), paint()), { name: label }));
    };
    paint();
    return box;
  };
  const card = (title, ...kids) => h('section', { class: 'glass section' }, h('div', { class: 'eyebrow accent', style: { marginBottom: '2px' } }, title), kids);

  const form = h(
    'form',
    {
      onsubmit: (ev) => {
        ev.preventDefault();
        if (!e.date || !D.isValidISO(e.date)) return toast('Tarih gerekli');
        S.upsert('journal', e);
        toast('Kaydedildi');
        go('#/journal');
      },
    },
    prev && prev.nextGoal
      ? h('section', { class: 'glass accent goal-card' }, h('div', { class: 'eyebrow accent' }, `Önceki hedef · ${D.fmtShort(prev.date)}`), h('div', { class: 'g-text' }, prev.nextGoal), h('div', { class: 'muted small', style: { marginTop: '4px' } }, 'Bu seansta tuttu mu?'))
      : null,
    card(
      'Seans',
      h(
        'div',
        { class: 'grid2' },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tarih'), h('input', { type: 'date', value: e.date, required: true, onchange: (ev) => (e.date = ev.target.value) })),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Süre (dk)'), h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '300', value: e.duration ?? '', oninput: (ev) => (e.duration = ev.target.value) }))
      ),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Tür'), pick('type', plan.journal.types)),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Zemin'), pick('surface', plan.journal.surfaces))
    ),
    card('Fiziksel', pickScale('fatigue', 'Yorgunluk'), text('pain', 'Ağrı', 'Yok / nerede, ne kadar?', 1)),
    card('Teknik', text('good', 'İyi giden'), text('missing', 'Eksik kalan')),
    card('Karar', text('bestDecision', 'En iyi karar'), text('missedDecision', 'Kaçırılan')),
    card('Mekanik', text('mechanics', 'Mekanik notu', 'Çıkış adımı, şut geri salınımı…')),
    card('Mental', pickScale('confidence', 'Özgüven'), pickScale('aggression', 'Kontrollü agresiflik')),
    h(
      'section',
      { class: 'glass accent section' },
      h(
        'label',
        { class: 'field', style: { marginTop: 0 } },
        h('span', { class: 'eyebrow accent' }, 'Bir sonraki seansın tek hedefi'),
        h('input', { type: 'text', maxlength: '140', value: e.nextGoal || '', placeholder: 'Tek şey', oninput: (ev) => (e.nextGoal = ev.target.value), style: { marginTop: '10px' } })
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
              'aria-label': 'Sil',
              onclick: () => {
                if (confirm('Bu kayıt silinsin mi?')) {
                  S.remove('journal', e.id);
                  go('#/journal');
                }
              },
            },
            icon('trash')
          )
        : null,
      h('button', { type: 'submit', class: 'btn primary' }, 'Kaydet')
    )
  );

  root.append(pagebar({ back: '#/journal', eyebrow: 'Journal', title: isNew ? 'Yeni kayıt' : D.fmtFull(e.date) }), form);
}
