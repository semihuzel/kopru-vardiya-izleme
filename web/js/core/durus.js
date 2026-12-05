// Duruş sınıflama: AYAKTA / OTURUYOR / EĞİLMİŞ / YOK.
//
// İki yol var:
//  1) Kural tabanlı: kalça ve diz açıları, gövde eğimi. Kalibrasyon gerektirmez ama
//     eğik açılı kamerada perspektif açıları bozabilir.
//  2) Kalibrasyon: kullanıcı "şu an oturuyor / ayakta" diye birkaç saniyelik örnek toplar,
//     sabit kamerada en yakın komşu (kNN) ile sınıflanır. Sabit kamerada omuz ve kalçanın
//     görüntüdeki yüksekliği çok ayırt edicidir; bu yüzden kalibrasyon önerilen yoldur.

import { LM, gorunur, ortaGorunur, mesafe, aci, dikeydenSapma, noktaCokgende } from './geometri.js';

export const DURUS = Object.freeze({
  AYAKTA: 'AYAKTA',
  OTURUYOR: 'OTURUYOR',
  EGILMIS: 'EGILMIS',
  YOK: 'YOK',
  BELIRSIZ: 'BELIRSIZ',
});

export const DURUS_ETIKET = Object.freeze({
  AYAKTA: 'Ayakta',
  OTURUYOR: 'Oturuyor',
  EGILMIS: 'Eğilmiş / diğer',
  YOK: 'Görünmüyor',
  BELIRSIZ: 'Belirsiz',
});

/** Sınıflamada kullanılan ve kalibrasyonla öğretilebilen duruşlar. */
export const OGRETILEBILIR = [DURUS.AYAKTA, DURUS.OTURUYOR, DURUS.EGILMIS];

function yanAci(lm, a, b, c, esik) {
  if (gorunur(lm[a], esik) && gorunur(lm[b], esik) && gorunur(lm[c], esik)) return aci(lm[a], lm[b], lm[c]);
  return null;
}

function ortalama(dizi) {
  const d = dizi.filter((x) => x != null);
  return d.length ? d.reduce((s, x) => s + x, 0) / d.length : null;
}

/** Bir kişinin iskeletinden duruş özellikleri çıkarır. */
export function ozellikler(lm, kutu, { esik = 0.5 } = {}) {
  const omuz = ortaGorunur(lm, LM.SOL_OMUZ, LM.SAG_OMUZ, esik);
  const kalca = ortaGorunur(lm, LM.SOL_KALCA, LM.SAG_KALCA, esik);
  const diz = ortaGorunur(lm, LM.SOL_DIZ, LM.SAG_DIZ, esik);
  const bilek = ortaGorunur(lm, LM.SOL_AYAK_BILEK, LM.SAG_AYAK_BILEK, esik);

  const govdeBoy = omuz && kalca ? mesafe(omuz, kalca) : null;
  const kalcaAci = ortalama([
    yanAci(lm, LM.SOL_OMUZ, LM.SOL_KALCA, LM.SOL_DIZ, esik),
    yanAci(lm, LM.SAG_OMUZ, LM.SAG_KALCA, LM.SAG_DIZ, esik),
  ]);
  const dizAci = ortalama([
    yanAci(lm, LM.SOL_KALCA, LM.SOL_DIZ, LM.SOL_AYAK_BILEK, esik),
    yanAci(lm, LM.SAG_KALCA, LM.SAG_DIZ, LM.SAG_AYAK_BILEK, esik),
  ]);
  const govdeEgim = omuz && kalca ? dikeydenSapma(kalca, omuz) : null;
  const boyOrani = kutu && govdeBoy ? kutu.h / govdeBoy : null;
  const kalcaBilekOrani = kalca && bilek && govdeBoy ? (bilek.y - kalca.y) / govdeBoy : null;

  return {
    omuz, kalca, diz, bilek,
    govdeBoy, kalcaAci, dizAci, govdeEgim, boyOrani, kalcaBilekOrani,
    dizGorunur: kalcaAci != null,
  };
}

/**
 * Kural tabanlı sınıflama.
 * @returns {{durum: string, guven: number, neden: string}}
 */
