# Futbol Planı

Telefonda kullanılan, çevrimdışı çalışan antrenman planı ve takip uygulaması (PWA).
Sunucu yok, hesap yok: bütün kişisel veriler telefonun tarayıcı depolamasında (localStorage) durur.

## iPhone'a kurulum

1. Safari'de sitenin adresini aç.
2. Paylaş → **Ana Ekrana Ekle**.
3. Uygulamayı Ana Ekran'daki ikondan aç. Safari'deki veriler ile Ana Ekran uygulamasının verileri **ayrıdır**, hep ikondan kullan.
4. Ara sıra **Plan → ⚙ Ayarlar → Yedeği dışa aktar** ile yedek al (Dosyalar / iCloud).

## Ekranlar

| Sekme | Ne var |
|---|---|
| Bugün | Üstte günün sözü (dokun: sonraki söz). İlerleme halkası, faz, mod ve "sıradaki" iş. Günlük kontrol (uyku, yorgunluk, ağrı) → NORMAL / SARI / KIRMIZI. Kötü hava anahtarı. Program **Zaman** (saat akışı + "şimdi" çizgisi) ya da **Bloklar** görünümünde. Maddeyi tikle; "Saat"e dokununca döner saat seçici açılır (hızlı saatler, not, ilgili kısayollar). |
| Seans | Top seansı akışı: tek hedef kartı, kaydırmalı blok kartları (her blokta sayaç), hatırlatmalar. |
| Hafta | 7 günlük şerit (her gün için ilerleme halkası ve mod noktası), seçili günün özeti, "Halı sahalı hafta" anahtarı (her hafta ayrı). |
| Plan | Faz çizgisi (kalan gün), haftalık şablon (gün + hafta tipi seç), kesme kuralları, seans şablonu, kurallar, özel tarihler. ⚙ ile Ayarlar. |
| İstatistik | **Genel:** disiplin serisi (planın ≥ %80'i yapılan ardışık günler), haftalık / 30 günlük tamamlama, son 14 gün grafiği, mod dağılımı, uyku / yorgunluk ortalaması. **Testler / Kilo-bel:** her test için kart ve küçük grafik; karta dokununca büyük grafik, istatistikler (son, değişim, ortalama, en yüksek / düşük) ve geçmiş. |
| Journal | Seans / maç sonrası şablon. "Bir sonraki seansın tek hedefi" seans ekranında görünür. |

Ayarlar: vurgu rengi (Altın / Saha / Buz), varsayılan hafta tipi, yedek al / yükle, verileri sil.

## Planı düzenleme (`data/plan.json`)

Kod değiştirmeden planı bu dosyadan düzenlersin. GitHub'da dosyayı açıp kalem simgesiyle düzenleyip kaydetmen yeterli;
telefon bir sonraki açılışta yeni planı çeker (internet varsa).

**Kurallar**

- Her maddenin `id`'si benzersiz olmalı ve **sonradan değiştirilmemeli**: tikler, saatler ve notlar id'ye bağlı kaydedilir.
- JSON'da son elemandan sonra virgül olmaz. Dosya bozulursa uygulama uyarı verir ve son çalışan planı göstermeye devam eder.

**Madde alanları**

| Alan | Anlamı |
|---|---|
| `id` | Benzersiz kimlik (zorunlu) |
| `text`, `detail` | Başlık ve alt satır. `{top}` ve `{plyo}` fazın `params` değerleriyle dolar |
| `type` | Kesme kurallarının hangi maddeye uygulanacağını belirler: `top`, `plyo`, `sprint`, `ivme`, `teknik`, `gym`, `gymEk`, `core`, `toparlanma`, `biyomekanik`, `izleme`, `opsiyonel`, `halisaha`, `olcum`, `kontrol`, `kayit`, `dinlenme`, `isinma`, `mobilite`, `tenis`, `uyku`, `journal`, `bilgi` |
| `keep: true` | Asla kesilmez (mobilite/APT, uyku, biyomekanik) |
| `saha: true` | Kötü havada kesilir, yerine "ev alternatifi" eklenir |
| `session: true` | Dokununca seans şablonu açılır; `focus` odak bloğunda gösterilir |
| `time` | Varsayılan saat ("22:45") |
| `when` | Koşul: `{"week": "hali"}` / `{"week": "hasiz"}`, `{"flag": "ivme"}` (fazın `flags`'inde varsa), `{"days": ["pzt"]}`, `{"notDays": ["paz"]}` |
| `variants` | Hafta tipine göre üzerine yazma: `{"hali": {"text": "..."}}` |
| `modes` | Bu maddeye özel kesme kuralı: `{"sari": {"action": "cut", "note": "..."}}` |
| `link` | `journal`, `body` (kilo/bel), `tests`: madde açılınca kısayol düğmesi |
| `follows` | Başka bir maddenin id'si: o madde kesilirse bu da kesilir (ör. halı saha journal) |

**Kesme kuralları** `modes.sari.byType` ve `modes.kirmizi.byType` altında, madde türüne göre:
`cut` (üstü çizili), `change` (işaretli, not eklenir), `replace` (yerine `text` gelir).
Top seansında `cutBlocks` / `partialBlocks` seans şablonundaki blokları işaretler.
Eşikler `thresholds` altında (uyku < 7, yorgunluk 7 → SARI, ≥ 8 → KIRMIZI).

**Mod mantığı**

- SARI: uyku < 7 saat, yorgunluk 7, ya da "başka ağrı" (+ "Sakatlık koçuna yaz" uyarısı)
- KIRMIZI: yorgunluk ≥ 8, hamstring/adductor sıkışması, ya da 2 gün üst üste SARI
- Haftada bir KIRMIZI gün olursa o haftanın Pazar halı sahası kesilir.
- Özel tarihlerde `minMode` (ör. 1 Ocak → en az SARI).
- Bugün ekranında mod elle de seçilebilir.

## Teknik

Statik HTML + CSS + vanilla JS (ES modülleri), build adımı yok. `sw.js` önce ağı dener (3 sn), olmazsa önbellekten açar.
Kodda değişiklik yaptığında `sw.js` içindeki `VERSION` ve `js/meta.js` içindeki `APP_VERSION` değerlerini artır.

Yerelde çalıştırmak için: `python -m http.server 8080` → http://localhost:8080

Günün sözleri `data/quotes.json` dosyasında (`text`, `author`); istediğin gibi ekle / çıkar.
