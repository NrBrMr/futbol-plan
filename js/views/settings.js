import { h, icon, toggle, refresh, topbar, backBtn, toast } from '../ui.js';
import * as D from '../dates.js';
import * as S from '../store.js';
import * as E from '../engine.js';
import { APP_VERSION, planSource } from '../meta.js';

export function renderSettings(root) {
  const st = S.get();
  const plan = E.getPlan();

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

  root.append(
    topbar({ title: 'Ayarlar', left: backBtn('#/plan') }),

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Hafta'),
      toggle(st.settings.defaultHali, (on) => (S.setSetting('defaultHali', on), refresh()), 'Yeni haftalar halı sahalı başlasın', 'Her haftayı Hafta ekranından ayrıca değiştirebilirsin')
    ),

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Yedek (JSON)'),
      h('p', { class: 'muted small' }, `Tüm veriler bu telefonda, tarayıcı depolamasında (${S.sizeKB()} KB). Ara sıra yedek alıp Dosyalar'a ya da iCloud'a kaydet.`),
      h(
        'div',
        { class: 'stack' },
        h('button', { type: 'button', class: 'btn primary', onclick: shareBackup }, icon('share'), 'Yedeği dışa aktar'),
        h('button', { type: 'button', class: 'btn', onclick: copyBackup }, 'Panoya kopyala'),
        h('button', { type: 'button', class: 'btn', onclick: () => fileInput.click() }, 'Dosyadan içe aktar'),
        fileInput
      ),
      h('details', { class: 'paste' }, h('summary', null, 'Metinden içe aktar'), paste, h('button', { type: 'button', class: 'btn small', onclick: () => paste.value.trim() && doImport(paste.value) }, 'İçe aktar')),
      S.hasPreviousBackup()
        ? h(
            'button',
            {
              type: 'button',
              class: 'link-btn',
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

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Veri'),
      h(
        'ul',
        { class: 'plain small' },
        h('li', null, `İşaretli gün: ${Object.keys(st.days).length}`),
        h('li', null, `Journal: ${st.journal.length} kayıt`),
        h('li', null, `Test: ${st.tests.length} · Vücut: ${st.body.length} kayıt`)
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn ghost danger',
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

    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Uygulama'),
      h(
        'ul',
        { class: 'plain small' },
        h('li', null, `Uygulama sürümü: ${APP_VERSION}`),
        h('li', null, `Plan sürümü: ${plan.meta?.version || '—'} (${planSource()})`),
        h('li', { id: 'persist-info' }, 'Kalıcı depolama: kontrol ediliyor…'),
        h('li', null, 'Bildirim / hatırlatma yok; onları Duet yapıyor.')
      ),
      h('button', { type: 'button', class: 'btn', onclick: updateApp }, 'Planı ve uygulamayı güncelle')
    )
  );

  if (navigator.storage?.persisted) {
    navigator.storage.persisted().then((p) => {
      const el = document.getElementById('persist-info');
      if (el) el.textContent = 'Kalıcı depolama: ' + (p ? 'açık' : 'tarayıcıya bağlı (Ana Ekran uygulaması olarak kullan)');
    });
  }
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
