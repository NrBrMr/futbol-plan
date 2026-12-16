// Uygulama sürümü. sw.js içindeki VERSION ile aynı tutulmalı.
export const APP_VERSION = '2.0.0';

let source = 'ağ';
export function setPlanSource(s) {
  source = s;
}
export function planSource() {
  return source;
}

// ---- Günün sözü (data/quotes.json) ----
const FALLBACK = [{ text: 'Disiplin, hedeflerle başarı arasındaki köprüdür.', author: 'Jim Rohn' }];
let quotes = FALLBACK;
export function setQuotes(list) {
  if (Array.isArray(list) && list.length) quotes = list.filter((q) => q && q.text);
}
export function quoteFor(date, offset = 0) {
  const [y, m, d] = date.split('-').map(Number);
  const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const n = quotes.length;
  return quotes[(((dayNum + offset) % n) + n) % n];
}
