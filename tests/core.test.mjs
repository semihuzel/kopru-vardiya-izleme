// Analiz çekirdeği testleri. Çalıştırma: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

import { aci, dikeydenSapma, noktaCokgende, kutuIoU, lmKutu, cokgenKutu, medyan, LM } from '../web/js/core/geometri.js';
import { Takipci, vardiyaciSec } from '../web/js/core/takip.js';
import { DURUS, ozellikler, kuralSinifla, Kalibrasyon, durusBelirle, DurusYumusatici } from '../web/js/core/durus.js';
import { DikkatIzleyici, SEVIYE, BasIzleyici, IskeletHareketi, aktiviteHesapla } from '../web/js/core/dikkat.js';
import { Oturum, sureYaz } from '../web/js/core/kayit.js';
import { hareketOrani, griyeCevir } from '../web/js/core/hareket.js';

// ---- yardımcılar ----------------------------------------------------------

/** Verilen noktalarla 33 noktalı bir iskelet kurar; verilmeyenler görünmez. */
function iskelet(noktalar, dx = 0, dy = 0) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  for (const [i, [x, y, v = 1]] of Object.entries(noktalar)) lm[i] = { x: x + dx, y: y + dy, v };
  return lm;
}

const AYAKTA = {
  [LM.BURUN]: [0.5, 0.18], [LM.SOL_OMUZ]: [0.46, 0.3], [LM.SAG_OMUZ]: [0.54, 0.3],
  [LM.SOL_DIRSEK]: [0.44, 0.42], [LM.SAG_DIRSEK]: [0.56, 0.42],
  [LM.SOL_KALCA]: [0.47, 0.55], [LM.SAG_KALCA]: [0.53, 0.55],
  [LM.SOL_DIZ]: [0.47, 0.75], [LM.SAG_DIZ]: [0.53, 0.75],
  [LM.SOL_AYAK_BILEK]: [0.47, 0.95], [LM.SAG_AYAK_BILEK]: [0.53, 0.95],
};

const OTURAN = {
  [LM.BURUN]: [0.5, 0.18], [LM.SOL_OMUZ]: [0.48, 0.3], [LM.SAG_OMUZ]: [0.52, 0.3],
  [LM.SOL_DIRSEK]: [0.52, 0.42], [LM.SAG_DIRSEK]: [0.55, 0.42],
  [LM.SOL_KALCA]: [0.49, 0.55], [LM.SAG_KALCA]: [0.51, 0.55],
  [LM.SOL_DIZ]: [0.7, 0.57], [LM.SAG_DIZ]: [0.72, 0.57],
  [LM.SOL_AYAK_BILEK]: [0.7, 0.8], [LM.SAG_AYAK_BILEK]: [0.72, 0.8],
};

const COMELMIS = {
  [LM.SOL_OMUZ]: [0.53, 0.55], [LM.SAG_OMUZ]: [0.57, 0.55],
  [LM.SOL_KALCA]: [0.49, 0.75], [LM.SAG_KALCA]: [0.51, 0.75],
  [LM.SOL_DIZ]: [0.59, 0.7], [LM.SAG_DIZ]: [0.61, 0.7],
  [LM.SOL_AYAK_BILEK]: [0.57, 0.85], [LM.SAG_AYAK_BILEK]: [0.59, 0.85],
};

const ONE_EGILMIS = {
  [LM.SOL_OMUZ]: [0.75, 0.48], [LM.SAG_OMUZ]: [0.75, 0.52],
  [LM.SOL_KALCA]: [0.5, 0.48], [LM.SAG_KALCA]: [0.5, 0.52],
  [LM.SOL_DIZ]: [0.5, 0.7], [LM.SAG_DIZ]: [0.5, 0.72],
};

/** Bacakları konsol arkasında kalmış oturan kişi. */
const BACAKSIZ = {
  [LM.BURUN]: [0.5, 0.4], [LM.SOL_OMUZ]: [0.46, 0.5], [LM.SAG_OMUZ]: [0.54, 0.5],
  [LM.SOL_KALCA]: [0.48, 0.7], [LM.SAG_KALCA]: [0.52, 0.7],
};

