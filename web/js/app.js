// Uygulama: kaynak yönetimi, analiz döngüsü, çizim ve panel.

import { BAGLANTILAR, cokgenKutu, kutuGenislet, gorunur } from './core/geometri.js';
import { Takipci, vardiyaciSec, referansNokta } from './core/takip.js';
import { DURUS, DURUS_ETIKET, ozellikler, durusBelirle, Kalibrasyon, DurusYumusatici } from './core/durus.js';
import { DikkatIzleyici, BasIzleyici, IskeletHareketi, aktiviteHesapla, VARSAYILAN_ESIKLER, SEVIYE, SEVIYE_ETIKET } from './core/dikkat.js';
import { Oturum, OLAY_ETIKET, sureYaz } from './core/kayit.js';
import { griyeCevir, hareketOrani } from './core/hareket.js';
import { PozModeli, MODEL_ADI } from './poz.js';
import { Cizelge, TEMALAR } from './cizelge.js';
import { raporAc } from './rapor.js';
import { AlarmSesi } from './ses.js';

const $ = (id) => document.getElementById(id);
const el = {
  video: $('video'), katman: $('katman'), sahne: $('sahne'), bosSahne: $('bosSahne'), cizimIpucu: $('cizimIpucu'),
  dosyaSec: $('dosyaSec'), kameraBtn: $('kameraBtn'), ekranBtn: $('ekranBtn'), kameraSec: $('kameraSec'), kaynakAdi: $('kaynakAdi'),
  oynatici: $('oynatici'), oynatBtn: $('oynatBtn'), zamanCubugu: $('zamanCubugu'), zamanYazi: $('zamanYazi'), hizSec: $('hizSec'),
  bolgeCizBtn: $('bolgeCizBtn'), koltukCizBtn: $('koltukCizBtn'), bolgeBitirBtn: $('bolgeBitirBtn'), bolgeIptalBtn: $('bolgeIptalBtn'),
  bolgeTemizleBtn: $('bolgeTemizleBtn'), bolgeBilgi: $('bolgeBilgi'),
  modelDurum: $('modelDurum'), geceModu: $('geceModu'),
  durumKart: $('durumKart'), seviyeRozet: $('seviyeRozet'), durusRenk: $('durusRenk'), durusYazi: $('durusYazi'), nedenYazi: $('nedenYazi'),
  hareketsizYazi: $('hareketsizYazi'), basYazi: $('basYazi'), aktiviteDolgu: $('aktiviteDolgu'), onayBtn: $('onayBtn'),
  sureListesi: $('sureListesi'), toplamYazi: $('toplamYazi'),
  kalibrasyonDurum: $('kalibrasyonDurum'), kalibrasyonDugmeler: $('kalibrasyonDugmeler'), kalibrasyonSifirla: $('kalibrasyonSifirla'),
  ayarSifirla: $('ayarSifirla'), teshis: $('teshis'),
  cizelge: $('cizelge'), ipucu: $('ipucu'), lejant: $('lejant'),
  olayListesi: $('olayListesi'), durusOlaylariGoster: $('durusOlaylariGoster'),
  raporGemi: $('raporGemi'), raporVardiya: $('raporVardiya'), raporZabit: $('raporZabit'), raporNot: $('raporNot'),
  raporBtn: $('raporBtn'), csvOrnekBtn: $('csvOrnekBtn'), csvOlayBtn: $('csvOlayBtn'), oturumSifirlaBtn: $('oturumSifirlaBtn'),
};

// ---- kalıcı ayarlar (yalnızca bu tarayıcıda) --------------------------------
const depo = {
  oku(anahtar, varsayilan) {
    try {
      const v = localStorage.getItem(`kvi.${anahtar}`);
      return v == null ? varsayilan : JSON.parse(v);
    } catch {
      return varsayilan;
    }
  },
  yaz(anahtar, deger) {
    try {
      localStorage.setItem(`kvi.${anahtar}`, JSON.stringify(deger));
    } catch {
      /* gizli mod vb. */
    }
  },
};

const VARSAYILAN_AYARLAR = Object.freeze({
  ...VARSAYILAN_ESIKLER,
  analizFps: 10,
  model: 'movenet',
  yakinlas: true,
  kontrast: true,
  ses: true,
  tumIskeletler: true,
});

const durum = {
  ayarlar: { ...VARSAYILAN_AYARLAR, ...depo.oku('ayarlar.v3', {}) },
  bolge: depo.oku('bolge', null),
  koltuk: depo.oku('koltuk', null),
  kaynak: null,          // 'dosya' | 'kamera' | 'ekran'
  akis: null,            // MediaStream
  canliBaslangic: 0,
  calisiyor: false,
  sonAnaliz: 0,
  cizim: null,           // {tur: 'bolge'|'koltuk', noktalar: []}
  imlec: null,
  oncekiVardiyaciId: null,
  oncekiKararli: DURUS.BELIRSIZ,
  oncekiGri: null,
  kalibrasyonToplama: null, // {etiket, bitis, eklenen}
  son: null,             // son analiz sonucu (çizim/panel için)
  fps: 0,
  sonPanel: 0,
  sonCizelge: 0,
};

const model = new PozModeli();
const takipci = new Takipci();
const kalibrasyon = new Kalibrasyon();
kalibrasyon.yukle(depo.oku('kalibrasyon', '[]'));
const yumusatici = new DurusYumusatici();
const dikkat = new DikkatIzleyici(durum.ayarlar);
const bas = new BasIzleyici();
const iskeletHareketi = new IskeletHareketi();
const ses = new AlarmSesi();
ses.ayarla(durum.ayarlar.ses);
let oturum = new Oturum();
const cizelge = new Cizelge(el.cizelge, el.ipucu);

