// Hareketsizlik ve uyuklama izleme.
//
// Göz kapağı analizi bu kamera açısında güvenilir olmadığı için birden çok zayıf sinyal
// birleştirilir:
//   - aktivite: kişinin kutusundaki piksel değişimi + iskelet noktalarının 1 sn'lik yer değiştirmesi
//   - baş eğilmesi: burnun omuz hattına göre, kişinin kendi olağan baş konumundan sapması
//   - duruş: ayakta duran kişi için süreler daha uzun tutulur
//
// Seviyeler BNWAS mantığına benzer şekilde kademelidir ve "Onayla" ile sıfırlanır.

import { LM, gorunur, ortaGorunur, mesafe, medyan } from './geometri.js';
import { DURUS } from './durus.js';

export const SEVIYE = Object.freeze({ NORMAL: 0, DIKKAT: 1, ALARM: 2, KAPTAN: 3 });
export const SEVIYE_ETIKET = ['Normal', 'Dikkat', 'Alarm', 'Kaptan çağrısı'];

export const VARSAYILAN_ESIKLER = Object.freeze({
  hareketEsik: 1.0,        // aktivite bu değerin altındaysa "hareketsiz"
  hareketsizDikkat: 45,    // sn
  hareketsizAlarm: 90,     // sn
  kaptanEk: 60,            // alarm bu kadar sürerse kaptan çağrısı (sn)
  basEsik: 0.35,           // baş, olağan konumundan omuz genişliğinin bu katı kadar aşağıda
  basDikkat: 20,           // sn (hareketsizken)
  basAlarm: 40,            // sn (hareketsizken)
  ayaktaCarpani: 2,        // ayakta duran kişi için hareketsizlik süreleri bu katsayıyla çarpılır
  bosUyari: 120,           // vardiyacı bölgesi bu kadar boş kalırsa uyarı (sn)
  toparlanmaSure: 1.0,     // hareketsizlik sayacını sıfırlamak için gereken kesintisiz hareket (sn)
});

/**
 * İskelet noktalarının 1 saniyelik pencere içindeki yer değiştirmesi (gövde boyu / sn).
 * Model titremesi rastgele olduğu için birikmez; gerçek hareket birikir.
 */
export class IskeletHareketi {
  constructor({ pencere = 1.0 } = {}) {
    this.pencere = pencere;
    this.gecmis = [];
    this.izId = null;
  }

  sifirla() {
    this.gecmis = [];
    this.izId = null;
  }

  static NOKTALAR = [LM.BURUN, LM.SOL_OMUZ, LM.SAG_OMUZ, LM.SOL_DIRSEK, LM.SAG_DIRSEK, LM.SOL_EL, LM.SAG_EL];

  guncelle(t, iz) {
    if (!iz) {
      this.sifirla();
      return null;
    }
    if (iz.id !== this.izId) {
      this.gecmis = [];
      this.izId = iz.id;
    }
    const omuz = ortaGorunur(iz.lm, LM.SOL_OMUZ, LM.SAG_OMUZ, 0.5);
    const kalca = ortaGorunur(iz.lm, LM.SOL_KALCA, LM.SAG_KALCA, 0.5);
    const olcek = omuz && kalca ? mesafe(omuz, kalca) : iz.kutu.h * 0.35;
    this.gecmis.push({ t, lm: iz.lm, olcek });
    while (this.gecmis.length > 2 && t - this.gecmis[1].t >= this.pencere) this.gecmis.shift();
    const eski = this.gecmis[0];
    const dt = t - eski.t;
    if (dt < this.pencere * 0.5) return null;

    let top = 0, n = 0;
    for (const i of IskeletHareketi.NOKTALAR) {
      const a = eski.lm[i], b = iz.lm[i];
      if (gorunur(a, 0.5) && gorunur(b, 0.5)) {
        top += mesafe(a, b);
        n++;
      }
    }
    if (!n || olcek <= 0) return null;
    return top / n / olcek / dt;
  }
}

/** Piksel ve iskelet hareketini tek bir aktivite ölçüsünde birleştirir (1.0 ≈ eşik). */
export function aktiviteHesapla(pikselOrani, iskeletHizi, { pikselRef = 0.015, iskeletRef = 0.12 } = {}) {
  const p = pikselOrani != null ? pikselOrani / pikselRef : 0;
  const s = iskeletHizi != null ? iskeletHizi / iskeletRef : 0;
  return Math.max(p, s);
}

