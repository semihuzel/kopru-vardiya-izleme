// Oturum kaydı: süre toplamları, saniyelik örnekler (zaman çizelgesi için) ve olaylar.
// Görüntü saklanmaz; yalnızca sayısal durum verisi tutulur.

import { DURUS, DURUS_ETIKET } from './durus.js';
import { SEVIYE_ETIKET } from './dikkat.js';

export const OLAY_ETIKET = Object.freeze({
  dikkat: 'Dikkat',
  alarm: 'Alarm',
  kaptan: 'Kaptan çağrısı',
  toparlandi: 'Toparlandı',
  onay: 'Onay',
  bos: 'Bölge boş',
  dondu: 'Bölgeye döndü',
  durus: 'Duruş değişti',
  bilgi: 'Bilgi',
});

export function sureYaz(sn) {
  sn = Math.max(0, Math.round(sn));
  const s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), r = sn % 60;
  const iki = (n) => String(n).padStart(2, '0');
  return s > 0 ? `${s}:${iki(d)}:${iki(r)}` : `${iki(d)}:${iki(r)}`;
}

export class Oturum {
  /**
   * @param {object} o
   * @param {boolean} o.canli      canlı kaynakta t, oturum başından beri geçen saniyedir
   * @param {number}  o.baslangic  canlı kaynağın başladığı an (ms, Date.now())
   * @param {string}  o.kaynakAdi  ör. dosya adı veya "Kamera"
   */
  constructor({ canli = false, baslangic = Date.now(), kaynakAdi = '' } = {}) {
    this.canli = canli;
    this.baslangic = baslangic;
    this.kaynakAdi = kaynakAdi;
    this.sureler = Object.fromEntries(Object.values(DURUS).map((d) => [d, 0]));
    this.toplam = 0;
    this.ornekler = [];      // {s, durus, seviye, aktivite}
    this.olaylar = [];
    this.sonT = null;
    this.ilkT = null;
    this.enSonT = null;
    this.enUzunHareketsiz = 0;
    this.enUzunHareketsizT = null;
  }

  kesinti() {
    this.sonT = null;
  }

  /** Her analiz karesinde çağrılır. */
  ekle(t, { durus, seviye, aktivite, hareketsizSure }) {
    if (this.ilkT == null) this.ilkT = t;
    this.enSonT = this.enSonT == null ? t : Math.max(this.enSonT, t);
    const dt = this.sonT == null ? 0 : Math.max(0, Math.min(2, t - this.sonT));
    this.sonT = t;
    const d = durus in this.sureler ? durus : DURUS.BELIRSIZ;
    this.sureler[d] += dt;
    this.toplam += dt;

    if (hareketsizSure > this.enUzunHareketsiz) {
      this.enUzunHareketsiz = hareketsizSure;
      this.enUzunHareketsizT = t;
    }

    const s = Math.floor(t);
    const son = this.ornekler[this.ornekler.length - 1];
    const ornek = { s, durus: d, seviye, aktivite: aktivite == null ? null : Math.round(aktivite * 100) / 100 };
    if (son && son.s === s) {
      // Aynı saniyede en yüksek uyarı seviyesi korunur.
      ornek.seviye = Math.max(son.seviye, seviye);
      this.ornekler[this.ornekler.length - 1] = ornek;
    } else if (!son || s > son.s) {
      this.ornekler.push(ornek);
    } else {
      // Geri sarıldı: o saniyeden sonrasını at ve yeniden yaz.
      const i = this.ornekler.findIndex((o) => o.s >= s);
      this.ornekler.splice(i);
      this.ornekler.push(ornek);
    }
  }

  olay(o) {
    this.olaylar.push({ ...o, t: o.t });
  }

  /** Zaman etiketini kaynağa göre yazar: canlıda saat, dosyada video içi süre. */
  zamanEtiketi(t) {
    if (this.canli) {
      const tarih = new Date(this.baslangic + t * 1000);
      return tarih.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
    return sureYaz(t);
  }

  ozet() {
    const olcum = this.toplam || 1;
    const yuzde = (d) => (this.sureler[d] / olcum) * 100;
    const say = (tur) => this.olaylar.filter((o) => o.tur === tur).length;
    let durusDegisim = 0;
    for (let i = 1; i < this.ornekler.length; i++) {
      if (this.ornekler[i].durus !== this.ornekler[i - 1].durus) durusDegisim++;
    }
    return {
      toplam: this.toplam,
      sureler: { ...this.sureler },
      yuzdeler: Object.fromEntries(Object.keys(this.sureler).map((d) => [d, yuzde(d)])),
      dikkat: say('dikkat'),
      alarm: say('alarm'),
      kaptan: say('kaptan'),
      onay: say('onay'),
      bos: say('bos'),
      enUzunHareketsiz: this.enUzunHareketsiz,
      enUzunHareketsizT: this.enUzunHareketsizT,
      durusDegisim,
      ilkT: this.ilkT,
      sonT: this.enSonT,
    };
  }

  csvOrnekler() {
    const satirlar = ['zaman;saniye;durus;uyari_seviyesi;aktivite'];
    for (const o of this.ornekler) {
      satirlar.push([
        this.zamanEtiketi(o.s), o.s, DURUS_ETIKET[o.durus] ?? o.durus,
        SEVIYE_ETIKET[o.seviye] ?? o.seviye, o.aktivite ?? '',
      ].join(';'));
    }
    return satirlar.join('\n');
  }

  csvOlaylar() {
    const kacis = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const satirlar = ['zaman;saniye;olay;aciklama'];
    for (const o of this.olaylar) {
      satirlar.push([this.zamanEtiketi(o.t), o.t.toFixed(1), OLAY_ETIKET[o.tur] ?? o.tur, kacis(o.aciklama)].join(';'));
    }
    return satirlar.join('\n');
  }
}