function sinifla(noktalar, secenek) {
  const lm = iskelet(noktalar);
  return kuralSinifla(ozellikler(lm, lmKutu(lm)), secenek);
}

// ---- geometri --------------------------------------------------------------

test('geometri: açı, dikeyden sapma, çokgen, IoU, medyan', () => {
  assert.equal(Math.round(aci({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })), 90);
  assert.equal(Math.round(aci({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })), 180);
  assert.equal(aci({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 2 }), null);
  assert.equal(Math.round(dikeydenSapma({ x: 0.5, y: 0.6 }, { x: 0.5, y: 0.3 })), 0);
  assert.equal(Math.round(dikeydenSapma({ x: 0.5, y: 0.5 }, { x: 0.8, y: 0.5 })), 90);

  const kare = [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.2 }, { x: 0.6, y: 0.6 }, { x: 0.2, y: 0.6 }];
  assert.ok(noktaCokgende({ x: 0.4, y: 0.4 }, kare));
  assert.ok(!noktaCokgende({ x: 0.7, y: 0.4 }, kare));
  assert.ok(!noktaCokgende({ x: 0.4, y: 0.4 }, kare.slice(0, 2)), 'iki noktalı çokgen geçersiz');

  assert.equal(kutuIoU({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }), 1);
  assert.equal(kutuIoU({ x: 0, y: 0, w: 0.2, h: 0.2 }, { x: 0.5, y: 0.5, w: 0.2, h: 0.2 }), 0);

  const k = cokgenKutu(kare, 0.25);
  assert.deepEqual(
    Object.values(k).map((v) => +v.toFixed(3)),
    [0.1, 0.1, 0.6, 0.6],
  );
  assert.equal(cokgenKutu([{ x: 0, y: 0 }], 0.2), null);
  assert.equal(medyan([3, 1, 2]), 2);
  assert.equal(medyan([4, 1, 2, 3]), 2.5);
  assert.equal(medyan([]), null);
});

test('geometri: lmKutu yalnız görünür noktaları kullanır', () => {
  const lm = iskelet(AYAKTA);
  const k = lmKutu(lm);
  assert.ok(k.x >= 0.44 - 1e-9 && k.y <= 0.18 + 1e-9 && k.y + k.h >= 0.95 - 1e-9);
  assert.equal(lmKutu(iskelet({ 0: [0.1, 0.1], 1: [0.2, 0.2] })), null, 'dörtten az nokta');
});

// ---- duruş -----------------------------------------------------------------

test('duruş: kural tabanlı sınıflama', () => {
  assert.equal(sinifla(AYAKTA).durum, DURUS.AYAKTA);
  assert.equal(sinifla(OTURAN).durum, DURUS.OTURUYOR);
  assert.equal(sinifla(COMELMIS).durum, DURUS.EGILMIS);
  assert.equal(sinifla(ONE_EGILMIS).durum, DURUS.EGILMIS);
  assert.equal(sinifla({}).durum, DURUS.BELIRSIZ);
});

test('duruş: bacaklar görünmüyorsa koltuk bölgesi kullanılır', () => {
  assert.equal(sinifla(BACAKSIZ).durum, DURUS.BELIRSIZ);
  const koltuk = [{ x: 0.4, y: 0.6 }, { x: 0.6, y: 0.6 }, { x: 0.6, y: 0.8 }, { x: 0.4, y: 0.8 }];
  assert.equal(sinifla(BACAKSIZ, { koltukBolgesi: koltuk }).durum, DURUS.OTURUYOR);
  const uzakKoltuk = koltuk.map((p) => ({ x: p.x + 0.3, y: p.y }));
  assert.equal(sinifla(BACAKSIZ, { koltukBolgesi: uzakKoltuk }).durum, DURUS.BELIRSIZ);
});