/**
 * Baş eğilmesini kişinin kendi olağan baş konumuna göre ölçer.
 * oran > 0: baş olağandan aşağıda (omuz genişliği cinsinden).
 */
export class BasIzleyici {
  constructor({ tabanPencere = 120, minOrnek = 15 } = {}) {
    this.tabanPencere = tabanPencere;
    this.minOrnek = minOrnek;
    this.sifirla();
  }

  sifirla() {
    this.ornekler = [];
    this.oranEma = null;
  }

  static goreliKonum(lm) {
    const omuzSol = lm[LM.SOL_OMUZ], omuzSag = lm[LM.SAG_OMUZ];
    if (!gorunur(omuzSol, 0.5) || !gorunur(omuzSag, 0.5)) return null;
    const omuzOrta = { x: (omuzSol.x + omuzSag.x) / 2, y: (omuzSol.y + omuzSag.y) / 2 };
    const bas = gorunur(lm[LM.BURUN], 0.5) ? lm[LM.BURUN] : ortaGorunur(lm, LM.SOL_KULAK, LM.SAG_KULAK, 0.5);
    if (!bas) return null;
    const kalca = ortaGorunur(lm, LM.SOL_KALCA, LM.SAG_KALCA, 0.5);
    // Yandan görünüşte omuz genişliği küçülür; gövde boyunun yarısını alt sınır al.
    const genislik = Math.max(mesafe(omuzSol, omuzSag), kalca ? mesafe(omuzOrta, kalca) * 0.5 : 0);
    if (genislik < 1e-4) return null;
    return (bas.y - omuzOrta.y) / genislik;
  }

  /**
   * @param {boolean} tabanaEkle  kişi hareketliyse ve eğilmemişse olağan konum öğrenilir
   */
  guncelle(t, lm, tabanaEkle) {
    const g = lm ? BasIzleyici.goreliKonum(lm) : null;
    if (g == null) return { oran: null, taban: this.taban() };
    if (tabanaEkle) this.ornekler.push({ t, g });
    while (this.ornekler.length && t - this.ornekler[0].t > this.tabanPencere) this.ornekler.shift();
    const taban = this.taban();
    if (taban == null) return { oran: null, taban: null };
    const ham = g - taban;
    this.oranEma = this.oranEma == null ? ham : this.oranEma * 0.7 + ham * 0.3;
    return { oran: this.oranEma, taban };
  }

  taban() {
    if (this.ornekler.length < this.minOrnek) return null;
    return medyan(this.ornekler.map((o) => o.g));
  }
}

const fmt = (sn) => `${Math.round(sn)} sn`;

export class DikkatIzleyici {
  constructor(esikler = {}) {
    this.esikler = { ...VARSAYILAN_ESIKLER, ...esikler };
    this.sifirla();
  }

  ayarla(esikler) {
    this.esikler = { ...this.esikler, ...esikler };
  }

  sifirla() {
    this.sonT = null;
    this.seviye = SEVIYE.NORMAL;
    this.hareketsizSure = 0;
    this.hareketliSure = 0;
    this.basEgikSure = 0;
    this.alarmSure = 0;
    this.bosSure = 0;
    this.bosUyarildi = false;
    this.enUzunHareketsiz = 0;
    this.neden = '';
  }

  /** Videoda ileri/geri sarma gibi zaman sıçramalarında çağrılır. */
  kesinti() {
    this.sonT = null;
  }

  onayla(t) {
    const onceki = this.seviye;
    this.hareketsizSure = 0;
    this.basEgikSure = 0;
    this.alarmSure = 0;
    this.seviye = SEVIYE.NORMAL;
    this.neden = '';
    return [{ t, tur: 'onay', seviye: onceki, aciklama: onceki > 0 ? `${SEVIYE_ETIKET[onceki]} onaylandı` : 'Onay' }];
  }