const islemTuvali = document.createElement('canvas');
const islemCtx = islemTuvali.getContext('2d', { willReadFrequently: false });
const hareketTuvali = document.createElement('canvas');
const hareketCtx = hareketTuvali.getContext('2d', { willReadFrequently: true });
const katmanCtx = el.katman.getContext('2d');
const T = TEMALAR.koyu;

// ---- model -----------------------------------------------------------------
async function modeliHazirla() {
  if (model.hazir && model.tur === durum.ayarlar.model) return true;
  el.modelDurum.textContent = 'Model yükleniyor…';
  el.modelDurum.className = 'cip';
  try {
    await model.yukle(durum.ayarlar.model);
    el.modelDurum.textContent = `${MODEL_ADI[model.tur] ?? model.tur} · ${model.islemci}`;
    el.modelDurum.className = 'cip hazir';
    return true;
  } catch (e) {
    console.error(e);
    el.modelDurum.textContent = 'Model yüklenemedi';
    el.modelDurum.className = 'cip hata';
    el.modelDurum.title = String(e?.message || e);
    return false;
  }
}

// ---- kaynaklar ---------------------------------------------------------------
function akisiKapat() {
  if (durum.akis) for (const iz of durum.akis.getTracks()) iz.stop();
  durum.akis = null;
}

function yeniOturum(kaynakAdi, canli) {
  oturum = new Oturum({ canli, baslangic: Date.now(), kaynakAdi });
  takipci.sifirla();
  yumusatici.sifirla();
  dikkat.sifirla();
  bas.sifirla();
  iskeletHareketi.sifirla();
  durum.oncekiVardiyaciId = null;
  durum.oncekiKararli = DURUS.BELIRSIZ;
  durum.oncekiGri = null;
  durum.son = null;
  ses.seviyeAyarla(0);
  olayListesiniCiz();
  cizelge.ayarla(oturum, durum.ayarlar.hareketEsik);
  cizelge.ciz();
  paneliGuncelle(true);
}

async function kaynakBaslat(tur, hazirla) {
  ses.hazirla();
  akisiKapat();
  el.video.pause();
  el.video.removeAttribute('src');
  el.video.srcObject = null;
  durum.kaynak = tur;
  const ad = await hazirla();
  if (!ad) return;
  el.kaynakAdi.textContent = ad;
  el.bosSahne.hidden = true;
  el.oynatici.hidden = tur !== 'dosya';
  yeniOturum(ad, tur !== 'dosya');
  durum.canliBaslangic = performance.now();
  oturum.olay({ t: 0, tur: 'bilgi', aciklama: `Kaynak: ${ad}` });
  olayListesiniCiz();
  await modeliHazirla();
  if (tur === 'dosya') el.video.play().catch(() => {});
  if (!durum.calisiyor) {
    durum.calisiyor = true;
    planla();
  }
}

el.dosyaSec.addEventListener('change', () => {
  const dosya = el.dosyaSec.files?.[0];
  if (!dosya) return;
  kaynakBaslat('dosya', async () => {
    el.video.srcObject = null;
    el.video.src = URL.createObjectURL(dosya);
    el.video.loop = false;
    el.video.playbackRate = Number(el.hizSec.value);
    await new Promise((ok, hata) => {
      el.video.onloadedmetadata = ok;
      el.video.onerror = () => hata(new Error('Video açılamadı'));
    }).catch((e) => {
      alertYerine(`Video açılamadı: ${e.message}. Tarayıcı bu formatı desteklemiyor olabilir (H.265 videoları MP4/H.264'e çevirmek gerekebilir).`);
      throw e;
    });
    sahneOraniAyarla();
    return dosya.name;
  }).catch(() => {});
  el.dosyaSec.value = '';
});

el.kameraBtn.addEventListener('click', () => kameraAc(el.kameraSec.value || undefined));
el.kameraSec.addEventListener('change', () => kameraAc(el.kameraSec.value));

