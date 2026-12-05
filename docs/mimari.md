# Mimari

## İşlem hattı

```
Kamera (RTSP / USB)
   │
   ▼
[1] Görüntü alma ──► [2] Ön işleme (IR normalizasyon, kontrast, ROI kırpma)
                          │
                          ▼
                    [3] Kişi tespiti + takip (tek kişi odaklı, kimlik sabit)
                          │
                          ▼
                    [4] Duruş sınıflama: AYAKTA / OTURUYOR / YOK
                          │
                          ▼
                    [5] Hareketsizlik & uyuklama skoru
                          │
              ┌───────────┼─────────────┐
              ▼           ▼             ▼
        [6] Alarm   [7] Olay kaydı   [8] Canlı panel
        (ses/röle)  (SQLite)              │
                          │               │
                          ▼               │
                    [9] Zaman çizelgesi + vardiya PDF raporu
```

## Uyuklama tespiti yaklaşımı

Tepe açısı + IR + düşük çözünürlük nedeniyle göz takibine güvenilmeyecek. Bunun yerine birden fazla zayıf sinyal birleştirilecek:

1. **Hareketsizlik süresi** — kişinin silueti/kutusu içindeki piksel hareket enerjisi (optical flow / kare farkı) belirli eşiğin altında kalırsa sayaç başlar.
2. **Duruş** — oturuyor + uzun hareketsizlik, ayakta hareketsizlikten daha riskli sayılır.
3. **Baş düşmesi** — iskelet noktaları okunabiliyorsa baş-omuz ilişkisindeki ani/kalıcı değişim (opsiyonel, çözünürlüğe bağlı).
4. **Kademeli alarm** — örn. 1. kademe: panelde uyarı → 2. kademe: sesli alarm → 3. kademe: kaptan kamarasına röle/bildirim. Eşikler sahada ayarlanacak.

## Oturma / ayakta ayrımı

- Birincil: iskelet (pose) modeli — kalça/diz açısı.
- Yedek: **koltuk bölgesi** (kurulumda elle çizilen ROI) içinde kişi varlığı + siluet alanı/oranı.
- Kararsız kareler zaman içinde yumuşatılır (anlık titreme süre kaydını bozmasın).

## Klasör / modül yapısı

```
kopru-vardiya-izleme/
├── app/
│   ├── capture/        # kamera kaynakları (RTSP, USB, video dosyası)
│   ├── preprocess/     # IR normalizasyon, ROI
│   ├── detect/         # kişi tespiti + takip  (DersNabzı'dan uyarlanır)
│   ├── posture/        # oturma/ayakta sınıflayıcı
│   ├── vigilance/      # hareketsizlik/uyuklama skoru, durum makinesi
│   ├── alarm/          # ses, röle (GPIO), bildirim
│   ├── store/          # SQLite olay kaydı
│   ├── report/         # zaman çizelgesi + PDF  (DersNabzı'dan uyarlanır)
│   └── ui/             # yerel panel + kurulum ekranı (ROI çizimi, eşikler)
├── config/             # kamera, eşik, vardiya saatleri
├── data/samples/       # (git'e girmez) örnek görüntüler
├── tools/              # etiketleme, eşik kalibrasyonu, video oynatıcı
├── tests/
├── docs/
└── kayitlar/
```

## Donanım seçenekleri (karar verilmedi)

- Köprüüstündeki mevcut PC / NVR'dan RTSP ile okuyup mini PC'de işlemek
- Jetson Orin Nano / benzeri kenar cihazı
- Seçim, kamera modeli ve gemideki imkânlara göre yapılacak (bkz. açık sorular).

## Aşama 1: tarayıcı test paneli (2026-12-06)

Gemideki kalıcı kurulumdan önce yöntemi gerçek kayıtlarla denemek için işlem hattının tamamı tarayıcıda çalışan bir test paneline taşındı (`web/`). Modüllerin karşılıkları:

| Hattaki adım | Test panelinde |
|---|---|
| [1] Görüntü alma | `app.js`: video dosyası, kamera, ekran paylaşımı |
| [2] Ön işleme | `app.js`: vardiya bölgesine yakınlaştırma, isteğe bağlı IR kontrast filtresi |
| [3] Kişi tespiti + takip | `poz.js` (MediaPipe Pose) + `core/takip.js` |
| [4] Duruş sınıflama | `core/durus.js` (kurallar + kalibrasyon + yumuşatma) |
| [5] Hareketsizlik & uyuklama | `core/hareket.js` + `core/dikkat.js` |
| [6] Alarm | `ses.js` + panel |
| [7] Olay kaydı | `core/kayit.js` (yalnız bellekte; görüntü saklanmaz) |
| [8] Canlı panel | `index.html`, `app.js` |
| [9] Zaman çizelgesi + rapor | `cizelge.js`, `rapor.js` (yazdır / PDF), CSV |

`core/` klasörü tarayıcıya bağımlı değildir ve `tests/` altında node ile test edilir. Gemide kalıcı çalışacak sürüm (Python veya aynı JS çekirdeğiyle masaüstü uygulama) bu çekirdeğin davranışını referans alacak.
