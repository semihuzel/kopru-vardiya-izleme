// Piksel tabanlı hareket ölçümü. Küçültülmüş gri tonlu iki kare arasındaki değişen
// piksellerin oranını, yalnızca kişinin kutusu içinde hesaplar. IR görüntüdeki kumlanma
// için fark eşiği uygulanır.

export function griyeCevir(rgba, w, h, hedef = null) {
  const n = w * h;
  const gri = hedef && hedef.length === n ? hedef : new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    gri[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  }
  return gri;
}

/**
 * @param {Uint8Array} onceki
 * @param {Uint8Array} simdi
 * @param {number} w
 * @param {number} h
 * @param {{x,y,w,h}} kutu  normalize (0..1); null ise tüm kare
 * @param {number} esik    gürültü eşiği (0..255)
 * @returns {number|null} değişen piksel oranı (0..1)
 */
export function hareketOrani(onceki, simdi, w, h, kutu = null, esik = 18) {
  if (!onceki || !simdi || onceki.length !== simdi.length || onceki.length !== w * h) return null;
  const k = kutu || { x: 0, y: 0, w: 1, h: 1 };
  const x1 = Math.max(0, Math.floor(k.x * w));
  const y1 = Math.max(0, Math.floor(k.y * h));
  const x2 = Math.min(w, Math.ceil((k.x + k.w) * w));
  const y2 = Math.min(h, Math.ceil((k.y + k.h) * h));
  let degisen = 0, toplam = 0;
  for (let y = y1; y < y2; y++) {
    const satir = y * w;
    for (let x = x1; x < x2; x++) {
      const i = satir + x;
      if (Math.abs(simdi[i] - onceki[i]) > esik) degisen++;
      toplam++;
    }
  }
  return toplam ? degisen / toplam : null;
}