  /**
   * @param {number} t
   * @param {{mevcut: boolean, durus: string, aktivite: number|null, basOran: number|null}} g
   */
  guncelle(t, { mevcut, durus, aktivite, basOran }) {
    const e = this.esikler;
    const dt = this.sonT == null ? 0 : Math.max(0, Math.min(2, t - this.sonT));
    this.sonT = t;
    const olaylar = [];

    if (!mevcut) {
      this.bosSure += dt;
      this.hareketsizSure = 0;
      this.hareketliSure = 0;
      this.basEgikSure = 0;
      this.alarmSure = 0;
      let hedef = SEVIYE.NORMAL;
      let neden = '';
      let olayYazildi = false;
      if (this.bosSure >= e.bosUyari) {
        hedef = SEVIYE.DIKKAT;
        neden = `Vardiya bölgesi boş (${fmt(this.bosSure)})`;
        if (!this.bosUyarildi) {
          this.bosUyarildi = true;
          olaylar.push({ t, tur: 'bos', seviye: SEVIYE.DIKKAT, aciklama: `Vardiya bölgesi ${fmt(this.bosSure)} boş` });
          olayYazildi = true;
        }
      }
      this.seviyeDegistir(t, hedef, neden, olaylar, olayYazildi);
      return this.durum(olaylar);
    }

    if (this.bosUyarildi) {
      olaylar.push({ t, tur: 'dondu', seviye: SEVIYE.NORMAL, aciklama: `Vardiyacı bölgeye döndü (${fmt(this.bosSure)} sonra)` });
    }
    this.bosSure = 0;
    this.bosUyarildi = false;

    const hareketli = aktivite != null && aktivite >= e.hareketEsik;
    if (hareketli) {
      this.hareketliSure += dt;
      if (this.hareketliSure >= e.toparlanmaSure) this.hareketsizSure = 0;
    } else {
      this.hareketliSure = 0;
      this.hareketsizSure += dt;
    }
    this.enUzunHareketsiz = Math.max(this.enUzunHareketsiz, this.hareketsizSure);

    const basEgik = basOran != null && basOran > e.basEsik && !hareketli;
    this.basEgikSure = basEgik ? this.basEgikSure + dt : 0;

    const carpan = durus === DURUS.AYAKTA ? e.ayaktaCarpani : 1;
    const durusYazi = durus === DURUS.AYAKTA ? 'ayakta' : durus === DURUS.OTURUYOR ? 'oturuyor' : 'eğilmiş';

    let hedef = SEVIYE.NORMAL;
    let neden = '';
    if (this.hareketsizSure >= e.hareketsizAlarm * carpan) {
      hedef = SEVIYE.ALARM;
      neden = `Hareketsiz ${fmt(this.hareketsizSure)} (${durusYazi})`;
    } else if (this.basEgikSure >= e.basAlarm) {
      hedef = SEVIYE.ALARM;
      neden = `Baş eğik ${fmt(this.basEgikSure)}`;
    } else if (this.hareketsizSure >= e.hareketsizDikkat * carpan) {
      hedef = SEVIYE.DIKKAT;
      neden = `Hareketsiz ${fmt(this.hareketsizSure)} (${durusYazi})`;
    } else if (this.basEgikSure >= e.basDikkat) {
      hedef = SEVIYE.DIKKAT;
      neden = `Baş eğik ${fmt(this.basEgikSure)}`;
    }

    if (hedef >= SEVIYE.ALARM) {
      this.alarmSure += dt;
      if (this.alarmSure >= e.kaptanEk) {
        hedef = SEVIYE.KAPTAN;
        neden = `${neden}; alarm ${fmt(this.alarmSure)} yanıtsız`;
      }
    } else {
      this.alarmSure = 0;
    }

    this.seviyeDegistir(t, hedef, neden, olaylar);
    return this.durum(olaylar);
  }

  seviyeDegistir(t, hedef, neden, olaylar, yukselmeOlaySiz = false) {
    const onceki = this.seviye;
    this.neden = neden;
    if (hedef === onceki) return;
    this.seviye = hedef;
    if (hedef > onceki) {
      if (yukselmeOlaySiz) return;
      const tur = hedef === SEVIYE.KAPTAN ? 'kaptan' : hedef === SEVIYE.ALARM ? 'alarm' : 'dikkat';
      olaylar.push({ t, tur, seviye: hedef, aciklama: neden });
    } else if (hedef === SEVIYE.NORMAL) {
      olaylar.push({ t, tur: 'toparlandi', seviye: SEVIYE.NORMAL, aciklama: `${SEVIYE_ETIKET[onceki]} sona erdi` });
    }
  }

  durum(olaylar) {
    return {
      seviye: this.seviye,
      neden: this.neden,
      hareketsizSure: this.hareketsizSure,
      basEgikSure: this.basEgikSure,
      bosSure: this.bosSure,
      alarmSure: this.alarmSure,
      olaylar,
    };
  }
}
