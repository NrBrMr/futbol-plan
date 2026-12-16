// Kütüphanesiz SVG çizgi grafik. Dokun/sürükle → o tarihin değerleri okunur.

import { h } from './ui.js';
import * as D from './dates.js';

export const fmtVal = (v) => (v === null || v === undefined || isNaN(v) ? '—' : Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 2 }));

function niceStep(range, count) {
  const raw = range / count;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

/**
 * series: [{ label, color: 'var(--series-1)', points: [{ date, value }] }]
 * opts: { max, onPick(date|null) }
 */
export function lineChart(series, { max, onPick } = {}) {
  const W = 340;
  const H = 168;
  const L = 34;
  const R = 16;
  const T = 12;
  const B = 24;
  const all = series.flatMap((s) => s.points);
  if (!all.length) return h('div', { class: 'chart-empty' }, 'Henüz veri yok');

  const dates = [...new Set(all.map((p) => p.date))].sort();
  const d0 = dates[0];
  const d1 = dates[dates.length - 1];
  const span = Math.max(1, D.daysBetween(d0, d1));
  const x = (d) => (dates.length === 1 ? L + (W - L - R) / 2 : L + (D.daysBetween(d0, d) / span) * (W - L - R));

  let lo;
  let hi;
  const vals = all.map((p) => p.value);
  if (max !== undefined && max !== null) {
    lo = 0;
    hi = Math.max(max, ...vals);
  } else {
    lo = Math.min(...vals);
    hi = Math.max(...vals);
    const pad = hi === lo ? Math.abs(hi) * 0.05 || 1 : (hi - lo) * 0.2;
    lo -= pad;
    hi += pad;
  }
  const step = niceStep(hi - lo, 3);
  if (max === undefined || max === null) {
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
  }
  const ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) ticks.push(Number(v.toFixed(6)));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  let s = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${series.map((x) => x.label).join(', ')} grafiği">`;
  ticks.forEach((v) => {
    s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`;
    s += `<text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${fmtVal(v)}</text>`;
  });
  s += `<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis"/>`;
  const xl = [d0];
  if (dates.length > 2) xl.push(dates[Math.floor((dates.length - 1) / 2)]);
  if (d1 !== d0) xl.push(d1);
  xl.forEach((d, i) => {
    const anchor = dates.length === 1 ? 'middle' : i === 0 ? 'start' : d === d1 ? 'end' : 'middle';
    s += `<text x="${x(d)}" y="${H - 6}" class="tick" text-anchor="${anchor}">${D.fmtShort(d)}</text>`;
  });
  s += `<line class="cross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/>`;
  series.forEach((ser, si) => {
    const pts = ser.points;
    if (pts.length > 1) s += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('')}" class="line" style="stroke:${ser.color}"/>`;
    pts.forEach((p, i) => {
      const last = i === pts.length - 1;
      s += `<circle cx="${x(p.date)}" cy="${y(p.value)}" r="${last ? 5 : 4}" class="pt" data-date="${p.date}" data-s="${si}" style="fill:${ser.color}"/>`;
    });
  });
  s += `<rect x="${L}" y="0" width="${W - L - R}" height="${H}" class="hit"/>`;
  s += '</svg>';

  const wrap = h('div', { class: 'chart', html: s });
  const svg = wrap.firstChild;
  const cross = svg.querySelector('.cross');

  const pick = (clientX) => {
    const r = svg.getBoundingClientRect();
    const vx = ((clientX - r.left) / r.width) * W;
    let best = dates[0];
    dates.forEach((d) => {
      if (Math.abs(x(d) - vx) < Math.abs(x(best) - vx)) best = d;
    });
    cross.setAttribute('x1', x(best));
    cross.setAttribute('x2', x(best));
    cross.style.display = '';
    svg.querySelectorAll('.pt').forEach((c) => c.classList.toggle('on', c.dataset.date === best));
    onPick && onPick(best);
  };
  const clear = () => {
    cross.style.display = 'none';
    svg.querySelectorAll('.pt.on').forEach((c) => c.classList.remove('on'));
    onPick && onPick(null);
  };
  svg.addEventListener('pointerdown', (e) => pick(e.clientX));
  svg.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || e.buttons) && pick(e.clientX));
  svg.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && clear());
  wrap._clear = clear;
  return wrap;
}
