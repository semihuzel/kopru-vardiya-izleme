// İskelet (poz) modelleri. İki seçenek var:
//
//  - MoveNet MultiPose (TensorFlow.js): kişiyi tüm vücuttan bulur. Yukarıdan / arkadan bakan
//    kameralarda daha iyi sonuç verir. 17 nokta (COCO).
//  - MediaPipe Pose Landmarker: kişiyi önce yüzden bulur. Önden çekimlerde çok iyidir ama yüz
//    görünmeyen açılarda kişiyi kaçırabilir. 33 nokta.
//
// Her iki modelin çıktısı da MediaPipe'ın 33 noktalı dizilimine çevrilir; analiz çekirdeği
// hangi modelin kullanıldığını bilmez. Model dosyaları CDN'den bir kez indirilir; görüntü
// hiçbir yere gönderilmez.

const MP_SURUM = '0.10.14';
const MP_PAKET = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_SURUM}`;
const MP_MODEL = {
  lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  heavy: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
};

const TF_BETIKLERI = [
  'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
  'https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js',
];

// COCO 17 nokta → MediaPipe 33 nokta dizini
const COCO_MP = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export const MODEL_ADI = {
  movenet: 'MoveNet çoklu',
  lite: 'MediaPipe hafif',
  full: 'MediaPipe tam',
  heavy: 'MediaPipe ağır',
};

function betikYukle(src) {
  return new Promise((ok, hata) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = ok;
    s.onerror = () => hata(new Error(`${src} yüklenemedi`));
    document.head.appendChild(s);
  });
}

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

  /** Aynı tür zaten yüklüyse tekrar yüklemez. */
  async yukle(tur = 'movenet') {
    if (this.model && this.tur === tur) return this;
    if (this.yukleniyor) await this.yukleniyor.catch(() => {});
    this.yukleniyor = (tur === 'movenet' ? this.moveNetYukle() : this.mediaPipeYukle(tur)).then(({ model, islemci, kapat }) => {
      if (this.kapat) this.kapat();
      this.model = model;
      this.kapat = kapat;
      this.tur = tur;
      this.islemci = islemci;
      this.sonTs = 0;
    });
    try {
      await this.yukleniyor;
    } finally {
      this.yukleniyor = null;
    }
    return this;
  }

  async mediaPipeYukle(tur) {
    const vision = await import(`${MP_PAKET}/vision_bundle.mjs`);
    const dosyalar = await vision.FilesetResolver.forVisionTasks(`${MP_PAKET}/wasm`);
    const secenek = (delegate) => ({
      baseOptions: { modelAssetPath: MP_MODEL[tur] ?? MP_MODEL.full, delegate },
      runningMode: 'VIDEO',
      numPoses: 4,
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.3,
      minTrackingConfidence: 0.3,
    });
    let model, islemci = 'GPU';
    try {
      model = await vision.PoseLandmarker.createFromOptions(dosyalar, secenek('GPU'));
    } catch (e) {
      console.warn('GPU kullanılamadı, CPU ile devam ediliyor:', e);
      model = await vision.PoseLandmarker.createFromOptions(dosyalar, secenek('CPU'));
      islemci = 'CPU';
    }
    return { model: { tip: 'mediapipe', m: model }, islemci, kapat: () => model.close() };
  }

  async moveNetYukle() {
    for (const src of TF_BETIKLERI) await betikYukle(src);
    const tf = window.tf, pd = window.poseDetection;
    let islemci = 'WebGL';
    try {
      await tf.setBackend('webgl');
    } catch {
      await tf.setBackend('cpu');
      islemci = 'CPU';
    }
    await tf.ready();
    const dedektor = await pd.createDetector(pd.SupportedModels.MoveNet, {
      modelType: pd.movenet.modelType.MULTIPOSE_LIGHTNING,
      enableTracking: false,
      minPoseScore: 0.15,
      multiPoseMaxDimension: 512,
    });
    return { model: { tip: 'movenet', m: dedektor }, islemci, kapat: () => dedektor.dispose() };
  }

  /**
   * @param {HTMLCanvasElement} kaynak
   * @returns {Promise<{x:number,y:number,v:number}[][]>} her kişi için 33 nokta (kaynağa göre normalize)
   */
  async tespit(kaynak) {
    if (!this.model) return [];
    if (this.model.tip === 'mediapipe') {
      // VIDEO modunda zaman damgası kesin artan olmalı; videoda geri sarma olsa bile.
      const ts = Math.max(this.sonTs + 1, Math.round(performance.now()));
      this.sonTs = ts;
      const sonuc = this.model.m.detectForVideo(kaynak, ts);
      return (sonuc.landmarks || []).map((kisi) => kisi.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })));
    }
    const w = kaynak.width, h = kaynak.height;
    const pozlar = await this.model.m.estimatePoses(kaynak, { maxPoses: 6, flipHorizontal: false });
    return pozlar.map((poz) => {
      const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
      poz.keypoints.forEach((k, i) => {
        // MoveNet güven puanları MediaPipe görünürlüğünden düşük ölçeklidir (0,3 ≈ güvenilir);
        // çekirdekteki eşiklerle uyumlu olsun diye 0,6'ya bölünerek ölçeklenir.
        lm[COCO_MP[i]] = { x: k.x / w, y: k.y / h, v: Math.min(1, (k.score ?? 0) / 0.6) };
      });
      return lm;
    });
  }
}
