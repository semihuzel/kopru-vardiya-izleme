// Kareden kareye kişi takibi ve vardiyacının seçilmesi.
// Kimlik tanıma yapılmaz: yalnızca aynı kişiye oturum boyunca aynı numara verilir.

import { kutuIoU, kutuMerkez, kutuAlan, mesafe, noktaCokgende, ortaGorunur, LM } from './geometri.js';

export class Takipci {
  /**
   * @param {object} o
   * @param {number} o.kayipSure  Görülmeyen bir izin silinmeden önce bekleme (sn)
   * @param {number} o.minIoU     Eşleşme için en düşük kutu örtüşmesi
   * @param {number} o.maxMerkez  IoU yetmezse merkezler arası en büyük mesafe (normalize)
   */
  constructor({ kayipSure = 1.5, minIoU = 0.15, maxMerkez = 0.12 } = {}) {
    this.kayipSure = kayipSure;
    this.minIoU = minIoU;
    this.maxMerkez = maxMerkez;
    this.izler = [];
    this.sonrakiId = 1;
  }

  sifirla() {
    this.izler = [];
    this.sonrakiId = 1;
  }

  /**
   * @param {{lm: object[], kutu: {x,y,w,h}}[]} tespitler
   * @param {number} t saniye
   * @returns izlerin tümü; bu karede görülenlerin `simdi` alanı true
   */
  guncelle(tespitler, t) {
    for (const iz of this.izler) iz.simdi = false;

    // Tüm aday çiftleri skorla, en iyiden başlayarak açgözlü eşle.
    const ciftler = [];
    tespitler.forEach((d, di) => {
      this.izler.forEach((iz, ii) => {
        const iou = kutuIoU(iz.kutu, d.kutu);
        const m = mesafe(kutuMerkez(iz.kutu), kutuMerkez(d.kutu));
        if (iou >= this.minIoU) ciftler.push({ di, ii, skor: 1 + iou });
        else if (m <= this.maxMerkez) ciftler.push({ di, ii, skor: 1 - m / this.maxMerkez });
      });
    });
    ciftler.sort((a, b) => b.skor - a.skor);

    const kullanilanD = new Set();
    const kullanilanI = new Set();
    for (const c of ciftler) {
      if (kullanilanD.has(c.di) || kullanilanI.has(c.ii)) continue;
      kullanilanD.add(c.di);
      kullanilanI.add(c.ii);
      const iz = this.izler[c.ii];
      const d = tespitler[c.di];
      iz.kutu = d.kutu;
      iz.lm = d.lm;
      iz.son = t;
      iz.gorulme++;
      iz.simdi = true;
    }

    tespitler.forEach((d, di) => {
      if (kullanilanD.has(di)) return;
      this.izler.push({ id: this.sonrakiId++, kutu: d.kutu, lm: d.lm, ilk: t, son: t, gorulme: 1, simdi: true });
    });

    this.izler = this.izler.filter((iz) => t - iz.son <= this.kayipSure && t >= iz.ilk);
    return this.izler;
  }
}

/** Kişinin bölge testinde kullanılan referans noktası: kalça ortası, yoksa omuz ortası, yoksa kutu merkezi. */
export function referansNokta(iz) {
  return ortaGorunur(iz.lm, LM.SOL_KALCA, LM.SAG_KALCA, 0.4) ||
    ortaGorunur(iz.lm, LM.SOL_OMUZ, LM.SAG_OMUZ, 0.4) ||
    kutuMerkez(iz.kutu);
}

/**
 * Vardiyacıyı seçer.
 * Bölge tanımlıysa yalnızca referans noktası bölge içindeki kişiler aday olur.
 * Önceki vardiyacı hâlâ aday ise o korunur (yapışkan seçim); yoksa en büyük kutu seçilir.
 * `minGorulme`: tek karelik yanlış tespitleri elemek için yeni bir iz en az bu kadar
 * analizde görülmeden aday olamaz (önceki vardiyacı için uygulanmaz).
 */
export function vardiyaciSec(izler, bolge, oncekiId = null, minGorulme = 1) {
  let adaylar = izler.filter((iz) => iz.simdi && (iz.gorulme >= minGorulme || iz.id === oncekiId));
  if (Array.isArray(bolge) && bolge.length >= 3) {
    adaylar = adaylar.filter((iz) => noktaCokgende(referansNokta(iz), bolge));
  }
  if (!adaylar.length) return null;
  const onceki = adaylar.find((iz) => iz.id === oncekiId);
  if (onceki) return onceki;
  return adaylar.reduce((en, iz) => (kutuAlan(iz.kutu) > kutuAlan(en.kutu) ? iz : en));
}
