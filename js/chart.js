// Kütüphanesiz SVG grafikler: çizilerek gelen çizgi grafik ve küçük eğri (sparkline).

import { h } from './ui.js';
import * as D from './dates.js';

export const fmtVal = (v, d = 2) => (v === null || v === undefined || isNaN(v) ? '—' : Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d }));

function niceStep(range, count) {
  const raw = range / count || 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

let gid = 0;

/**
 * series: [{ label, color, dash, points: [{ date, value }] }]
 * opts: { max, onPick(date|null), height, labels }
 */
export function lineChart(series, { max, onPick, height = 190, labels = true } = {}) {
  const W = 340;
  const H = height;
  const L = 34;
  const R = labels && series.length > 1 ? 34 : 14;
  const T = 14;
  const B = 24;
  const all = series.flatMap((x) => x.points);
  if (!all.length) return h('div', { class: 'empty' }, 'Henüz veri yok');

  const dates = [...new Set(all.map((p) => p.date))].sort();
  const d0 = dates[0];
  const d1 = dates[dates.length - 1];
  const span = Math.max(1, D.daysBetween(d0, d1));
  const x = (d) => (dates.length === 1 ? L + (W - L - R) / 2 : L + (D.daysBetween(d0, d) / span) * (W - L - R));

  const vals = all.map((p) => p.value);
  let lo;
  let hi;
  if (max !== undefined && max !== null) {
    lo = 0;
    hi = Math.max(max, ...vals);
  } else {
    lo = Math.min(...vals);
    hi = Math.max(...vals);
    const pad = hi === lo ? Math.abs(hi) * 0.05 || 1 : (hi - lo) * 0.25;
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

  const id = 'g' + ++gid;
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${series.map((q) => q.label).join(', ')} grafiği">`;
  svg += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${series[0].color}" stop-opacity="0.28"/><stop offset="1" stop-color="${series[0].color}" stop-opacity="0"/></linearGradient></defs>`;
  ticks.forEach((v) => {
    svg += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/>`;
    svg += `<text x="${L - 7}" y="${y(v) + 3.5}" class="tick" text-anchor="end">${fmtVal(v)}</text>`;
  });
  const xl = [d0];
  if (dates.length > 2) xl.push(dates[Math.floor((dates.length - 1) / 2)]);
  if (d1 !== d0) xl.push(d1);
  xl.forEach((d, i) => {
    const anchor = dates.length === 1 ? 'middle' : i === 0 ? 'start' : d === d1 ? 'end' : 'middle';
    svg += `<text x="${x(d)}" y="${H - 5}" class="tick" text-anchor="${anchor}">${D.fmtShort(d)}</text>`;
  });
  svg += `<line class="cross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/>`;

  series.forEach((ser, si) => {
    const pts = ser.points;
    if (pts.length > 1) {
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
      if (si === 0 && series.length === 1) svg += `<path class="area" d="${d}L${x(pts[pts.length - 1].date).toFixed(1)},${H - B}L${x(pts[0].date).toFixed(1)},${H - B}Z" fill="url(#${id})"/>`;
      svg += `<path class="line draw" d="${d}" style="stroke:${ser.color};${ser.dash ? 'stroke-dasharray:5 4;' : ''}"/>`;
    }
    pts.forEach((p, i) => {
      svg += `<circle cx="${x(p.date)}" cy="${y(p.value)}" r="${i === pts.length - 1 ? 4.5 : 3.5}" class="pt" data-date="${p.date}" style="fill:${ser.color};--i:${i}"/>`;
    });
    if (labels && series.length > 1 && pts.length) {
      const last = pts[pts.length - 1];
      svg += `<text x="${x(last.date) + 8}" y="${y(last.value) + 4}" class="dlabel">${ser.label}</text>`;
    }
  });
  svg += `<rect x="${L}" y="0" width="${W - L - R}" height="${H}" class="hit"/></svg>`;

  const wrap = h('div', { class: 'chart', html: svg });
  const el = wrap.firstChild;
  // Çizgi uzunluğunu ölçüp çizim animasyonunu ayarla
  requestAnimationFrame(() =>
    el.querySelectorAll('.line.draw').forEach((p) => {
      if (p.style.strokeDasharray) {
        p.classList.remove('draw');
        p.style.opacity = '0';
        p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 200, fill: 'forwards' });
        return;
      }
      const len = Math.ceil(p.getTotalLength());
      p.style.setProperty('--len', len);
    })
  );

  const cross = el.querySelector('.cross');
  const pick = (clientX) => {
    const r = el.getBoundingClientRect();
    const vx = ((clientX - r.left) / r.width) * W;
    let best = dates[0];
    dates.forEach((d) => {
      if (Math.abs(x(d) - vx) < Math.abs(x(best) - vx)) best = d;
    });
    cross.setAttribute('x1', x(best));
    cross.setAttribute('x2', x(best));
    cross.style.display = '';
    el.querySelectorAll('.pt').forEach((c) => c.classList.toggle('on', c.dataset.date === best));
    onPick && onPick(best);
  };
  el.addEventListener('pointerdown', (e) => pick(e.clientX));
  el.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || e.buttons) && pick(e.clientX));
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    cross.style.display = 'none';
    el.querySelectorAll('.pt.on').forEach((c) => c.classList.remove('on'));
    onPick && onPick(null);
  });
  return wrap;
}

/** Küçük eğri: tek seri, eksensiz. */
export function sparkline(points, { color = 'var(--accent)', max } = {}) {
  const W = 140;
  const H = 40;
  if (!points.length) return h('div', { class: 'spark' });
  const vals = points.map((p) => p.value);
  let lo = max !== undefined ? 0 : Math.min(...vals);
  let hi = max !== undefined ? max : Math.max(...vals);
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  }
  const n = points.length;
  const x = (i) => (n === 1 ? W / 2 : 3 + (i / (n - 1)) * (W - 6));
  const y = (v) => 4 + (1 - (v - lo) / (hi - lo)) * (H - 8);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const id = 's' + ++gid;
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" preserveAspectRatio="none" style="height:40px" aria-hidden="true">`;
  svg += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.3"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
  if (n > 1) {
    svg += `<path class="area" d="${d}L${x(n - 1)},${H}L${x(0)},${H}Z" fill="url(#${id})"/>`;
    svg += `<path class="line draw" d="${d}" style="stroke:${color}" vector-effect="non-scaling-stroke"/>`;
  }
  svg += `</svg>`;
  const wrap = h('div', { class: 'spark', html: svg });
  requestAnimationFrame(() => wrap.querySelectorAll('.line.draw').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 10)));
  // son noktayı HTML ile çiz (preserveAspectRatio=none daireyi bozmasın)
  const last = points[n - 1];
  wrap.style.position = 'relative';
  wrap.appendChild(
    h('span', {
      style: {
        position: 'absolute',
        left: `calc(${(x(n - 1) / W) * 100}% - 4px)`,
        top: `${y(last.value) - 4}px`,
        width: '8px',
        height: '8px',
        borderRadius: '50%',
        background: color,
        boxShadow: '0 0 0 2px var(--bg)',
      },
    })
  );
  return wrap;
}