test('duruş: kalibrasyon, bacaklar görünmese de konumdan ayırt eder', () => {
  // Sabit kamera: oturan kişinin omuz/kalçası görüntüde daha aşağıda.
  const oturan = (j) => ({
    [LM.BURUN]: [0.5, 0.42 + j], [LM.SOL_OMUZ]: [0.46, 0.52 + j], [LM.SAG_OMUZ]: [0.54, 0.52 + j],
    [LM.SOL_KALCA]: [0.48, 0.72 + j], [LM.SAG_KALCA]: [0.52, 0.72 + j],
  });
  const ayakta = (j) => ({
    [LM.BURUN]: [0.5, 0.22 + j], [LM.SOL_OMUZ]: [0.46, 0.32 + j], [LM.SAG_OMUZ]: [0.54, 0.32 + j],
    [LM.SOL_KALCA]: [0.48, 0.55 + j], [LM.SAG_KALCA]: [0.52, 0.55 + j],
  });
  const kal = new Kalibrasyon({ minOrnek: 10 });
  assert.equal(kal.hazir(), false);
  for (let i = 0; i < 15; i++) {
    const j = (i % 5) * 0.004;
    kal.ekle(ozellikler(iskelet(oturan(j))), DURUS.OTURUYOR);
    kal.ekle(ozellikler(iskelet(ayakta(j))), DURUS.AYAKTA);
  }
  assert.equal(kal.hazir(), true);
  assert.deepEqual(kal.sayilar(), { AYAKTA: 15, OTURUYOR: 15, EGILMIS: 0 });

  const o = durusBelirle(ozellikler(iskelet(oturan(0.01))), kal);
  assert.equal(o.durum, DURUS.OTURUYOR);
  assert.equal(o.kaynak, 'kalibrasyon');
  assert.equal(durusBelirle(ozellikler(iskelet(ayakta(0.01))), kal).durum, DURUS.AYAKTA);

  // Kaydet / yükle
  const kopya = new Kalibrasyon();
  kopya.yukle(kal.json());
  assert.deepEqual(kopya.sayilar(), kal.sayilar());
  kopya.yukle('bozuk{');
  assert.deepEqual(kopya.sayilar(), kal.sayilar(), 'bozuk veri mevcut kaydı bozmaz');
  assert.throws(() => kal.ekle(ozellikler(iskelet(oturan(0))), 'UCUYOR'));
});

test('duruş: yumuşatıcı kısa titremeleri ve belirsizliği süzer', () => {
  const y = new DurusYumusatici({ minSure: 1.2, yokSure: 2.5 });
  assert.equal(y.guncelle(0, DURUS.OTURUYOR), DURUS.OTURUYOR, 'ilk duruş hemen kurulur');
  assert.equal(y.guncelle(0.5, DURUS.AYAKTA), DURUS.OTURUYOR);
  assert.equal(y.guncelle(0.8, DURUS.OTURUYOR), DURUS.OTURUYOR, 'tek karelik titreme yok sayılır');
  assert.equal(y.guncelle(1.0, DURUS.AYAKTA), DURUS.OTURUYOR);
  assert.equal(y.guncelle(1.5, DURUS.BELIRSIZ), DURUS.OTURUYOR, 'belirsiz kararlıyı değiştirmez');
  assert.equal(y.guncelle(2.3, DURUS.AYAKTA), DURUS.AYAKTA, '1.2 sn sonra geçiş');
  assert.equal(y.guncelle(3.0, DURUS.YOK), DURUS.AYAKTA);
  assert.equal(y.guncelle(5.0, DURUS.YOK), DURUS.AYAKTA, 'YOK için 2.5 sn gerekir');
  assert.equal(y.guncelle(5.6, DURUS.YOK), DURUS.YOK);
});

// ---- takip -----------------------------------------------------------------

