// Zaman çizelgesi: duruş bandı, uyarı bandı ve aktivite çizgisi. Tek eksen (zaman).
// Hem ekranda (koyu) hem raporda (açık) aynı çizim kodu kullanılır.

import { DURUS_ETIKET } from './core/durus.js';
import { SEVIYE_ETIKET } from './core/dikkat.js';

export const TEMALAR = {
  koyu: {
    yuzey: '#191919', metin: '#efefef', metin2: '#9c9c9c', izgara: '#303030', eksen: '#474747',
    durus: { AYAKTA: '#338ced', OTURUYOR: '#00a888', EGILMIS: '#e76624', YOK: '#474747', BELIRSIZ: '#2a2a2a' },
    seviye: [null, '#fbb315', '#f18a59', '#dc3c3d'],
    aktivite: '#9c9c9c', esik: '#efefef', imlec: '#efefef',
  },
  acik: {
    yuzey: '#ffffff', metin: '#191919', metin2: '#666666', izgara: '#e7e7e7', eksen: '#c2c2c2',
    durus: { AYAKTA: '#257de0', OTURUYOR: '#00b894', EGILMIS: '#f47230', YOK: '#c2c2c2', BELIRSIZ: '#efefef' },
    seviye: [null, '#fbb315', '#f18a59', '#dc3c3d'],
    aktivite: '#666666', esik: '#191919', imlec: '#191919',
  },
};

const ADIMLAR = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800];

function adimSec(aralik, genislik) {
  const hedef = Math.max(3, Math.floor(genislik / 90));
  return ADIMLAR.find((a) => aralik / a <= hedef) ?? ADIMLAR[ADIMLAR.length - 1];
}

/** Ardışık aynı değerleri birleştirir: [{bas, son, deger}] (saniye). */
function kosular(ornekler, anahtar) {
  const sonuc = [];
  for (const o of ornekler) {
    const d = o[anahtar];
    const son = sonuc[sonuc.length - 1];
    if (son && son.deger === d && o.s <= son.son + 2) son.son = o.s + 1;
    else sonuc.push({ bas: o.s, son: o.s + 1, deger: d });
  }
  return sonuc;
}

