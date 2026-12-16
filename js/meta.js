// Uygulama sürümü. sw.js içindeki VERSION ile aynı tutulmalı.
export const APP_VERSION = '1.0.0';

let source = 'ağ';
export function setPlanSource(s) {
  source = s;
}
export function planSource() {
  return source;
}
