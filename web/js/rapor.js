// Yazdırılabilir vardiya raporu. Yeni pencerede açılır; tarayıcının "PDF olarak kaydet"
// seçeneğiyle PDF'e dönüştürülür (Türkçe karakterler sorunsuz).

import { DURUS_ETIKET } from './core/durus.js';
import { OLAY_ETIKET, sureYaz } from './core/kayit.js';
import { TEMALAR } from './cizelge.js';

const kacis = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const RAPOR_OLAYLARI = ['dikkat', 'alarm', 'kaptan', 'onay', 'toparlandi', 'bos', 'dondu'];

export function raporHtml(oturum, bilgi, cizelgePng, esikler) {
  const oz = oturum.ozet();
  const T = TEMALAR.acik;
  const simdi = new Date().toLocaleString('tr-TR');
  const aralik = oz.ilkT == null ? '—' : `${oturum.zamanEtiketi(oz.ilkT)} – ${oturum.zamanEtiketi(oz.sonT)}`;
  const satir = (d) => `
    <tr>
      <td><span class="kare" style="background:${T.durus[d]}"></span>${DURUS_ETIKET[d]}</td>
      <td class="sag">${sureYaz(oz.sureler[d])}</td>
      <td class="sag">%${oz.yuzdeler[d].toFixed(1)}</td>
    </tr>`;
  const olaylar = oturum.olaylar.filter((o) => RAPOR_OLAYLARI.includes(o.tur));
  const olaySatirlari = olaylar.length
    ? olaylar.map((o) => `<tr><td>${kacis(oturum.zamanEtiketi(o.t))}</td><td>${kacis(OLAY_ETIKET[o.tur] ?? o.tur)}</td><td>${kacis(o.aciklama)}</td></tr>`).join('')
    : '<tr><td colspan="3" class="soluk">Bu vardiyada uyarı kaydı yok.</td></tr>';

  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8">
<title>Vardiya raporu${bilgi.gemi ? ' · ' + kacis(bilgi.gemi) : ''}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font: 11pt/1.45 "Segoe UI", system-ui, Arial, sans-serif; color: #191919; margin: 0; padding: 24px; }
  @media print { body { padding: 0; } .yazdir { display: none; } }
  h1 { font-size: 18pt; margin: 0 0 2px; }
  h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: .05em; color: #666; margin: 22px 0 8px; }
  .ust { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #191919; padding-bottom: 10px; }
  .soluk { color: #666; }
  .bilgi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 16px; margin-top: 14px; }
  .bilgi div { display: flex; flex-direction: column; }
  .bilgi span { color: #666; font-size: 9pt; }
  .ozet { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .ozet div { border: 1px solid #e7e7e7; border-radius: 6px; padding: 10px 12px; }
  .ozet b { display: block; font-size: 16pt; font-variant-numeric: tabular-nums; }
  .ozet span { color: #666; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e7e7e7; vertical-align: top; }
  th { color: #666; font-weight: 600; font-size: 9pt; }
  .sag { text-align: right; }
  .kare { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 8px; vertical-align: 0; }
  img { width: 100%; border: 1px solid #e7e7e7; border-radius: 6px; }
  .lejant { display: flex; gap: 14px; flex-wrap: wrap; font-size: 9pt; color: #666; margin-top: 6px; }
  .imza { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
  .imza div { border-top: 1px solid #191919; padding-top: 6px; font-size: 9pt; color: #666; }
  .not { font-size: 9pt; color: #666; margin-top: 22px; }
  .yazdir { position: fixed; right: 20px; top: 20px; padding: 8px 14px; font: inherit; background: #191919; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }
  tr, .ozet div, img { break-inside: avoid; }
</style></head>
<body>
  <button class="yazdir" onclick="window.print()">Yazdır / PDF olarak kaydet</button>
  <div class="ust">
    <div>
      <h1>Köprüüstü vardiya raporu</h1>
      <div class="soluk">${kacis(oturum.kaynakAdi || 'Kaynak belirtilmedi')}</div>
    </div>
    <div class="soluk">Oluşturma: ${kacis(simdi)}</div>
  </div>
  <div class="bilgi">
    <div><span>Gemi</span>${kacis(bilgi.gemi) || '—'}</div>
    <div><span>Vardiya</span>${kacis(bilgi.vardiya) || '—'}</div>
    <div><span>Vardiya zabiti</span>${kacis(bilgi.zabit) || '—'}</div>
    <div><span>Kayıt aralığı</span>${kacis(aralik)}</div>
  </div>

  <h2>Özet</h2>
  <div class="ozet">
    <div><b>${sureYaz(oz.toplam)}</b><span>İzlenen süre</span></div>
    <div><b>${sureYaz(oz.enUzunHareketsiz)}</b><span>En uzun hareketsizlik${oz.enUzunHareketsizT != null ? ' (' + kacis(oturum.zamanEtiketi(oz.enUzunHareketsizT)) + ')' : ''}</span></div>
    <div><b>${oz.dikkat} / ${oz.alarm} / ${oz.kaptan}</b><span>Dikkat / Alarm / Kaptan çağrısı</span></div>
    <div><b>${oz.onay}</b><span>Onay (sıfırlama)</span></div>
  </div>

  <h2>Duruş süreleri</h2>
  <table>
    <thead><tr><th>Duruş</th><th class="sag">Süre</th><th class="sag">Oran</th></tr></thead>
    <tbody>${['AYAKTA', 'OTURUYOR', 'EGILMIS', 'YOK'].map(satir).join('')}
    ${oz.sureler.BELIRSIZ > 0 ? satir('BELIRSIZ') : ''}</tbody>
  </table>

  <h2>Zaman çizelgesi</h2>
  <img src="${cizelgePng}" alt="Duruş, uyarı ve aktivite zaman çizelgesi">
  <div class="lejant">
    ${['AYAKTA', 'OTURUYOR', 'EGILMIS', 'YOK'].map((d) => `<span><span class="kare" style="background:${T.durus[d]}"></span>${DURUS_ETIKET[d]}</span>`).join('')}
    <span><span class="kare" style="background:${T.seviye[1]}"></span>Dikkat</span>
    <span><span class="kare" style="background:${T.seviye[2]}"></span>Alarm</span>
    <span><span class="kare" style="background:${T.seviye[3]}"></span>Kaptan çağrısı</span>
    <span>Kesikli çizgi: hareket eşiği</span>
  </div>

  <h2>Uyarı kayıtları</h2>
  <table>
    <thead><tr><th style="width:90px">Zaman</th><th style="width:140px">Olay</th><th>Açıklama</th></tr></thead>
    <tbody>${olaySatirlari}</tbody>
  </table>

  ${bilgi.not ? `<h2>Not</h2><p>${kacis(bilgi.not).replace(/\n/g, '<br>')}</p>` : ''}

  <div class="imza">
    <div>Vardiya zabiti — ad, imza</div>
    <div>Kaptan — ad, imza</div>
  </div>

  <p class="not">Eşikler: hareketsizlik dikkat ${esikler.hareketsizDikkat} sn, alarm ${esikler.hareketsizAlarm} sn, kaptan çağrısı +${esikler.kaptanEk} sn;
  baş eğikliği dikkat ${esikler.basDikkat} sn, alarm ${esikler.basAlarm} sn; ayakta çarpanı ×${esikler.ayaktaCarpani}.
  Bu rapor otomatik görüntü analiziyle üretilmiştir ve hata payı içerir. BNWAS kayıtlarının yerine geçmez.</p>
</body></html>`;
}

/** Tıklama anında çağrılmalı (açılır pencere engeline takılmamak için). */
export function raporAc(oturum, bilgi, cizelgePng, esikler) {
  const pencere = window.open('', '_blank');
  if (!pencere) return false;
  pencere.document.open();
  pencere.document.write(raporHtml(oturum, bilgi, cizelgePng, esikler));
  pencere.document.close();
  return true;
}