export function yerlesim(genislik, yukseklik) {
  const sol = 74, sag = 12, ust = 6, alt = 22;
  const g = genislik - sol - sag;
  const durusY = ust, durusH = 28;
  const seviyeY = durusY + durusH + 6, seviyeH = 12;
  const aktY = seviyeY + seviyeH + 10, aktH = Math.max(24, yukseklik - aktY - alt);
  return { sol, sag, ust, alt, g, durusY, durusH, seviyeY, seviyeH, aktY, aktH, eksenY: aktY + aktH };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./core/kayit.js').Oturum} oturum
 * @param {{genislik:number, yukseklik:number, tema?:string, imlecS?:number|null, hareketEsik?:number}} o
 */
export function cizelgeCiz(ctx, oturum, { genislik, yukseklik, tema = 'koyu', imlecS = null, hareketEsik = 1 }) {
  const T = TEMALAR[tema];
  const Y = yerlesim(genislik, yukseklik);
  ctx.clearRect(0, 0, genislik, yukseklik);
  ctx.fillStyle = T.yuzey;
  ctx.fillRect(0, 0, genislik, yukseklik);

  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = T.metin2;
  ctx.textAlign = 'left';
  ctx.fillText('Duruş', 8, Y.durusY + Y.durusH / 2);
  ctx.fillText('Uyarı', 8, Y.seviyeY + Y.seviyeH / 2);
  ctx.fillText('Aktivite', 8, Y.aktY + Y.aktH / 2);

  const ornekler = oturum?.ornekler ?? [];
  if (!ornekler.length) {
    ctx.fillText('Analiz başlayınca burada görünecek.', Y.sol, Y.durusY + Y.durusH / 2);
    return null;
  }

  const t0 = ornekler[0].s;
  const t1 = Math.max(ornekler[ornekler.length - 1].s + 1, t0 + 60);
  const x = (s) => Y.sol + ((s - t0) / (t1 - t0)) * Y.g;

  // Izgara ve eksen
  const adim = adimSec(t1 - t0, Y.g);
  ctx.strokeStyle = T.izgara;
  ctx.lineWidth = 1;
  ctx.fillStyle = T.metin2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let s = Math.ceil(t0 / adim) * adim; s <= t1; s += adim) {
    const xx = Math.round(x(s)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(xx, Y.durusY);
    ctx.lineTo(xx, Y.eksenY);
    ctx.stroke();
    const yazi = oturum.zamanEtiketi(s);
    const yw = ctx.measureText(yazi).width / 2;
    ctx.fillText(yazi, Math.min(Math.max(xx, Y.sol + yw), genislik - yw - 2), Y.eksenY + 5);
  }
  ctx.strokeStyle = T.eksen;
  ctx.beginPath();
  ctx.moveTo(Y.sol, Y.eksenY + 0.5);
  ctx.lineTo(Y.sol + Y.g, Y.eksenY + 0.5);
  ctx.stroke();

  // Duruş bandı
  for (const k of kosular(ornekler, 'durus')) {
    ctx.fillStyle = T.durus[k.deger] ?? T.durus.BELIRSIZ;
    const x1 = x(k.bas), x2 = x(k.son);
    ctx.fillRect(x1, Y.durusY, Math.max(1, x2 - x1), Y.durusH);
  }

  // Uyarı bandı (yalnızca uyarı olan yerler)
  for (const k of kosular(ornekler, 'seviye')) {
    if (!k.deger) continue;
    ctx.fillStyle = T.seviye[k.deger];
    const x1 = x(k.bas), x2 = x(k.son);
    ctx.fillRect(x1, Y.seviyeY, Math.max(2, x2 - x1), Y.seviyeH);
  }

  // Aktivite (0..3 eşik katı aralığında, eşik çizgisiyle)
  const ust = 3 * hareketEsik;
  const ay = (a) => Y.aktY + Y.aktH - (Math.min(a, ust) / ust) * Y.aktH;
  ctx.strokeStyle = T.esik;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(Y.sol, Math.round(ay(hareketEsik)) + 0.5);
  ctx.lineTo(Y.sol + Y.g, Math.round(ay(hareketEsik)) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = T.aktivite;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let ciziyor = false, onceki = null;
  for (const o of ornekler) {
    if (o.aktivite == null || (onceki != null && o.s - onceki > 2)) {
      ciziyor = false;
      onceki = o.s;
      if (o.aktivite == null) continue;
    }
    const xx = x(o.s + 0.5), yy = ay(o.aktivite);
    if (!ciziyor) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    ciziyor = true;
    onceki = o.s;
  }
  ctx.stroke();

  // İmleç
  if (imlecS != null && imlecS >= t0 && imlecS <= t1) {
    ctx.strokeStyle = T.imlec;
    ctx.lineWidth = 1;
    const xx = Math.round(x(imlecS)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(xx, Y.durusY - 2);
    ctx.lineTo(xx, Y.eksenY);
    ctx.stroke();
  }

  return { t0, t1, Y };
}

/** Ekrandaki etkileşimli çizelge. */
export class Cizelge {
  constructor(canvas, ipucu) {
    this.canvas = canvas;
    this.ipucu = ipucu;
    this.ctx = canvas.getContext('2d');
    this.oturum = null;
    this.hareketEsik = 1;
    this.imlecS = null;
    this.olcek = null;
    canvas.addEventListener('pointermove', (e) => this.uzerinde(e));
    canvas.addEventListener('pointerleave', () => {
      this.imlecS = null;
      this.ipucu.hidden = true;
      this.ciz();
    });
    new ResizeObserver(() => this.ciz()).observe(canvas);
  }

  ayarla(oturum, hareketEsik) {
    this.oturum = oturum;
    this.hareketEsik = hareketEsik;
  }

  ciz() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.olcek = cizelgeCiz(this.ctx, this.oturum, { genislik: w, yukseklik: h, imlecS: this.imlecS, hareketEsik: this.hareketEsik });
  }

  uzerinde(e) {
    if (!this.olcek || !this.oturum) return;
    const { t0, t1, Y } = this.olcek;
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < Y.sol || px > Y.sol + Y.g) {
      this.ipucu.hidden = true;
      return;
    }
    const s = Math.floor(t0 + ((px - Y.sol) / Y.g) * (t1 - t0));
    const o = this.enYakin(s);
    this.imlecS = s;
    this.ciz();
    if (!o) {
      this.ipucu.hidden = true;
      return;
    }
    this.ipucu.innerHTML =
      `<b>${this.oturum.zamanEtiketi(o.s)}</b>` +
      `<div class="satir"><span>Duruş</span><span>${DURUS_ETIKET[o.durus] ?? o.durus}</span></div>` +
      `<div class="satir"><span>Uyarı</span><span>${SEVIYE_ETIKET[o.seviye] ?? '—'}</span></div>` +
      `<div class="satir"><span>Aktivite</span><span>${o.aktivite == null ? '—' : o.aktivite.toFixed(2)}</span></div>`;
    this.ipucu.hidden = false;
    const kapR = this.canvas.parentElement.getBoundingClientRect();
    const iw = this.ipucu.offsetWidth;
    let left = px + 14;
    if (left + iw > kapR.width) left = px - iw - 14;
    this.ipucu.style.left = `${left}px`;
    this.ipucu.style.top = '4px';
  }

  enYakin(s) {
    const d = this.oturum.ornekler;
    let lo = 0, hi = d.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (d[m].s < s) lo = m + 1; else hi = m;
    }
    const o = d[lo];
    return o && Math.abs(o.s - s) <= 2 ? o : null;
  }

  /** Rapor için açık temalı PNG. */
  static pngUret(oturum, hareketEsik, genislik = 1400, yukseklik = 190) {
    const c = document.createElement('canvas');
    const dpr = 2;
    c.width = genislik * dpr;
    c.height = yukseklik * dpr;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cizelgeCiz(ctx, oturum, { genislik, yukseklik, tema: 'acik', hareketEsik });
    return c.toDataURL('image/png');
  }
}
