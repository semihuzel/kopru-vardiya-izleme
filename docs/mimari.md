# Önerilen Mimari (taslak — onay bekliyor)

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