export function kuralSinifla(oz, { koltukBolgesi = null } = {}) {
  if (!oz || (!oz.omuz && !oz.kalca)) return { durum: DURUS.BELIRSIZ, guven: 0, neden: 'iskelet eksik' };

  const { govdeEgim, kalcaAci, dizAci, kalcaBilekOrani } = oz;

  if (govdeEgim != null && govdeEgim > 55) {
    return { durum: DURUS.EGILMIS, guven: Math.min(1, 0.6 + (govdeEgim - 55) / 60), neden: `gövde ${govdeEgim.toFixed(0)}° eğik` };
  }

  if (oz.dizGorunur) {
    // Çömelme: kalça ayak bileklerine çok yakın.
    if (kalcaBilekOrani != null && kalcaBilekOrani < 0.55 && kalcaAci < 120) {
      return { durum: DURUS.EGILMIS, guven: 0.7, neden: 'çömelmiş (kalça bileğe yakın)' };
    }
    if (kalcaAci >= 150 && (dizAci == null || dizAci >= 145)) {
      return { durum: DURUS.AYAKTA, guven: Math.min(1, 0.6 + (kalcaAci - 150) / 60), neden: `kalça açısı ${kalcaAci.toFixed(0)}°` };
    }
    if (kalcaAci <= 130) {
      return { durum: DURUS.OTURUYOR, guven: Math.min(1, 0.6 + (130 - kalcaAci) / 80), neden: `kalça açısı ${kalcaAci.toFixed(0)}°` };
    }
    return { durum: DURUS.BELIRSIZ, guven: 0.3, neden: `kalça açısı arada (${kalcaAci.toFixed(0)}°)` };
  }

  // Bacaklar görünmüyor (ör. konsol arkasında).
  if (koltukBolgesi && oz.kalca && noktaCokgende(oz.kalca, koltukBolgesi)) {
    return { durum: DURUS.OTURUYOR, guven: 0.6, neden: 'kalça koltuk bölgesinde' };
  }
  if (koltukBolgesi && !oz.kalca && oz.omuz && noktaCokgende(oz.omuz, koltukBolgesi)) {
    return { durum: DURUS.OTURUYOR, guven: 0.5, neden: 'omuz koltuk bölgesinde' };
  }
  return { durum: DURUS.BELIRSIZ, guven: 0.2, neden: 'bacaklar görünmüyor' };
}

// Kalibrasyon vektörü: [omuzX, omuzY, kalcaX, kalcaY, kalcaAci, dizAci, govdeEgim]
// Konum boyutları sabit kamerada en ayırt edici olanlardır, ağırlıkları yüksek.
const AGIRLIK = [0.6, 2.0, 0.6, 2.0, 0.8, 0.5, 0.8];

export function kalibrasyonVektoru(oz) {
  return [
    oz.omuz ? oz.omuz.x : null,
    oz.omuz ? oz.omuz.y : null,
    oz.kalca ? oz.kalca.x : null,
    oz.kalca ? oz.kalca.y : null,
    oz.kalcaAci != null ? oz.kalcaAci / 180 : null,
    oz.dizAci != null ? oz.dizAci / 180 : null,
    oz.govdeEgim != null ? oz.govdeEgim / 90 : null,
  ];
}

/** Yalnızca iki vektörde de bulunan boyutlar üzerinden ağırlıklı mesafe. */
export function vektorMesafe(a, b) {
  let top = 0, agirlikTop = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] == null || b[i] == null) continue;
    const d = a[i] - b[i];
    top += AGIRLIK[i] * d * d;
    agirlikTop += AGIRLIK[i];
  }
  // Ortak boyut çok azsa karşılaştırma anlamsız.
  if (agirlikTop < 2.5) return Infinity;
  return Math.sqrt(top / agirlikTop);
}

export class Kalibrasyon {
  constructor({ minOrnek = 10, k = 7, maxOrnekSinif = 400 } = {}) {
    this.minOrnek = minOrnek;
    this.k = k;
    this.maxOrnekSinif = maxOrnekSinif;
    this.ornekler = [];
  }