test('takip: iki kişiye kalıcı numara, kaybolan iz silinir', () => {
  const tk = new Takipci({ kayipSure: 1.0 });
  const a = (dx) => ({ lm: iskelet(OTURAN, dx), kutu: lmKutu(iskelet(OTURAN, dx)) });
  const b = (dx) => ({ lm: iskelet(AYAKTA, 0.3 + dx), kutu: lmKutu(iskelet(AYAKTA, 0.3 + dx)) });

  let izler = tk.guncelle([a(0), b(0)], 0);
  const idA = izler[0].id, idB = izler[1].id;
  assert.notEqual(idA, idB);

  // Sıra değişse ve biraz hareket etseler de numaralar korunur.
  izler = tk.guncelle([b(0.01), a(0.01)], 0.1);
  assert.equal(izler.find((i) => i.kutu.x < 0.6).id, idA);
  assert.equal(izler.length, 2);

  // B kaybolur, 1 sn içinde iz durur, sonra silinir.
  izler = tk.guncelle([a(0.01)], 0.5);
  assert.equal(izler.length, 2);
  assert.equal(izler.filter((i) => i.simdi).length, 1);
  izler = tk.guncelle([a(0.01)], 1.6);
  assert.equal(izler.length, 1);
  assert.equal(izler[0].id, idA);

  // Geri gelen kişi yeni numara alır.
  izler = tk.guncelle([a(0.01), b(0)], 1.7);
  assert.ok(izler.some((i) => i.id > idB));
});

test('takip: vardiyacı bölgeye göre seçilir ve yapışkandır', () => {
  const tk = new Takipci();
  const otur = { lm: iskelet(OTURAN), kutu: lmKutu(iskelet(OTURAN)) };
  const yuruyen = { lm: iskelet(AYAKTA, 0.35), kutu: lmKutu(iskelet(AYAKTA, 0.35)) };
  const izler = tk.guncelle([otur, yuruyen], 0);
  const bolge = [{ x: 0.35, y: 0.4 }, { x: 0.65, y: 0.4 }, { x: 0.65, y: 0.7 }, { x: 0.35, y: 0.7 }];

  const v = vardiyaciSec(izler, bolge);
  assert.equal(v.id, izler[0].id, 'bölgedeki oturan kişi seçilir');
  assert.equal(vardiyaciSec(izler, null).id, izler[0].id, 'bölge yoksa en büyük kutu (oturanın kutusu daha geniş)');
  assert.equal(vardiyaciSec(izler, null, izler[1].id).id, izler[1].id, 'önceki vardiyacı korunur');

  assert.equal(vardiyaciSec(izler, bolge, null, 3), null, 'yeni iz 3 kez görülmeden seçilmez');
  tk.guncelle([otur, yuruyen], 0.1);
  const izler3 = tk.guncelle([otur, yuruyen], 0.2);
  assert.equal(vardiyaciSec(izler3, bolge, null, 3).id, izler[0].id, '3. görülmede seçilir');

  const bosBolge = [{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }];
  assert.equal(vardiyaciSec(izler, bosBolge), null);
});

// ---- dikkat ----------------------------------------------------------------

function calistir(iz, { bas = 0, bit, adim = 0.1, ...g }) {
  const olaylar = [];
  let son;
  for (let t = bas; t <= bit + 1e-9; t += adim) {
    son = iz.guncelle(+t.toFixed(3), { mevcut: true, durus: DURUS.OTURUYOR, aktivite: 0.2, basOran: null, ...g });
    olaylar.push(...son.olaylar);
  }
  return { son, olaylar };
}

