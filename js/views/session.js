import { h, add, icon, ring, refresh, pagebar, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { titleOf, tickSvg, openItem } from './today.js';

// ---------- Sayaçlar ----------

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
const saveTimers = () => localStorage.setItem(TKEY, JSON.stringify(timers));
function timer(key, minutes) {
  if (!timers[key]) timers[key] = { total: minutes * 60, remaining: minutes * 60, endAt: null, fired: false };
  return timers[key];
}
const left = (t) => (t.endAt ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.remaining);
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function beep() {
  try {
    if (audioCtx) {
      const t0 = audioCtx.currentTime;
      [0, 0.32, 0.64].forEach((off) => {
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
    }
  } catch {}
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

async function syncWakeLock() {
  const running = Object.values(timers).some((t) => t.endAt);
  try {
    if (running && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    } else if (!running && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {}
}

function timerWidget(key, minutes) {
  const t = timer(key, minutes);
  const val = h('span', null, fmt(left(t)));
  const rg = ring(left(t) / t.total, { size: 92, stroke: 5, val });
  const play = h('button', { type: 'button', class: 'tm-btn main', 'aria-label': 'Başlat / durdur' });
  const wrap = h('div', { class: 'timer' });

  const paint = () => {
    const sec = left(t);
    val.textContent = fmt(sec);
    rg._set(t.total ? sec / t.total : 0);
    play.replaceChildren(icon(t.endAt ? 'pause' : 'play'));
    wrap.classList.toggle('running', !!t.endAt);
    wrap.classList.toggle('finished', sec === 0);
  };
  play.addEventListener('click', () => {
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
  const reset = () => {
    t.endAt = null;
    t.remaining = t.total;
    t.fired = false;
    saveTimers();
    syncWakeLock();
    paint();
  };
  add(wrap, 
    rg,
    h(
      'div',
      { class: 'timer-btns' },
      h('button', { type: 'button', class: 'tm-btn', 'aria-label': '1 dakika azalt', onclick: () => adjust(-60) }, '−1'),
      play,
      h('button', { type: 'button', class: 'tm-btn', 'aria-label': '1 dakika ekle', onclick: () => adjust(60) }, '+1'),
      h('button', { type: 'button', class: 'tm-btn', 'aria-label': 'Sıfırla', onclick: reset }, icon('reset'))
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
      if (!late) {
        beep();
        toast('Süre doldu');
      }
    }
    paint();
  };
  return wrap;
}

// ---------- Görünüm ----------

function lastGoal(date) {
  return S.get().journal.find((e) => e.date <= date && e.nextGoal && e.nextGoal.trim()) || null;
}

export function renderSession(root, { date, id }) {
  const day = E.resolveDay(date);
  const it = day.items.find((i) => i.id === id);
  const plan = E.getPlan();
  root.append(pagebar({ back: '#/bugun/' + date, eyebrow: 'Seans akışı', title: D.fmtLong(date) }));
  if (!it) {
    root.append(h('p', { class: 'empty' }, 'Bu tarihte bu seans yok.'));
    return;
  }
  const blocks = E.resolveSession(day, it);
  const saved = S.itemState(date, it.id).goal;
  const jgoal = lastGoal(date);
  const weatherAlt = day.items.find((i) => i.id === plan.weather.alt.id);

  // Başlık
  root.append(
    h(
      'header',
      { class: 'page-head' },
      h('div', { class: 'eyebrow accent' }, ['Top seansı', day.phase?.name, it.focus ? 'Odak: ' + it.focus : null].filter(Boolean).join(' · ')),
      h('h1', { class: 'display', style: { fontSize: '36px' } }, titleOf(it)),
      it.detail ? h('div', { class: 'muted', style: { marginTop: '8px' } }, it.detail) : null,
      h(
        'div',
        { class: 'row-flex', style: { flexWrap: 'wrap', gap: '6px', marginTop: '14px' } },
        h('span', { class: `pill mode-${day.mode.key}` }, h('span', { class: 'dot' }), day.mode.name),
        h('button', { type: 'button', class: 'pill', onclick: () => openItem(date, it.id) }, icon('clock'), it.time || 'Saat ata'),
        it.done ? h('span', { class: 'pill accent' }, icon('check'), 'Tamamlandı') : null
      ),
      it.modeNote ? h('div', { class: 'r-badge' }, it.modeNote) : null
    )
  );

  // Yerine geçen
  if (it.status === 'replaced' || (it.status === 'cut' && weatherAlt)) {
    root.append(
      h('section', { class: 'mode-card mode-kirmizi' }, h('div', { class: 'eyebrow' }, it.status === 'replaced' ? 'Bugün bunun yerine' : 'Kötü hava'), h('div', { class: 'serif', style: { fontSize: '22px', marginTop: '6px' } }, it.status === 'replaced' ? it.newText : weatherAlt.text))
    );
  }

  // Tek hedef
  const goalInput = h('input', {
    type: 'text',
    maxlength: '120',
    placeholder: jgoal ? jgoal.nextGoal : 'Bu seansta tek bir şey…',
    value: saved || '',
    oninput: (e) => {
      S.setItem(date, it.id, { goal: e.target.value });
      goalText.textContent = e.target.value || jgoal?.nextGoal || '—';
    },
  });
  const goalText = h('div', { class: 'g-text' }, saved || jgoal?.nextGoal || 'Henüz yok');
  root.append(
    h(
      'section',
      { class: 'glass accent goal-card' },
      h('div', { class: 'row-flex' }, icon('target'), h('div', { class: 'eyebrow accent spacer' }, 'Tek seans · tek hedef')),
      goalText,
      !saved && jgoal ? h('div', { class: 'muted small', style: { marginTop: '4px' } }, `${D.fmtShort(jgoal.date)} journal kaydından`) : null,
      goalInput
    )
  );

  // Bloklar: kaydırmalı kartlar
  const dots = h('div', { class: 'dots' }, blocks.map((_, i) => h('span', { class: i === 0 ? 'on' : '' })));
  const cards = blocks.map((b, i) => {
    const bid = `${it.id}#${b.id}`;
    const bs = S.itemState(date, bid);
    const card = h('article', { class: `bcard st-${b.status}` + (bs.done ? ' done' : '') });
    const tick = h(
      'button',
      {
        type: 'button',
        class: 'tick' + (bs.done ? ' on' : ''),
        role: 'checkbox',
        'aria-checked': bs.done ? 'true' : 'false',
        'aria-label': b.name + ' tamamlandı',
        style: { width: '44px' },
        onclick: () => {
          const on = !tick.classList.contains('on');
          S.setItem(date, bid, { done: on });
          tick.classList.toggle('on', on);
          card.classList.toggle('done', on);
          tick.setAttribute('aria-checked', on ? 'true' : 'false');
          if (on && i < blocks.length - 1) setTimeout(() => card.nextElementSibling?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }), 350);
        },
      },
      tickSvg()
    );
    add(card, 
      h('div', { class: 'row-flex' }, h('div', { class: 'b-num spacer' }, String(i + 1).padStart(2, '0')), tick),
      h('div', { class: 'b-name' }, b.name),
      h('div', { class: 'b-dur' }, b.duration),
      b.note ? h('div', { class: 'r-badge' }, b.note) : null,
      h('ul', null, (b.items || []).map((x) => h('li', null, x)), b.showFocus && it.focus ? h('li', { class: 'focus' }, 'Günün odağı: ' + it.focus) : null),
      h('div', { class: 'b-foot' }, b.status !== 'cut' ? timerWidget(`${date}|${it.id}|${b.id}`, b.minutes || 10) : h('div', { class: 'muted small' }, 'Bugün yok'))
    );
    return card;
  });
  const carousel = h('div', { class: 'carousel' }, cards);
  carousel.addEventListener(
    'scroll',
    () => {
      const w = cards[0].offsetWidth + 12;
      const i = Math.round(carousel.scrollLeft / w);
      [...dots.children].forEach((d, j) => d.classList.toggle('on', i === j));
    },
    { passive: true }
  );
  root.append(h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', { class: 'h2' }, 'Seans şablonu'), h('span', { class: 'muted small' }, 'kaydır →')), carousel, dots));

  // Hatırlatmalar
  root.append(
    h('section', { class: 'section' }, h('div', { class: 'eyebrow', style: { marginBottom: '6px' } }, 'Hatırla'), h('div', { class: 'reminders' }, h('ul', null, plan.sessionTemplate.reminders.map((r) => h('li', null, r)))))
  );

  // Bitir
  root.append(
    h(
      'div',
      { class: 'section' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn block ' + (it.done ? '' : 'primary'),
          onclick: () => {
            S.setItem(date, it.id, { done: !it.done });
            if (!it.done) toast('Seans tamamlandı. Journal yazmayı unutma.');
            refresh();
          },
        },
        icon('check'),
        it.done ? 'Tamamlandı · geri al' : 'Seansı tamamla'
      )
    )
  );

  const tickers = [...root.querySelectorAll('.timer')];
  const iv = setInterval(() => tickers.forEach((t) => t._tick && t._tick()), 500);
  syncWakeLock();
  return () => clearInterval(iv);
}