async function kameraAc(cihazId) {
  await kaynakBaslat('kamera', async () => {
    try {
      durum.akis = await navigator.mediaDevices.getUserMedia({
        video: cihazId ? { deviceId: { exact: cihazId } } : { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (e) {
      alertYerine(`Kameraya erişilemedi: ${e.message}`);
      return null;
    }
    el.video.srcObject = durum.akis;
    await el.video.play();
    sahneOraniAyarla();
    const cihazlar = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const aktif = durum.akis.getVideoTracks()[0];
    el.kameraSec.innerHTML = cihazlar.map((d, i) => `<option value="${d.deviceId}">${d.label || `Kamera ${i + 1}`}</option>`).join('');
    el.kameraSec.value = aktif.getSettings().deviceId || '';
    el.kameraSec.hidden = cihazlar.length < 2;
    aktif.addEventListener('ended', akisBitti);
    return aktif.label || 'Kamera';
  });
}

el.ekranBtn.addEventListener('click', () => {
  kaynakBaslat('ekran', async () => {
    try {
      durum.akis = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false });
    } catch (e) {
      if (e.name !== 'NotAllowedError') alertYerine(`Ekran paylaşılamadı: ${e.message}`);
      return null;
    }
    el.video.srcObject = durum.akis;
    await el.video.play();
    sahneOraniAyarla();
    el.kameraSec.hidden = true;
    const iz = durum.akis.getVideoTracks()[0];
    iz.addEventListener('ended', akisBitti);
    return `Ekran paylaşımı · ${iz.label || 'pencere'}`;
  });
});

function akisBitti() {
  oturum.olay({ t: simdikiZaman(), tur: 'bilgi', aciklama: 'Görüntü kaynağı kapandı' });
  olayListesiniCiz();
  el.kaynakAdi.textContent += ' (durdu)';
}

function sahneOraniAyarla() {
  const w = el.video.videoWidth || 16, h = el.video.videoHeight || 9;
  el.sahne.style.setProperty('--oran', (w / h).toFixed(4));
  hareketTuvali.width = 160;
  hareketTuvali.height = Math.max(1, Math.round(160 * (h / w)));
  durum.oncekiGri = null;
  requestAnimationFrame(katmaniBoyutla);
}

// Bir uyarıyı engelleyici diyalog açmadan gösterir.
function alertYerine(mesaj) {
  el.cizimIpucu.textContent = mesaj;
  el.cizimIpucu.hidden = false;
  clearTimeout(alertYerine.z);
  alertYerine.z = setTimeout(() => { if (!durum.cizim) el.cizimIpucu.hidden = true; }, 7000);
}

// ---- video oynatıcı ----------------------------------------------------------
el.oynatBtn.addEventListener('click', () => {
  ses.hazirla();
  if (el.video.paused || el.video.ended) el.video.play(); else el.video.pause();
});
el.video.addEventListener('play', () => { el.oynatBtn.textContent = 'Duraklat'; });
el.video.addEventListener('pause', () => { el.oynatBtn.textContent = 'Oynat'; });
el.video.addEventListener('ended', () => {
  el.oynatBtn.textContent = 'Baştan oynat';
  oturum.olay({ t: el.video.currentTime, tur: 'bilgi', aciklama: 'Video bitti' });
  olayListesiniCiz();
  cizelge.ciz();
});
el.video.addEventListener('loadedmetadata', zamanCubugunuGuncelle);
el.video.addEventListener('seeking', () => {
  // Başa sarılınca yeni oturum başlar; aynı bölüm iki kez sayılmasın.
  if (el.video.currentTime < 0.5 && oturum.ornekler.length) {
    yeniOturum(oturum.kaynakAdi, false);
    oturum.olay({ t: 0, tur: 'bilgi', aciklama: 'Video baştan oynatıldı, yeni oturum' });
    olayListesiniCiz();
    return;
  }
  // Zaman sıçramasında sayaçlara süre eklenmesin.
  oturum.kesinti();
  dikkat.kesinti();
  yumusatici.sifirla();
  iskeletHareketi.sifirla();
  durum.oncekiGri = null;
});
el.video.addEventListener('timeupdate', zamanCubugunuGuncelle);
el.zamanCubugu.addEventListener('input', () => {
  if (el.video.duration) el.video.currentTime = (el.zamanCubugu.value / 1000) * el.video.duration;
});
el.hizSec.addEventListener('change', () => { el.video.playbackRate = Number(el.hizSec.value); });

function zamanCubugunuGuncelle() {
  const d = el.video.duration || 0, t = el.video.currentTime || 0;
  if (d) el.zamanCubugu.value = Math.round((t / d) * 1000);
  el.zamanYazi.textContent = `${sureYaz(t)} / ${sureYaz(d)}`;
}

// ---- analiz döngüsü ----------------------------------------------------------
function simdikiZaman() {
  return durum.kaynak === 'dosya' ? el.video.currentTime : (performance.now() - durum.canliBaslangic) / 1000;
}

function planla() {
  // Sekme arka plandayken requestAnimationFrame durur; canlı izleme sürsün diye zamanlayıcıya geçilir.
  if (document.hidden) setTimeout(dongu, 200);
  else requestAnimationFrame(dongu);
}

function dongu() {
  if (!durum.calisiyor) return;
  const simdi = performance.now();
  const hazirVideo = el.video.readyState >= 2 && el.video.videoWidth > 0;
  const akiyor = durum.kaynak === 'dosya' ? !el.video.paused && !el.video.ended : true;
  if (hazirVideo && model.hazir && akiyor && simdi - durum.sonAnaliz >= 1000 / durum.ayarlar.analizFps) {
    const fark = simdi - durum.sonAnaliz;
    durum.sonAnaliz = simdi;
    durum.fps = durum.fps * 0.8 + (1000 / fark) * 0.2;
    if (!durum.analizde) {
      durum.analizde = true;
      analizEt()
        .catch((e) => console.error('Analiz hatası', e))
        .finally(() => { durum.analizde = false; });
    }
  }
  katmaniCiz();
  if (simdi - durum.sonPanel > 200) {
    durum.sonPanel = simdi;
    paneliGuncelle();
  }
  if (simdi - durum.sonCizelge > 1000) {
    durum.sonCizelge = simdi;
    cizelge.ciz();
  }
  planla();
}

function islemAlani() {
  if (durum.ayarlar.yakinlas && durum.bolge?.length >= 3) return cokgenKutu(durum.bolge, 0.35);
  return { x: 0, y: 0, w: 1, h: 1 };
}

async function analizEt() {
  const t = simdikiZaman();
  const vw = el.video.videoWidth, vh = el.video.videoHeight;

  // 1) Modele verilecek görüntü: gerekirse vardiya bölgesine yakınlaştırılmış, gerekirse kontrastı artırılmış.
  const alan = islemAlani();
  const sx = alan.x * vw, sy = alan.y * vh, sw = alan.w * vw, sh = alan.h * vh;
  const olcek = Math.min(4, 640 / Math.max(sw, sh));
  const cw = Math.max(32, Math.round(sw * olcek)), ch = Math.max(32, Math.round(sh * olcek));
  if (islemTuvali.width !== cw || islemTuvali.height !== ch) {
    islemTuvali.width = cw;
    islemTuvali.height = ch;
  }
  islemCtx.filter = durum.ayarlar.kontrast ? 'grayscale(1) contrast(1.6) brightness(1.15)' : 'none';
  islemCtx.drawImage(el.video, sx, sy, sw, sh, 0, 0, cw, ch);
  islemCtx.filter = 'none';

  // Hareket ölçümü için aynı karenin küçük gri kopyası (tespit beklenirken video ilerleyebilir).
  hareketCtx.drawImage(el.video, 0, 0, hareketTuvali.width, hareketTuvali.height);
  const gri = griyeCevir(hareketCtx.getImageData(0, 0, hareketTuvali.width, hareketTuvali.height).data, hareketTuvali.width, hareketTuvali.height);

  // 2) İskelet tespiti, koordinatlar tüm kareye geri çevrilir.
  const kisiler = (await model.tespit(islemTuvali)).map((lm) =>
    lm.map((p) => ({ x: alan.x + p.x * alan.w, y: alan.y + p.y * alan.h, v: p.v })),
  );
  const tespitler = kisiler
    .map((lm) => ({ lm, kutu: kutuHesapla(lm) }))
    .filter((d) => d.kutu);

  // 3) Takip ve vardiyacı seçimi
  const izler = takipci.guncelle(tespitler, t);
  const vardiyaci = vardiyaciSec(izler, durum.bolge, durum.oncekiVardiyaciId, 3);
  durum.oncekiVardiyaciId = vardiyaci?.id ?? durum.oncekiVardiyaciId;

  // 4) Hareket: piksel farkı + iskelet yer değiştirmesi
  // Kamera sarsıntısı, IR geçişi veya otomatik pozlama tüm kareyi değiştirir; bu ortak değişim
  // kişinin kutusundaki değişimden çıkarılır. Yalnız kişi hareket ederse fark kalır.
  let piksel = null, pikselTum = null;
  if (vardiyaci && durum.oncekiGri) {
    const hw = hareketTuvali.width, hh = hareketTuvali.height;
    const kutuOrani = hareketOrani(durum.oncekiGri, gri, hw, hh, kutuGenislet(vardiyaci.kutu, 0.1));
    pikselTum = hareketOrani(durum.oncekiGri, gri, hw, hh, null);
    piksel = kutuOrani == null ? null : Math.max(0, kutuOrani - (pikselTum ?? 0));
  }
  durum.oncekiGri = gri;
  const iskeletHizi = iskeletHareketi.guncelle(t, vardiyaci);
  const aktivite = vardiyaci ? aktiviteHesapla(piksel, iskeletHizi) : null;
  const hareketli = aktivite != null && aktivite >= durum.ayarlar.hareketEsik;

  // 5) Duruş
  let oz = null, ham = { durum: DURUS.YOK, guven: 1, neden: 'bölgede kimse yok', kaynak: '-' };
  if (vardiyaci) {
    oz = ozellikler(vardiyaci.lm, vardiyaci.kutu);
    ham = durusBelirle(oz, kalibrasyon, { koltukBolgesi: durum.koltuk?.length >= 3 ? durum.koltuk : null });
  }
  kalibrasyonOrnegi(oz);
  const kararli = yumusatici.guncelle(t, ham.durum);

  // 6) Baş ve dikkat
  const basSonuc = bas.guncelle(t, vardiyaci?.lm, hareketli && kararli !== DURUS.EGILMIS);
  // Model kişiyi birkaç kare kaçırsa da (ör. başını konsola koymuş) kişi "mevcut" sayılır ve
  // hareketsizlik sayacı işlemeye devam eder; YOK ancak yumuşatıcıda 2,5 sn sürünce kesinleşir.
  const mevcut = kararli !== DURUS.YOK && kararli !== DURUS.BELIRSIZ;
  const d = dikkat.guncelle(t, {
    mevcut,
    durus: kararli,
    aktivite: vardiyaci ? aktivite : null,
    basOran: vardiyaci ? basSonuc.oran : null,
  });

  // 7) Olaylar ve kayıt
  if (kararli !== durum.oncekiKararli) {
    if (durum.oncekiKararli !== DURUS.BELIRSIZ && kararli !== DURUS.BELIRSIZ) {
      oturum.olay({ t, tur: 'durus', aciklama: `${DURUS_ETIKET[durum.oncekiKararli]} → ${DURUS_ETIKET[kararli]}` });
    }
    durum.oncekiKararli = kararli;
  }
  for (const o of d.olaylar) oturum.olay(o);
  if (d.olaylar.length || kararli !== durum.son?.kararli) olayListesiniCiz();
  ses.seviyeAyarla(d.seviye);

  oturum.ekle(t, { durus: kararli, seviye: d.seviye, aktivite, hareketsizSure: d.hareketsizSure });

  durum.son = { t, izler, vardiyaci, kararli, ham, oz, d, aktivite, piksel, pikselTum, iskeletHizi, bas: basSonuc, alan };
}

function kutuHesapla(lm) {
  let x1 = 1, y1 = 1, x2 = 0, y2 = 0, n = 0;
  for (const p of lm) {
    if (!gorunur(p, 0.3)) continue;
    n++;
    x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y);
    x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
  }
  if (n < 4 || x2 <= x1 || y2 <= y1) return null;
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

// ---- kalibrasyon -------------------------------------------------------------
function kalibrasyonOrnegi(oz) {
  const k = durum.kalibrasyonToplama;
  if (!k) return;
  if (performance.now() > k.bitis) {
    durum.kalibrasyonToplama = null;
    depo.yaz('kalibrasyon', kalibrasyon.json());
    kalibrasyonPaneli();
    if (!k.eklenen) alertYerine('Örnek toplanamadı: vardiya bölgesinde kişi görünmüyor veya iskelet eksik.');
    return;
  }
  if (oz && kalibrasyon.ekle(oz, k.etiket)) k.eklenen++;
}

el.kalibrasyonDugmeler.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-etiket]');
  if (!b) return;
  if (!durum.calisiyor || !model.hazir) {
    alertYerine('Önce bir görüntü kaynağı başlat.');
    return;
  }
  if (durum.kaynak === 'dosya' && el.video.paused) {
    alertYerine('Örnek toplamak için videoyu oynat.');
    return;
  }
  durum.kalibrasyonToplama = { etiket: b.dataset.etiket, bitis: performance.now() + 3000, eklenen: 0 };
  kalibrasyonPaneli();
});

