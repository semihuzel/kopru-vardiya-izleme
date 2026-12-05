// MediaPipe Pose Landmarker'ı tarayıcıda yükler ve çalıştırır.
// Model ve çalışma dosyaları CDN'den bir kez indirilir; görüntü hiçbir yere gönderilmez.

const SURUM = '0.10.14';
const PAKET = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${SURUM}`;
const MODEL_ADRESI = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  heavy: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
};

export class PozModeli {
  constructor() {
    this.model = null;
    this.tur = null;
    this.islemci = null;
    this.sonTs = 0;
    this.yukleniyor = null;
  }

  get hazir() {
    return !!this.model;
  }

  /** Aynı tür zaten yüklüyse tekrar yüklemez. GPU başarısız olursa CPU'ya düşer. */
  async yukle(tur = 'full') {
    if (this.model && this.tur === tur) return this;
    if (this.yukleniyor) await this.yukleniyor.catch(() => {});
    this.yukleniyor = (async () => {
      const vision = await import(`${PAKET}/vision_bundle.mjs`);
      const dosyalar = await vision.FilesetResolver.forVisionTasks(`${PAKET}/wasm`);
      const secenek = (delegate) => ({
        baseOptions: { modelAssetPath: MODEL_ADRESI[tur] ?? MODEL_ADRESI.full, delegate },
        runningMode: 'VIDEO',
        numPoses: 4,
        minPoseDetectionConfidence: 0.35,
        minPosePresenceConfidence: 0.35,
        minTrackingConfidence: 0.35,
      });
      let model, islemci = 'GPU';
      try {
        model = await vision.PoseLandmarker.createFromOptions(dosyalar, secenek('GPU'));
      } catch (e) {
        console.warn('GPU kullanılamadı, CPU ile devam ediliyor:', e);
        model = await vision.PoseLandmarker.createFromOptions(dosyalar, secenek('CPU'));
        islemci = 'CPU';
      }
      if (this.model) this.model.close();
      this.model = model;
      this.tur = tur;
      this.islemci = islemci;
      this.sonTs = 0;
    })();
    try {
      await this.yukleniyor;
    } finally {
      this.yukleniyor = null;
    }
    return this;
  }

  /**
   * @param {HTMLCanvasElement|HTMLVideoElement} kaynak
   * @returns {{x:number,y:number,v:number}[][]} her kişi için 33 nokta (kaynağa göre normalize)
   */
  tespit(kaynak) {
    if (!this.model) return [];
    // VIDEO modunda zaman damgası kesin artan olmalı; videoda geri sarma olsa bile.
    const ts = Math.max(this.sonTs + 1, Math.round(performance.now()));
    this.sonTs = ts;
    const sonuc = this.model.detectForVideo(kaynak, ts);
    return (sonuc.landmarks || []).map((kisi) =>
      kisi.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })),
    );
  }
}
