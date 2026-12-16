import { h, icon, iconBtn, refresh, topbar, backBtn } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { itemText, timeChip } from './today.js';

// ---------- Sayaçlar (bloğun yanında isteğe bağlı geri sayım) ----------

const TKEY = 'futbol-timers';
let timers = loadTimers();
let audioCtx = null;
let wakeLock = null;

function loadTimers() {
  try {
    const t = JSON.parse(localStorage.getItem(TKEY) || '{}');
    const cutoff = D.addDays(D.today(), -3);
    Object.keys(t).forEach((k) => k.slice(0, 10) < cutoff && delete t[k]);
    return t;
  } catch {
    return {};
  }
}
function saveTimers() {
  localStorage.setItem(TKEY, JSON.stringify(timers));
}
function timer(key, minutes) {
  if (!timers[key]) timers[key] = { total: minutes * 60, remaining: minutes * 60, endAt: null, fired: false };
  return timers[key];
}
const left = (t) => (t.endAt ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.remaining);
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function beep() {
  try {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    [0, 0.35, 0.7].forEach((off) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.4, t0 + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.25);
      o.connect(g).connect(audioCtx.destination);
      o.start(t0 + off);
      o.stop(t0 + off + 0.3);
    });
  } catch {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

async function syncWakeLock() {
  const anyRunning = Object.values(timers).some((t) => t.endAt);
  try {
    if (anyRunning && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    } else if (!anyRunning && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

function timerWidget(key, minutes) {
  const t = timer(key, minutes);
  const display = h('span', { class: 'tm-time' }, fmt(left(t)));
  const playBtn = h('button', { type: 'button', class: 'tm-btn main', 'aria-label': 'Başlat / durdur' });
  const wrap = h('div', { class: 'timer' });

  const paint = () => {
    const s = left(t);
    display.textContent = fmt(s);
    playBtn.innerHTML = '';
    playBtn.appendChild(icon(t.endAt ? 'pause' : 'play'));
    wrap.classList.toggle('running', !!t.endAt);
    wrap.classList.toggle('finished', s === 0);
  };

  playBtn.addEventListener('click', () => {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {}
    }
    if (audioCtx?.state === 'suspended') audioCtx.resume();
    if (t.endAt) {
      t.remaining = left(t);
      t.endAt = null;
    } else {
      if (left(t) === 0) t.remaining = t.total;
      t.endAt = Date.now() + t.remaining * 1000;
      t.fired = false;
    }
    saveTimers();
    syncWakeLock();
    paint();
  });

  const adjust = (d) => {
    t.total = Math.max(60, t.total + d);
    if (t.endAt) t.endAt = Math.max(Date.now(), t.endAt + d * 1000);
    else t.remaining = Math.max(0, Math.min(t.total, t.remaining + d));
    saveTimers();
    paint();
  };

  wrap.append(
    h('button', { type: 'button', class: 'tm-btn', 'aria-label': '1 dakika azalt', onclick: () => adjust(-60) }, '−1'),
    display,
    h('button', { type: 'button', class: 'tm-btn', 'aria-label': '1 dakika ekle', onclick: () => adjust(60) }, '+1'),
    playBtn,
    h(
      'button',
      {
        type: 'button',
        class: 'tm-btn',
        'aria-label': 'Sıfırla',
        onclick: () => {
          t.endAt = null;
          t.remaining = t.total;
          t.fired = false;
          saveTimers();
          syncWakeLock();
          paint();
        },
      },
      icon('reset')
    )
  );
  paint();
  wrap._tick = () => {
    if (t.endAt && left(t) === 0 && !t.fired) {
      const late = Date.now() - t.endAt > 5000;
      t.fired = true;
      t.remaining = 0;
      t.endAt = null;
      saveTimers();
      syncWakeLock();
      if (!late) beep();
    }
    paint();
  };
  return wrap;
}

// ---------- Görünüm ----------

function lastGoal(date) {
  const j = S.get().journal.find((e) => e.date <= date && e.nextGoal && e.nextGoal.trim());
  return j || null;
}

export function renderSession(root, { date, id }) {
  const day = E.resolveDay(date);
  const it = day.items.find((i) => i.id === id);
  const plan = E.getPlan();
  root.append(topbar({ title: 'Top seansı', sub: D.fmtLong(date), left: backBtn('#/bugun/' + date) }));
  if (!it) {
    root.append(h('p', { class: 'empty' }, 'Bu tarihte bu seans yok.'));
    return;
  }

  const blocks = E.resolveSession(day, it);
  const goal = lastGoal(date);
  const weatherAlt = day.items.find((i) => i.id === plan.weather.alt.id);

  const headCard = h(
    'section',
    { class: 'card session-head st-' + it.status },
    h(
      'div',
      { class: 'sh-row' },
      h(
        'button',
        {
          type: 'button',
          class: 'chk big' + (it.done ? ' on' : ''),
          role: 'checkbox',
          'aria-checked': it.done ? 'true' : 'false',
          'aria-label': 'Seans tamamlandı',
          onclick: () => (S.setItem(date, it.id, { done: !it.done }), refresh()),
        },
        icon('check')
      ),
      h('div', { class: 'sh-main' }, h('div', { class: 'sh-title' }, itemText(it)), it.detail ? h('div', { class: 'it-sub' }, it.detail) : null),
      timeChip(date, it)
    ),
    it.modeNote ? h('div', { class: 'it-badge' }, it.modeNote) : null,
    h(
      'div',
      { class: 'pills' },
      h('span', { class: `pill mode-pill mode-${day.mode.key}` }, day.mode.name),
      day.phase ? h('span', { class: 'pill' }, day.phase.name) : null,
      it.focus ? h('span', { class: 'pill' }, 'Odak: ' + it.focus) : null
    ),
    h('textarea', {
      class: 'note-input',
      rows: '2',
      maxlength: '280',
      placeholder: 'Seans notu…',
      value: it.note || '',
      oninput: (e) => S.setItem(date, it.id, { note: e.target.value }),
    })
  );

  const goalCard = h(
    'section',
    { class: 'card goal' },
    h('div', { class: 'goal-label' }, 'Bu seansın tek hedefi'),
    goal
      ? [h('div', { class: 'goal-text' }, goal.nextGoal), h('div', { class: 'muted small' }, `${D.fmtShort(goal.date)} journal kaydından`)]
      : h('div', { class: 'muted' }, "Journal'daki 'bir sonraki seansın tek hedefi' alanı burada görünür.")
  );

  const altCard =
    it.status === 'replaced'
      ? h('section', { class: 'card alt' }, h('div', { class: 'goal-label' }, 'Bugün bunun yerine'), h('div', { class: 'goal-text' }, it.newText))
      : it.status === 'cut' && weatherAlt
      ? h('section', { class: 'card alt' }, h('div', { class: 'goal-label' }, 'Kötü hava'), h('div', { class: 'goal-text' }, weatherAlt.text))
      : null;

  const blockCards = blocks.map((b, i) => {
    const bid = `${it.id}#${b.id}`;
    const bs = S.itemState(date, bid);
    const showFocus = b.showFocus && it.focus;
    return h(
      'section',
      { class: `card sblock sb-${b.status}` + (bs.done ? ' done' : '') },
      h(
        'div',
        { class: 'sb-head' },
        h(
          'button',
          {
            type: 'button',
            class: 'chk',
            role: 'checkbox',
            'aria-checked': bs.done ? 'true' : 'false',
            'aria-label': b.name + ' tamamlandı',
            onclick: () => (S.setItem(date, bid, { done: !bs.done }), refresh()),
          },
          icon('check')
        ),
        h('div', { class: 'sb-title' }, h('span', { class: 'sb-num' }, i + 1), b.name, h('span', { class: 'sb-dur' }, b.duration))
      ),
      b.note ? h('div', { class: 'it-badge' }, b.note) : null,
      b.items?.length || showFocus
        ? h('ul', { class: 'sb-list' }, b.items.map((x) => h('li', null, x)), showFocus ? h('li', { class: 'focus' }, 'Günün odağı: ' + it.focus) : null)
        : null,
      b.status !== 'cut' ? timerWidget(`${date}|${it.id}|${b.id}`, b.minutes || 10) : null
    );
  });

  const reminders = h(
    'section',
    { class: 'card reminders' },
    h('h2', { class: 'card-title' }, 'Hatırla'),
    h('ul', { class: 'plain' }, plan.sessionTemplate.reminders.map((r) => h('li', null, r)))
  );

  root.append(headCard, goalCard, altCard, h('h3', { class: 'block-title' }, 'Seans şablonu'), ...blockCards, reminders);

  const tickers = [...root.querySelectorAll('.timer')];
  const iv = setInterval(() => tickers.forEach((t) => t._tick && t._tick()), 500);
  syncWakeLock();
  return () => clearInterval(iv);
}