el.kalibrasyonSifirla.addEventListener('click', () => {
  kalibrasyon.sifirla();
  depo.yaz('kalibrasyon', kalibrasyon.json());
  kalibrasyonPaneli();
});

function kalibrasyonPaneli() {
  const s = kalibrasyon.sayilar();
  for (const b of el.kalibrasyonDugmeler.querySelectorAll('button')) {
    b.querySelector('.sayi').textContent = s[b.dataset.etiket];
    b.classList.toggle('topluyor', durum.kalibrasyonToplama?.etiket === b.dataset.etiket);
  }
  const hazir = kalibrasyon.hazir();
  el.kalibrasyonDurum.textContent = hazir ? 'Kalibrasyon etkin' : 'Kurallar kullanılıyor';
  el.kalibrasyonDurum.className = `cip kucuk${hazir ? ' hazir' : ''}`;
}

// ---- bölge çizimi ------------------------------------------------------------
function cizimBaslat(tur) {
  if (!durum.kaynak) {
    alertYerine('Önce bir görüntü kaynağı aç; bölgeyi görüntünün üstüne çizeceksin.');
    return;
  }
  durum.cizim = { tur, noktalar: [] };
  el.sahne.classList.add('ciziyor');
  el.bolgeBitirBtn.hidden = false;
  el.bolgeIptalBtn.hidden = false;
  el.cizimIpucu.hidden = false;
  el.cizimIpucu.textContent = tur === 'bolge'
    ? 'Vardiya bölgesinin köşelerine tıkla (konsol + koltuk). En az 3 nokta. Bitirmek için çift tıkla veya Enter.'
    : 'Koltuğun (oturan kişinin kalçasının bulunduğu yerin) köşelerine tıkla. Bitirmek için çift tıkla veya Enter.';
}