test('dikkat: oturan hareketsiz kişi kademeli uyarı alır, hareketle toparlanır', () => {
  const iz = new DikkatIzleyici();
  let r = calistir(iz, { bit: 44 });
  assert.equal(r.son.seviye, SEVIYE.NORMAL);

  r = calistir(iz, { bas: 44.1, bit: 46 });
  assert.equal(r.son.seviye, SEVIYE.DIKKAT);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['dikkat']);

  r = calistir(iz, { bas: 46.1, bit: 91 });
  assert.equal(r.son.seviye, SEVIYE.ALARM);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['alarm']);

  r = calistir(iz, { bas: 91.1, bit: 152 });
  assert.equal(r.son.seviye, SEVIYE.KAPTAN);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['kaptan']);

  // Yarım saniyelik kıpırdanma yetmez.
  r = calistir(iz, { bas: 152.1, bit: 152.5, aktivite: 3 });
  assert.equal(r.son.seviye, SEVIYE.KAPTAN);
  // Bir saniyeden uzun hareket sayacı sıfırlar.
  r = calistir(iz, { bas: 152.6, bit: 154, aktivite: 3 });
  assert.equal(r.son.seviye, SEVIYE.NORMAL);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['toparlandi']);
  assert.ok(iz.enUzunHareketsiz >= 150);
});

test('dikkat: ayakta duran için süreler iki katı', () => {
  const iz = new DikkatIzleyici();
  const r = calistir(iz, { bit: 60, durus: DURUS.AYAKTA });
  assert.equal(r.son.seviye, SEVIYE.NORMAL);
  const r2 = calistir(iz, { bas: 60.1, bit: 92, durus: DURUS.AYAKTA });
  assert.equal(r2.son.seviye, SEVIYE.DIKKAT);
});

test('dikkat: onay sayaçları sıfırlar', () => {
  const iz = new DikkatIzleyici();
  calistir(iz, { bit: 95 });
  assert.equal(iz.seviye, SEVIYE.ALARM);
  const o = iz.onayla(95);
  assert.equal(o[0].tur, 'onay');
  assert.equal(iz.seviye, SEVIYE.NORMAL);
  const r = calistir(iz, { bas: 95.1, bit: 120 });
  assert.equal(r.son.seviye, SEVIYE.NORMAL, 'onaydan sonra sayaç baştan başlar');
});

test('dikkat: baş eğikliği yalnız hareketsizken sayılır', () => {
  const iz = new DikkatIzleyici();
  let r = calistir(iz, { bit: 25, basOran: 0.6, aktivite: 3 });
  assert.equal(r.son.seviye, SEVIYE.NORMAL, 'hareket ederken baş eğik: uyarı yok');
  iz.sifirla();
  r = calistir(iz, { bit: 21, basOran: 0.6 });
  assert.equal(r.son.seviye, SEVIYE.DIKKAT);
  assert.match(r.olaylar[0].aciklama, /Baş eğik/);
  r = calistir(iz, { bas: 21.1, bit: 41, basOran: 0.6 });
  assert.equal(r.son.seviye, SEVIYE.ALARM);
});

test('dikkat: boş bölge uyarısı ve dönüş', () => {
  const iz = new DikkatIzleyici({ bosUyari: 120 });
  let r = calistir(iz, { bit: 125, mevcut: false });
  assert.equal(r.son.seviye, SEVIYE.DIKKAT);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['bos']);
  r = calistir(iz, { bas: 125.1, bit: 126 });
  assert.equal(r.son.seviye, SEVIYE.NORMAL);
  assert.deepEqual(r.olaylar.map((o) => o.tur), ['dondu', 'toparlandi']);
});

test('dikkat: zaman sıçraması süre eklemez', () => {
  const iz = new DikkatIzleyici();
  calistir(iz, { bit: 10 });
  iz.kesinti();
  const r = calistir(iz, { bas: 500, bit: 501 });
  assert.ok(r.son.hareketsizSure < 12, `sayaç ${r.son.hareketsizSure}`);
});

test('baş izleyici: olağan konumu öğrenir, eğilmeyi ölçer', () => {
  const b = new BasIzleyici({ minOrnek: 10 });
  const dik = iskelet(OTURAN);
  for (let i = 0; i < 20; i++) b.guncelle(i * 0.2, dik, true);
  const r1 = b.guncelle(5, dik, false);
  assert.ok(Math.abs(r1.oran) < 0.05);
  const egik = iskelet({ ...OTURAN, [LM.BURUN]: [0.5, 0.31] });
  let r2;
  for (let i = 0; i < 10; i++) r2 = b.guncelle(5 + i * 0.1, egik, false);
  assert.ok(r2.oran > 0.35, `oran ${r2.oran}`);
  assert.equal(new BasIzleyici().guncelle(0, egik, false).oran, null, 'taban yokken ölçüm yok');
});

