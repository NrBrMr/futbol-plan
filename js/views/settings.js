import { h, icon, toggle, refresh, pagebar, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { APP_VERSION, planSource } from '../meta.js';

const ACCENTS = [
  { id: 'altin', name: 'Altın', color: '#d6b46a' },
  { id: 'saha', name: 'Saha', color: '#8fd694' },
  { id: 'buz', name: 'Buz', color: '#b5cdf5' },
];

export function renderSettings(root) {
  const st = S.get();
  const plan = E.getPlan();
  const cur = st.settings.accent || 'altin';

  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json,text/plain',
    class: 'hidden',
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      doImport(await f.text());
      e.target.value = '';
    },
  });
  const paste = h('textarea', { rows: '3', placeholder: 'Yedek JSON metnini buraya yapıştır…', class: 'mono' });
  const card = (title, ...kids) => h('section', { class: 'glass section' }, h('div', { class: 'eyebrow accent', style: { marginBottom: '10px' } }, title), kids);

  root.append(
    pagebar({ back: '#/plan', eyebrow: 'Uygulama', title: 'Ayarlar' }),

    card(
      'Vurgu rengi',
      h(
        'div',
        { class: 'swatches' },
        ACCENTS.map((a) =>
          h(
            'button',
            {
              type: 'button',
              class: 'swatch' + (a.id === cur ? ' on' : ''),
              'aria-pressed': a.id === cur ? 'true' : 'false',
              onclick: () => {
                S.setSetting('accent', a.id);
                document.documentElement.dataset.accent = a.id;
                refresh();
              },
            },
            h('span', { class: 's-c', style: { background: a.color } }),
            a.name
          )
        )
      )
    ),

    card('Hafta', toggle(st.settings.defaultHali, (on) => (S.setSetting('defaultHali', on), refresh()), 'Yeni haftalar halı sahalı başlasın', 'Her haftayı Hafta ekranından ayrıca değiştirebilirsin')),

    card(
      'Yedek',
      h('p', { class: 'muted small', style: { marginTop: 0 } }, `Tüm veriler bu telefonda (${S.sizeKB()} KB). Ara sıra yedek alıp Dosyalar'a ya da iCloud'a kaydet.`),
      h(
        'div',
        { class: 'stack' },
        h('button', { type: 'button', class: 'btn primary block', onclick: shareBackup }, icon('share'), 'Yedeği dışa aktar'),
        h('button', { type: 'button', class: 'btn block', onclick: copyBackup }, 'Panoya kopyala'),
        h('button', { type: 'button', class: 'btn block', onclick: () => fileInput.click() }, 'Dosyadan içe aktar'),
        fileInput
      ),
      h('details', { class: 'paste' }, h('summary', null, 'Metinden içe aktar'), paste, h('button', { type: 'button', class: 'btn small', onclick: () => paste.value.trim() && doImport(paste.value) }, 'İçe aktar')),
      S.hasPreviousBackup()
        ? h(
            'button',
            {
              type: 'button',
              class: 'link',
              style: { marginTop: '12px' },
              onclick: () => {
                if (confirm('Son içe aktarma / silme işleminden önceki veriye dönülsün mü?')) {
                  S.restorePrevious();
                  toast('Önceki veri geri yüklendi');
                  refresh();
                }
              },
            },
            'Son içe aktarmayı / silmeyi geri al'
          )
        : null
    ),

    card(
      'Veri',
      h(
        'div',
        { class: 'info-list' },
        info('İşaretli gün', Object.keys(st.days).length),
        info('Journal', st.journal.length),
        info('Test kaydı', st.tests.length),
        info('Kilo / bel kaydı', st.body.length)
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn danger block',
          style: { marginTop: '14px' },
          onclick: () => {
            if (!confirm('TÜM veriler (tikler, notlar, journal, testler) silinsin mi?')) return;
            if (!confirm('Emin misin? Önce yedek almanı öneririm.')) return;
            S.resetAll();
            toast('Veriler silindi (geri alınabilir)');
            refresh();
          },
        },
        icon('trash'),
        'Tüm verileri sil'
      )
    ),

    card(
      'Hakkında',
      h(
        'div',
        { class: 'info-list' },
        info('Uygulama', APP_VERSION),
        info('Plan', `${plan.meta?.version || '—'} · ${planSource()}`),
        h('div', { class: 'info-row', id: 'persist-info' }, h('span', null, 'Kalıcı depolama'), h('b', null, '…')),
        info('Bildirim', 'Yok · Duet yapıyor')
      ),
      h('button', { type: 'button', class: 'btn block', style: { marginTop: '14px' }, onclick: updateApp }, icon('reset'), 'Planı ve uygulamayı güncelle')
    )
  );

  if (navigator.storage?.persisted) {
    navigator.storage.persisted().then((p) => {
      const el = document.querySelector('#persist-info b');
      if (el) el.textContent = p ? 'Açık' : 'Ana Ekran uygulamasında';
    });
  }
}

function info(label, val) {
  return h('div', { class: 'info-row' }, h('span', null, label), h('b', null, String(val)));
}

function fileName() {
  return `futbol-plan-yedek-${D.today()}.json`;
}

async function shareBackup() {
  const json = S.exportJSON();
  const file = new File([json], fileName(), { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Futbol plan yedeği' });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: fileName() });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function copyBackup() {
  try {
    await navigator.clipboard.writeText(S.exportJSON());
    toast('Yedek panoya kopyalandı');
  } catch {
    toast('Kopyalanamadı');
  }
}

function doImport(text) {
  try {
    JSON.parse(text);
  } catch {
    toast('Geçersiz JSON');
    return;
  }
  if (!confirm('Mevcut verinin yerine bu yedek yüklensin mi? (Mevcut veri geri alınabilir şekilde saklanır.)')) return;
  try {
    S.importJSON(text);
    document.documentElement.dataset.accent = S.get().settings.accent || 'altin';
    toast('Yedek yüklendi');
    refresh();
  } catch (e) {
    alert(e.message);
  }
}

async function updateApp() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
  location.reload();
}