function cizimBitir(kaydet = true) {
  const c = durum.cizim;
  durum.cizim = null;
  el.sahne.classList.remove('ciziyor');
  el.bolgeBitirBtn.hidden = true;
  el.bolgeIptalBtn.hidden = true;
  el.cizimIpucu.hidden = true;
  if (!kaydet || !c) return;
  if (c.noktalar.length < 3) {
    alertYerine('Bölge için en az 3 nokta gerekli.');
    return;
  }
  durum[c.tur] = c.noktalar;
  depo.yaz(c.tur, c.noktalar);
  takipci.sifirla();
  durum.oncekiVardiyaciId = null;
  durum.oncekiGri = null;
  oturum.olay({ t: simdikiZaman(), tur: 'bilgi', aciklama: c.tur === 'bolge' ? 'Vardiya bölgesi tanımlandı' : 'Koltuk bölgesi tanımlandı' });
  olayListesiniCiz();
  bolgeBilgisi();
}

el.bolgeCizBtn.addEventListener('click', () => cizimBaslat('bolge'));
el.koltukCizBtn.addEventListener('click', () => cizimBaslat('koltuk'));
el.bolgeBitirBtn.addEventListener('click', () => cizimBitir(true));
el.bolgeIptalBtn.addEventListener('click', () => cizimBitir(false));
el.bolgeTemizleBtn.addEventListener('click', () => {
  durum.bolge = null;
  durum.koltuk = null;
  depo.yaz('bolge', null);
  depo.yaz('koltuk', null);
  bolgeBilgisi();
});

function katmanNoktasi(e) {
  const r = el.katman.getBoundingClientRect();
  return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
}

el.katman.addEventListener('click', (e) => {
  if (!durum.cizim) return;
  durum.cizim.noktalar.push(katmanNoktasi(e));
});
el.katman.addEventListener('dblclick', (e) => {
  if (!durum.cizim) return;
  e.preventDefault();
  // Çift tıklamanın ikinci tıklaması aynı noktayı tekrar ekler; onu çıkar.
  const n = durum.cizim.noktalar;
  if (n.length >= 2) {
    const a = n[n.length - 1], b = n[n.length - 2];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) n.pop();
  }
  cizimBitir(true);
});
el.katman.addEventListener('pointermove', (e) => { durum.imlec = durum.cizim ? katmanNoktasi(e) : null; });
document.addEventListener('keydown', (e) => {
  if (!durum.cizim) return;
  if (e.key === 'Enter') cizimBitir(true);
  if (e.key === 'Escape') cizimBitir(false);
  if (e.key === 'Backspace') durum.cizim.noktalar.pop();
});