  ekle(oz, etiket) {
    if (!OGRETILEBILIR.includes(etiket)) throw new Error(`Bilinmeyen etiket: ${etiket}`);
    const v = kalibrasyonVektoru(oz);
    if (v.filter((x) => x != null).length < 3) return false;
    this.ornekler.push({ v, etiket });
    // Sınıf başına üst sınır: en eskiler atılır.
    const ayni = this.ornekler.filter((o) => o.etiket === etiket);
    if (ayni.length > this.maxOrnekSinif) {
      const sil = ayni[0];
      this.ornekler.splice(this.ornekler.indexOf(sil), 1);
    }
    return true;
  }

  sayilar() {
    const s = Object.fromEntries(OGRETILEBILIR.map((e) => [e, 0]));
    for (const o of this.ornekler) s[o.etiket]++;
    return s;
  }

  /** En az iki duruşta yeterli örnek varsa hazırdır. */
  hazir() {
    return Object.values(this.sayilar()).filter((n) => n >= this.minOrnek).length >= 2;
  }

  sinifla(oz) {
    if (!this.hazir()) return null;
    const v = kalibrasyonVektoru(oz);
    const komsular = this.ornekler
      .map((o) => ({ etiket: o.etiket, d: vektorMesafe(v, o.v) }))
      .filter((o) => Number.isFinite(o.d))
      .sort((a, b) => a.d - b.d)
      .slice(0, this.k);
    if (komsular.length < Math.min(3, this.k)) return null;
    const oy = {};
    for (const n of komsular) oy[n.etiket] = (oy[n.etiket] || 0) + 1 / (n.d + 0.02);
    const [etiket, puan] = Object.entries(oy).sort((a, b) => b[1] - a[1])[0];
    const toplam = Object.values(oy).reduce((s, x) => s + x, 0);
    return { durum: etiket, guven: puan / toplam, neden: `kalibrasyon (en yakın ${komsular.length} örnek)` };
  }

  sifirla(etiket = null) {
    this.ornekler = etiket ? this.ornekler.filter((o) => o.etiket !== etiket) : [];
  }

  json() {
    return JSON.stringify(this.ornekler);
  }

  yukle(metin) {
    try {
      const d = JSON.parse(metin);
      if (Array.isArray(d)) this.ornekler = d.filter((o) => Array.isArray(o.v) && OGRETILEBILIR.includes(o.etiket));
    } catch {
      /* bozuk kayıt yok sayılır */
    }
  }
}

/** Kalibrasyon hazır ve kararlıysa onu, değilse kuralları kullanır. */
export function durusBelirle(oz, kalibrasyon, secenekler = {}) {
  if (kalibrasyon && kalibrasyon.hazir()) {
    const k = kalibrasyon.sinifla(oz);
    if (k && k.guven >= 0.6) return { ...k, kaynak: 'kalibrasyon' };
  }
  return { ...kuralSinifla(oz, secenekler), kaynak: 'kural' };
}

/**
 * Anlık sınıflamadaki titremeyi süzer. Yeni bir duruş, ancak belirli bir süre kesintisiz
 * görülürse kararlı duruş olur. BELİRSİZ hiçbir zaman kararlı duruşu değiştirmez.
 */
export class DurusYumusatici {
  constructor({ minSure = 1.2, yokSure = 2.5 } = {}) {
    this.minSure = minSure;
    this.yokSure = yokSure;
    this.sifirla();
  }

  sifirla() {
    this.kararli = DURUS.BELIRSIZ;
    this.aday = null;
    this.adayBas = null;
  }

  guncelle(t, durum) {
    if (durum === DURUS.BELIRSIZ || durum === this.kararli) {
      if (durum === this.kararli) this.aday = null;
      return this.kararli;
    }
    if (durum !== this.aday) {
      this.aday = durum;
      this.adayBas = t;
    }
    const gerekli = durum === DURUS.YOK ? this.yokSure : this.minSure;
    // İlk kararlı duruş beklemeden kurulur.
    if (this.kararli === DURUS.BELIRSIZ || t - this.adayBas >= gerekli) {
      this.kararli = durum;
      this.aday = null;
    }
    return this.kararli;
  }
}
