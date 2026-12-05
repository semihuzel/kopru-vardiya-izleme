// Geometri yardımcıları. Tüm koordinatlar 0..1 aralığında normalize edilmiştir
// (x sağa, y aşağı doğru artar). Tarayıcıya bağımlı değildir; node ile test edilir.

/** MediaPipe Pose (33 nokta) içinden kullandığımız indeksler. */
export const LM = Object.freeze({
  BURUN: 0,
  SOL_GOZ: 2,
  SAG_GOZ: 5,
  SOL_KULAK: 7,
  SAG_KULAK: 8,
  SOL_OMUZ: 11,
  SAG_OMUZ: 12,
  SOL_DIRSEK: 13,
  SAG_DIRSEK: 14,
  SOL_EL: 15,
  SAG_EL: 16,
  SOL_KALCA: 23,
  SAG_KALCA: 24,
  SOL_DIZ: 25,
  SAG_DIZ: 26,
  SOL_AYAK_BILEK: 27,
  SAG_AYAK_BILEK: 28,
});

/** İskelet çizimi için bağlantılar. */
export const BAGLANTILAR = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [0, 11], [0, 12],
];

export function gorunur(p, esik = 0.5) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.v ?? 1) >= esik;
}

export function orta(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v ?? 1, b.v ?? 1) };
}

/** İki yan noktanın ortası; yalnız biri görünüyorsa o nokta, hiçbiri yoksa null. */
export function ortaGorunur(lm, i, j, esik = 0.5) {
  const a = lm?.[i];
  const b = lm?.[j];
  const ga = gorunur(a, esik);
  const gb = gorunur(b, esik);
  if (ga && gb) return orta(a, b);
  if (ga) return { ...a };
  if (gb) return { ...b };
  return null;
}

export function mesafe(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** b noktasındaki açı (derece, 0..180). */
export function aci(a, b, c) {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
  if (n1 < 1e-9 || n2 < 1e-9) return null;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** alt→üst vektörünün tam yukarı yönden sapması (derece, 0 = dik). */
export function dikeydenSapma(alt, ust) {
  const dx = ust.x - alt.x, dy = ust.y - alt.y;
  const n = Math.hypot(dx, dy);
  if (n < 1e-9) return null;
  const cos = Math.max(-1, Math.min(1, -dy / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Işın atma yöntemiyle nokta-çokgen testi. */
export function noktaCokgende(p, cokgen) {
  if (!p || !Array.isArray(cokgen) || cokgen.length < 3) return false;
  let icinde = false;
  for (let i = 0, j = cokgen.length - 1; i < cokgen.length; j = i++) {
    const a = cokgen[i], b = cokgen[j];
    const kesisir = (a.y > p.y) !== (b.y > p.y) &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
    if (kesisir) icinde = !icinde;
  }
  return icinde;
}

export function kutuAlan(k) {
  return Math.max(0, k.w) * Math.max(0, k.h);
}

export function kutuMerkez(k) {
  return { x: k.x + k.w / 2, y: k.y + k.h / 2 };
}

export function kutuIoU(a, b) {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const kesisim = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const birlesim = kutuAlan(a) + kutuAlan(b) - kesisim;
  return birlesim > 0 ? kesisim / birlesim : 0;
}

/** Görünür noktalardan çevreleyen kutu. En az 4 görünür nokta yoksa null. */
export function lmKutu(lm, esik = 0.3) {
  if (!Array.isArray(lm)) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, n = 0;
  for (const p of lm) {
    if (!gorunur(p, esik)) continue;
    n++;
    if (p.x < x1) x1 = p.x;
    if (p.y < y1) y1 = p.y;
    if (p.x > x2) x2 = p.x;
    if (p.y > y2) y2 = p.y;
  }
  if (n < 4 || x2 <= x1 || y2 <= y1) return null;
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Çokgeni çevreleyen kutuyu her yönde `pay` oranında genişletir ve 0..1'e kırpar. */
export function cokgenKutu(cokgen, pay = 0.25) {
  if (!Array.isArray(cokgen) || cokgen.length < 3) return null;
  const xs = cokgen.map((p) => p.x), ys = cokgen.map((p) => p.y);
  let x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  const px = (x2 - x1) * pay, py = (y2 - y1) * pay;
  x1 = Math.max(0, x1 - px); y1 = Math.max(0, y1 - py);
  x2 = Math.min(1, x2 + px); y2 = Math.min(1, y2 + py);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function kutuGenislet(k, pay = 0.2) {
  const px = k.w * pay, py = k.h * pay;
  const x1 = Math.max(0, k.x - px), y1 = Math.max(0, k.y - py);
  const x2 = Math.min(1, k.x + k.w + px), y2 = Math.min(1, k.y + k.h + py);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function medyan(dizi) {
  if (!dizi.length) return null;
  const s = [...dizi].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
