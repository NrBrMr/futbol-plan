import { h, icon, iconBtn, scale, chips, go, topbar, backBtn, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';

export function renderJournalList(root) {
  const list = S.get().journal;
  root.append(
    topbar({ title: 'Journal', sub: `${list.length} kayıt`, right: iconBtn('plus', 'Yeni kayıt', () => go('#/journal/yeni')) }),
    h('button', { type: 'button', class: 'btn block-btn', onclick: () => go('#/journal/yeni') }, icon('plus'), 'Yeni kayıt')
  );
  if (!list.length) {
    root.append(h('p', { class: 'empty' }, 'Henüz kayıt yok. Toplu seans ya da maç sonrası buradan yaz.'));
    return;
  }
  root.append(
    h(
      'div',
      { class: 'j-list' },
      list.map((e) =>
        h(
          'a',
          { class: 'card j-card', href: '#/journal/' + e.id },
          h(
            'div',
            { class: 'j-head' },
            h('b', null, D.fmtFull(e.date)),
            e.type ? h('span', { class: 'pill' }, e.type) : null,
            e.duration ? h('span', { class: 'muted' }, `${e.duration} dk`) : null,
            e.surface ? h('span', { class: 'muted' }, e.surface) : null
          ),
          e.nextGoal ? h('div', { class: 'j-goal' }, h('span', { class: 'muted' }, 'Sonraki hedef: '), e.nextGoal) : null,
          h(
            'div',
            { class: 'j-stats' },
            stat('Yorgunluk', e.fatigue),
            stat('Özgüven', e.confidence),
            stat('Kontrollü agresiflik', e.aggression)
          ),
          e.good ? h('div', { class: 'j-line' }, h('span', { class: 'muted' }, 'İyi giden: '), e.good) : null
        )
      )
    )
  );
}

function stat(label, v) {
  if (v === undefined || v === null || v === '') return null;
  return h('span', { class: 'j-stat' }, label, ' ', h('b', null, v));
}

export function renderJournalForm(root, { id, query }) {
  const plan = E.getPlan();
  const isNew = id === 'yeni';
  const existing = isNew ? null : S.get().journal.find((e) => e.id === id);
  if (!isNew && !existing) {
    root.append(topbar({ title: 'Journal', left: backBtn('#/journal') }), h('p', { class: 'empty' }, 'Kayıt bulunamadı.'));
    return;
  }
  const date0 = query.get('date');
  const e = existing
    ? { ...existing }
    : { date: date0 && D.isValidISO(date0) ? date0 : D.today(), type: query.get('type') || '', createdAt: Date.now() };

  const prev = S.get().journal.find((x) => x.id !== e.id && x.date <= e.date && x.nextGoal);

  const text = (key, label, ph, rows = 2) =>
    h(
      'label',
      { class: 'field' },
      h('span', { class: 'field-label' }, label),
      h('textarea', { rows: String(rows), placeholder: ph || '', value: e[key] || '', oninput: (ev) => (e[key] = ev.target.value) })
    );

  // Seçim bileşenleri DOM'u yeniden kurmadan kendi kendini günceller.
  const pick = (key, options) => {
    const box = h('div');
    const paint = () => box.replaceChildren(chips(options, e[key] || null, (v) => ((e[key] = v || ''), paint())));
    paint();
    return box;
  };
  const pickScale = (key, name) => {
    const box = h('div');
    const paint = () => box.replaceChildren(scale(e[key], (v) => ((e[key] = v), paint()), { name }));
    paint();
    return box;
  };

  const form = h(
    'form',
    {
      class: 'jform',
      onsubmit: (ev) => {
        ev.preventDefault();
        if (!e.date || !D.isValidISO(e.date)) return toast('Tarih gerekli');
        S.upsert('journal', e);
        toast('Kaydedildi');
        go('#/journal');
      },
    },
    prev && prev.nextGoal
      ? h('div', { class: 'card goal' }, h('div', { class: 'goal-label' }, `Önceki hedef (${D.fmtShort(prev.date)})`), h('div', { class: 'goal-text' }, prev.nextGoal))
      : null,

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Seans'),
      h(
        'div',
        { class: 'grid2' },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tarih'), h('input', { type: 'date', value: e.date, required: true, onchange: (ev) => (e.date = ev.target.value) })),
        h(
          'label',
          { class: 'field' },
          h('span', { class: 'field-label' }, 'Süre (dk)'),
          h('input', { type: 'number', inputmode: 'numeric', min: '0', max: '300', value: e.duration ?? '', oninput: (ev) => (e.duration = ev.target.value) })
        )
      ),
      h('span', { class: 'field-label' }, 'Tür'),
      pick('type', plan.journal.types),
      h('span', { class: 'field-label' }, 'Zemin'),
      pick('surface', plan.journal.surfaces)
    ),

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Fiziksel'),
      h('span', { class: 'field-label' }, 'Yorgunluk (1-10)'),
      pickScale('fatigue', 'Yorgunluk'),
      text('pain', 'Ağrı', 'Yok / nerede, ne kadar?', 1)
    ),

    h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Teknik'), text('good', 'İyi giden'), text('missing', 'Eksik kalan')),

    h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Karar'), text('bestDecision', 'En iyi karar'), text('missedDecision', 'Kaçırılan')),

    h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Mekanik'), text('mechanics', 'Mekanik notu', 'Çıkış adımı, şut geri salınımı…')),

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Mental'),
      h('span', { class: 'field-label' }, 'Özgüven (1-10)'),
      pickScale('confidence', 'Özgüven'),
      h('span', { class: 'field-label' }, 'Kontrollü agresiflik (1-10)'),
      pickScale('aggression', 'Kontrollü agresiflik')
    ),

    h(
      'section',
      { class: 'card highlight' },
      h(
        'label',
        { class: 'field' },
        h('span', { class: 'field-label strong' }, 'Bir sonraki seansın TEK hedefi'),
        h('input', { type: 'text', maxlength: '140', value: e.nextGoal || '', placeholder: 'Tek şey', oninput: (ev) => (e.nextGoal = ev.target.value) })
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
              class: 'btn ghost danger',
              onclick: () => {
                if (confirm('Bu kayıt silinsin mi?')) {
                  S.remove('journal', e.id);
                  go('#/journal');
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

  root.append(topbar({ title: isNew ? 'Yeni journal' : 'Journal', sub: D.fmtFull(e.date), left: backBtn('#/journal') }), form);
}