test('iskelet hareketi: titreme düşük, gerçek hareket yüksek', () => {
  const h = new IskeletHareketi();
  const iz = (lm) => ({ id: 1, lm, kutu: lmKutu(lm) });
  let deger = null;
  for (let i = 0; i <= 20; i++) {
    const titreme = (i % 2 ? 1 : -1) * 0.002;
    deger = h.guncelle(i * 0.1, iz(iskelet(OTURAN, titreme, titreme))) ?? deger;
  }
  assert.ok(aktiviteHesapla(null, deger) < 1, `titreme ${deger}`);

  const h2 = new IskeletHareketi();
  for (let i = 0; i <= 20; i++) deger = h2.guncelle(i * 0.1, iz(iskelet(OTURAN, i * 0.01, 0))) ?? deger;
  assert.ok(aktiviteHesapla(null, deger) > 1, `hareket ${deger}`);
  assert.equal(h2.guncelle(3, null), null);
});

// ---- kayıt -----------------------------------------------------------------

test('oturum: süre toplamları, örnekler, geri sarma ve CSV', () => {
  const o = new Oturum();
  for (let t = 0; t <= 10; t += 0.5) o.ekle(t, { durus: DURUS.OTURUYOR, seviye: 0, aktivite: 0.5, hareketsizSure: t });
  for (let t = 10.5; t <= 15; t += 0.5) o.ekle(t, { durus: DURUS.AYAKTA, seviye: 1, aktivite: 2, hareketsizSure: 0 });
  const oz = o.ozet();
  assert.equal(Math.round(oz.toplam), 15);
  assert.equal(Math.round(oz.sureler.OTURUYOR), 10);
  assert.equal(Math.round(oz.sureler.AYAKTA), 5);
  assert.equal(oz.enUzunHareketsiz, 10);
  assert.equal(o.ornekler.length, 16);
  assert.equal(oz.durusDegisim, 1);

  // Geri sarma: 5. saniyeden sonrası yeniden yazılır.
  o.kesinti();
  o.ekle(5.2, { durus: DURUS.EGILMIS, seviye: 0, aktivite: 1, hareketsizSure: 0 });
  assert.equal(o.ornekler[o.ornekler.length - 1].s, 5);
  assert.equal(o.ornekler.length, 6);

  o.olay({ t: 3, tur: 'alarm', aciklama: 'Hareketsiz "uzun"' });
  assert.match(o.csvOlaylar(), /Alarm;"Hareketsiz ""uzun"""/);
  assert.match(o.csvOrnekler().split('\n')[1], /^00:00;0;Oturuyor;Normal;0.5$/);
  assert.equal(sureYaz(3725), '1:02:05');
  assert.equal(sureYaz(65), '01:05');
});

// ---- piksel hareketi --------------------------------------------------------

test('piksel hareketi: kutu içindeki değişim oranı', () => {
  const w = 10, h = 10;
  const a = new Uint8Array(100).fill(100);
  const b = a.slice();
  assert.equal(hareketOrani(a, b, w, h), 0);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) b[y * w + x] = 200;
  assert.equal(hareketOrani(a, b, w, h), 0.25);
  assert.equal(hareketOrani(a, b, w, h, { x: 0, y: 0, w: 0.5, h: 0.5 }), 1);
  assert.equal(hareketOrani(a, b, w, h, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }), 0);
  const gurultu = a.map((v, i) => v + (i % 2 ? 10 : -10));
  assert.equal(hareketOrani(a, gurultu, w, h), 0, 'eşik altı kumlanma sayılmaz');
  assert.equal(hareketOrani(a, new Uint8Array(4), w, h), null);

  const gri = griyeCevir(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2, 1);
  assert.deepEqual([...gri], [255, 0]);
});