function bolgeBilgisi() {
  const p = [];
  p.push(durum.bolge ? 'Vardiya bölgesi tanımlı' : 'Vardiya bölgesi yok (en büyük kişi izlenir)');
  if (durum.koltuk) p.push('koltuk bölgesi tanımlı');
  el.bolgeBilgi.textContent = p.join(' · ');
}

// ---- katman çizimi -----------------------------------------------------------
function katmaniBoyutla() {
  const dpr = window.devicePixelRatio || 1;
  const w = el.katman.clientWidth, h = el.katman.clientHeight;
  if (el.katman.width !== Math.round(w * dpr) || el.katman.height !== Math.round(h * dpr)) {
    el.katman.width = Math.round(w * dpr);
    el.katman.height = Math.round(h * dpr);
  }
  katmanCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(katmaniBoyutla).observe(el.katman);

function cokgenCiz(ctx, noktalar, w, h, { renk, kesikli = [], dolgu = null, kapali = true }) {
  if (!noktalar?.length) return;
  ctx.beginPath();
  noktalar.forEach((p, i) => (i ? ctx.lineTo(p.x * w, p.y * h) : ctx.moveTo(p.x * w, p.y * h)));
  if (kapali) ctx.closePath();
  if (dolgu) {
    ctx.fillStyle = dolgu;
    ctx.fill();
  }
  ctx.setLineDash(kesikli);
  ctx.strokeStyle = renk;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
}

function iskeletCiz(ctx, lm, w, h, renk, kalin) {
  ctx.strokeStyle = renk;
  ctx.lineWidth = kalin ? 3 : 1.5;
  ctx.lineCap = 'round';
  for (const [a, b] of BAGLANTILAR) {
    if (!gorunur(lm[a], 0.4) || !gorunur(lm[b], 0.4)) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.fillStyle = renk;
  for (const i of [0, 11, 12, 23, 24, 25, 26]) {
    if (!gorunur(lm[i], 0.4)) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * h, kalin ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function katmaniCiz() {
  const w = el.katman.clientWidth, h = el.katman.clientHeight;
  katmanCtx.clearRect(0, 0, w, h);
  if (!durum.kaynak) return;

  const alan = durum.son?.alan;
  if (alan && (alan.w < 1 || alan.h < 1)) {
    katmanCtx.strokeStyle = 'rgba(239,239,239,0.25)';
    katmanCtx.setLineDash([2, 4]);
    katmanCtx.lineWidth = 1;
    katmanCtx.strokeRect(alan.x * w, alan.y * h, alan.w * w, alan.h * h);
    katmanCtx.setLineDash([]);
  }
  cokgenCiz(katmanCtx, durum.bolge, w, h, { renk: 'rgba(239,239,239,0.85)', kesikli: [8, 5], dolgu: 'rgba(239,239,239,0.05)' });
  cokgenCiz(katmanCtx, durum.koltuk, w, h, { renk: 'rgba(0,168,136,0.9)', kesikli: [2, 4] });

  const s = durum.son;
  if (s) {
    if (durum.ayarlar.tumIskeletler) {
      for (const iz of s.izler) {
        if (!iz.simdi || iz.id === s.vardiyaci?.id) continue;
        iskeletCiz(katmanCtx, iz.lm, w, h, 'rgba(156,156,156,0.7)', false);
        etiketCiz(`Kişi ${iz.id}`, iz.kutu, w, h, 'rgba(156,156,156,0.9)', '#0b0b0b');
      }
    }
    if (s.vardiyaci) {
      const renk = T.durus[s.kararli] ?? T.durus.BELIRSIZ;
      iskeletCiz(katmanCtx, s.vardiyaci.lm, w, h, renk === T.durus.BELIRSIZ ? '#efefef' : renk, true);
      const seviyeRenk = T.seviye[s.d.seviye];
      if (seviyeRenk) {
        const k = kutuGenislet(s.vardiyaci.kutu, 0.06);
        katmanCtx.strokeStyle = seviyeRenk;
        katmanCtx.lineWidth = 3;
        katmanCtx.strokeRect(k.x * w, k.y * h, k.w * w, k.h * h);
      }
      const gosterilen = s.kararli === DURUS.YOK || s.kararli === DURUS.BELIRSIZ ? s.ham.durum : s.kararli;
      etiketCiz(`Vardiyacı · ${DURUS_ETIKET[gosterilen]}`, s.vardiyaci.kutu, w, h, '#efefef', '#0b0b0b');
      const r = referansNokta(s.vardiyaci);
      katmanCtx.strokeStyle = '#efefef';
      katmanCtx.lineWidth = 2;
      katmanCtx.beginPath();
      katmanCtx.arc(r.x * w, r.y * h, 6, 0, Math.PI * 2);
      katmanCtx.stroke();
    }
  }

  if (durum.cizim) {
    const n = durum.cizim.noktalar;
    const goster = durum.imlec ? [...n, durum.imlec] : n;
    cokgenCiz(katmanCtx, goster, w, h, { renk: durum.cizim.tur === 'bolge' ? '#efefef' : '#00a888', kapali: goster.length >= 3 });
    katmanCtx.fillStyle = '#efefef';
    for (const p of n) {
      katmanCtx.beginPath();
      katmanCtx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
      katmanCtx.fill();
    }
  }
}

function etiketCiz(metin, kutu, w, h, zemin, yazi) {
  katmanCtx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  const pw = katmanCtx.measureText(metin).width + 12;
  let x = kutu.x * w, y = kutu.y * h - 24;
  if (y < 2) y = (kutu.y + kutu.h) * h + 4;
  x = Math.min(Math.max(2, x), w - pw - 2);
  katmanCtx.fillStyle = zemin;
  katmanCtx.beginPath();
  katmanCtx.roundRect(x, y, pw, 20, 4);
  katmanCtx.fill();
  katmanCtx.fillStyle = yazi;
  katmanCtx.textBaseline = 'middle';
  katmanCtx.fillText(metin, x + 6, y + 10.5);
}

// ---- panel -------------------------------------------------------------------
const SURE_SIRASI = [DURUS.OTURUYOR, DURUS.AYAKTA, DURUS.EGILMIS, DURUS.YOK];

function paneliGuncelle(zorla = false) {
  const s = durum.son;
  const seviye = s?.d.seviye ?? 0;
  el.durumKart.dataset.seviye = seviye;
  el.seviyeRozet.dataset.seviye = seviye;
  el.seviyeRozet.textContent = SEVIYE_ETIKET[seviye];
  document.title = `${seviye >= SEVIYE.ALARM ? '⚠ ' + SEVIYE_ETIKET[seviye] + ' · ' : ''}Köprüüstü Vardiya İzleme`;

  const kararli = s?.kararli ?? DURUS.BELIRSIZ;
  el.durusYazi.textContent = s ? DURUS_ETIKET[kararli] : '—';
  el.durusRenk.style.background = T.durus[kararli] ?? T.durus.BELIRSIZ;
  el.nedenYazi.textContent = s?.d.neden || (s ? `Duruş kaynağı: ${s.ham.kaynak === 'kalibrasyon' ? 'kalibrasyon' : 'kurallar'}` : ' ');
  el.hareketsizYazi.textContent = sureYaz(s?.d.hareketsizSure ?? 0);
  el.basYazi.textContent = s?.bas?.oran == null ? '—' : s.d.basEgikSure > 0 ? sureYaz(s.d.basEgikSure) : 'Dik';
  const esik = durum.ayarlar.hareketEsik;
  el.aktiviteDolgu.style.width = `${Math.min(100, ((s?.aktivite ?? 0) / (3 * esik)) * 100)}%`;

  const oz = oturum.ozet();
  const toplam = oz.toplam || 1;
  el.sureListesi.innerHTML = SURE_SIRASI.map((d) => `
    <li>
      <span class="renk-isaret" style="background:${T.durus[d]}"></span>
      <span>${DURUS_ETIKET[d]}</span>
      <span class="sure sayi">${sureYaz(oz.sureler[d])}</span>
      <span class="yuzde sayi">%${((oz.sureler[d] / toplam) * 100).toFixed(0)}</span>
      <span class="cubukcuk"><b style="width:${(oz.sureler[d] / toplam) * 100}%;background:${T.durus[d]}"></b></span>
    </li>`).join('');
  el.toplamYazi.textContent = `İzlenen süre ${sureYaz(oz.toplam)}${oz.sureler.BELIRSIZ > 1 ? ` · belirsiz ${sureYaz(oz.sureler.BELIRSIZ)}` : ''} · en uzun hareketsizlik ${sureYaz(oz.enUzunHareketsiz)}`;

  if (durum.kalibrasyonToplama || zorla) kalibrasyonPaneli();
  if (el.teshis.closest('details').open) teshisYaz();
}

function teshisYaz() {
  const s = durum.son;
  if (!s) {
    el.teshis.textContent = '—';
    return;
  }
  const f = (v, b = 2) => (v == null ? '—' : Number(v).toFixed(b));
  const oz = s.oz;
  el.teshis.textContent = [
    `analiz hızı      ${f(durum.fps, 1)} kare/sn · ${model.tur ?? '-'} / ${model.islemci ?? '-'}`,
    `kişi sayısı      ${s.izler.filter((i) => i.simdi).length} (vardiyacı #${s.vardiyaci?.id ?? '-'})`,
    `ham duruş        ${DURUS_ETIKET[s.ham.durum]} · güven ${f(s.ham.guven)} · ${s.ham.kaynak}`,
    `neden            ${s.ham.neden}`,
    `kalça açısı      ${f(oz?.kalcaAci, 0)}°   diz açısı ${f(oz?.dizAci, 0)}°`,
    `gövde eğimi      ${f(oz?.govdeEgim, 0)}°   kalça-bilek ${f(oz?.kalcaBilekOrani)}`,
    `omuz y / kalça y ${f(oz?.omuz?.y)} / ${f(oz?.kalca?.y)}`,
    `aktivite         ${f(s.aktivite)} (piksel ${f(s.piksel, 3)}, iskelet ${f(s.iskeletHizi, 3)})`,
    `tüm kare değişimi ${f(s.pikselTum, 3)} (sarsıntı/ışık; kişiden çıkarılır)`,
    `baş              oran ${f(s.bas?.oran)} · taban ${f(s.bas?.taban)}`,
    `sayaçlar         hareketsiz ${f(s.d.hareketsizSure, 1)} · baş ${f(s.d.basEgikSure, 1)} · boş ${f(s.d.bosSure, 1)}`,
  ].join('\n');
}

function olayListesiniCiz() {
  const durusGoster = el.durusOlaylariGoster.checked;
  const liste = oturum.olaylar.filter((o) => durusGoster || o.tur !== 'durus').slice(-200).reverse();
  if (!liste.length) {
    el.olayListesi.innerHTML = '<li class="soluk">Henüz olay yok.</li>';
    return;
  }
  el.olayListesi.innerHTML = liste.map((o) => `
    <li data-tur="${o.tur}">
      <span class="zaman sayi">${oturum.zamanEtiketi(o.t)}</span>
      <span class="tur">${OLAY_ETIKET[o.tur] ?? o.tur}</span>
      <span class="aciklama">${String(o.aciklama ?? '').replace(/</g, '&lt;')}</span>
    </li>`).join('');
}
el.durusOlaylariGoster.addEventListener('change', olayListesiniCiz);

el.onayBtn.addEventListener('click', () => {
  ses.hazirla();
  const t = simdikiZaman();
  for (const o of dikkat.onayla(t)) oturum.olay(o);
  ses.seviyeAyarla(0);
  if (durum.son) durum.son.d = { ...durum.son.d, seviye: 0, neden: '', hareketsizSure: 0, basEgikSure: 0 };
  olayListesiniCiz();
  paneliGuncelle();
});

// ---- lejant --------------------------------------------------------------------
el.lejant.innerHTML = [
  ...SURE_SIRASI.map((d) => `<li><span class="renk-isaret" style="background:${T.durus[d]}"></span>${DURUS_ETIKET[d]}</li>`),
  '<li class="ayrac" aria-hidden="true"></li>',
  ...[1, 2, 3].map((i) => `<li><span class="renk-isaret" style="background:${T.seviye[i]}"></span>${SEVIYE_ETIKET[i]}</li>`),
  '<li class="ayrac" aria-hidden="true"></li>',
  '<li>Kesikli çizgi: hareket eşiği</li>',
].join('');

// ---- ayarlar -------------------------------------------------------------------
function ayarlariFormaYaz() {
  for (const g of document.querySelectorAll('[data-ayar]')) {
    const v = durum.ayarlar[g.dataset.ayar];
    if (g.type === 'checkbox') g.checked = !!v; else g.value = v;
  }
}

function ayarlariUygula(modelDegisti = false) {
  depo.yaz('ayarlar.v3', durum.ayarlar);
  dikkat.ayarla(durum.ayarlar);
  ses.ayarla(durum.ayarlar.ses);
  cizelge.ayarla(oturum, durum.ayarlar.hareketEsik);
  cizelge.ciz();
  if (modelDegisti && durum.kaynak) modeliHazirla();
}

document.querySelectorAll('[data-ayar]').forEach((g) => {
  g.addEventListener('change', () => {
    const ad = g.dataset.ayar;
    let v;
    if (g.type === 'checkbox') v = g.checked;
    else if (g.type === 'number') {
      v = Number(g.value);
      if (!Number.isFinite(v)) { g.value = durum.ayarlar[ad]; return; }
      v = Math.min(Number(g.max || Infinity), Math.max(Number(g.min || -Infinity), v));
      g.value = v;
    } else v = g.value;
    durum.ayarlar[ad] = v;
    ayarlariUygula(ad === 'model');
  });
});

el.ayarSifirla.addEventListener('click', () => {
  const modelDegisti = durum.ayarlar.model !== VARSAYILAN_AYARLAR.model;
  durum.ayarlar = { ...VARSAYILAN_AYARLAR };
  ayarlariFormaYaz();
  ayarlariUygula(modelDegisti);
});

el.geceModu.checked = depo.oku('gece', false);
document.body.classList.toggle('gece', el.geceModu.checked);
el.geceModu.addEventListener('change', () => {
  document.body.classList.toggle('gece', el.geceModu.checked);
  depo.yaz('gece', el.geceModu.checked);
});

// ---- rapor ve dışa aktarma -------------------------------------------------------
const raporAlanlari = ['raporGemi', 'raporVardiya', 'raporZabit', 'raporNot'];
const kayitliRapor = depo.oku('rapor', {});
for (const a of raporAlanlari) {
  el[a].value = kayitliRapor[a] ?? '';
  el[a].addEventListener('input', () => {
    depo.yaz('rapor', Object.fromEntries(raporAlanlari.map((k) => [k, el[k].value])));
  });
}

el.raporBtn.addEventListener('click', () => {
  if (!oturum.ornekler.length) {
    alertYerine('Rapor için önce bir süre analiz yapılmalı.');
    return;
  }
  const png = Cizelge.pngUret(oturum, durum.ayarlar.hareketEsik);
  const bilgi = { gemi: el.raporGemi.value.trim(), vardiya: el.raporVardiya.value.trim(), zabit: el.raporZabit.value.trim(), not: el.raporNot.value.trim() };
  if (!raporAc(oturum, bilgi, png, durum.ayarlar)) alertYerine('Rapor penceresi açılamadı. Tarayıcının açılır pencere engelini bu site için kapat.');
});

function indir(ad, metin) {
  const blob = new Blob(['﻿' + metin], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const dosyaEki = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
el.csvOrnekBtn.addEventListener('click', () => indir(`vardiya-saniyelik-${dosyaEki()}.csv`, oturum.csvOrnekler()));
el.csvOlayBtn.addEventListener('click', () => indir(`vardiya-olaylar-${dosyaEki()}.csv`, oturum.csvOlaylar()));
el.oturumSifirlaBtn.addEventListener('click', () => {
  yeniOturum(oturum.kaynakAdi, oturum.canli);
  durum.canliBaslangic = performance.now();
});

// ---- başlangıç -----------------------------------------------------------------
ayarlariFormaYaz();
ayarlariUygula();
kalibrasyonPaneli();
bolgeBilgisi();
cizelge.ayarla(oturum, durum.ayarlar.hareketEsik);
cizelge.ciz();
paneliGuncelle(true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) cizelge.ciz(); });

// Test ve hata ayıklama için (tarayıcı konsolunda): window.kvi.durum vb.
window.kvi = { durum, oturum: () => oturum, kalibrasyon, dikkat, model };
