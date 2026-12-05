# Örnek Video Analizi #1 (2026-12-06)

**Kaynak:** Kaptanın WhatsApp ile gönderdiği 20 sn'lik video. Kayıt cihazının monitörü telefonla çekilmiş. Ekrandaki tarih: 08-06-2023, kanal etiketi `0005`, gece IR modu.
**Kamera:** Hikvision (model bilinmiyor).

## Görülenler

| Gözlem | Sonuç |
|---|---|
| Kamera tam tepeden değil, köşeden **yüksek eğik açıyla** konsola bakıyor | İlk varsayımdan daha iyi. Oturan kişinin baş, omuz ve gövdesi net görünüyor. İskelet (pose) modeliyle oturma/ayakta ayrımı **büyük ihtimalle yapılabilir** |
| Oturan vardiyacı kadrajda büyük yer kaplıyor | Düşük çözünürlük sorun olmayabilir. Kişi tespiti güvenilir olmalı |
| Yüz yarı profilden, IR'de görünüyor ama küçük | Göz kapağı analizi hâlâ güvenilmez. Baş düşmesi ve baş eğimi kullanılabilir |
| Arka planda **ikinci bir kişi** dolaşıyor | Sistem herkesi değil, **konsol/koltuk bölgesindeki** kişiyi vardiyacı saymalı. Kimlik takibi şart |
| Videonun sonunda kişi koltuk yanında eğilip çömeliyor | "Oturuyor / ayakta" dışında **"eğilmiş / diğer"** durumu gerekli. Yoksa yanlış sayım olur |
| Görüntüde IR yansıması ve parlak bölgeler var (konsol ekranları) | Ön işlemede kontrast normalizasyonu ve parlak bölgeleri maskeleme gerekecek |

## Bu video eğitim/test için yeterli değil

Video monitörün telefonla çekilmiş hali. Parlama, renk kayması, moiré ve ekran çerçevesi var. Kameranın gerçek görüntüsünü yansıtmıyor.

**Gereken:** NVR'dan **doğrudan dışa aktarılmış** kayıt.
- Hikvision NVR'da: *Oynatma (Playback)* → kanal `0005` → zaman aralığı seç → *Dışa Aktar (Export)* → USB belleğe MP4.
- İstenen içerik: 2–3 farklı gece vardiyasından 10–15'er dakika, ayrıca bir gündüz kaydı. Mümkünse kişinin uzun süre kıpırdamadan oturduğu bir bölüm.

## Mimariye etkisi

- Duruş sınıfları: `AYAKTA / OTURUYOR / EĞİLMİŞ-DİĞER / YOK`
- **Vardiyacı bölgesi (ROI)** kurulum ekranında çizilecek. Takip edilen kişi bu bölgedeyse vardiyacı sayılır.
- Pose tabanlı yaklaşım birincil yöntem olarak öne çıktı. Siluet/bölge yöntemi yedek olarak kalıyor.
- Canlı bağlantı için Hikvision RTSP biçimi (doğrulanacak): `rtsp://<kullanıcı>:<şifre>@<NVR-IP>:554/Streaming/Channels/501` (kanal 5, ana akış; `502` alt akış).

## Model karşılaştırması (canlı test panelinde, 2026-12-06)

Aynı 20 sn'lik video dört ayarla oynatıldı, her analiz karesinde kişi bulunup bulunmadığı kaydedildi. Vardiya bölgesi çizilmeden, ~10 kare/sn.

| Model | Oturan kişi (0–2,5 sn) | Yürüyen iki kişi (2,5–8 sn) | Boş sahne (8–14 sn, yanlış tespit) | Son bölüm (14–21 sn) | Duruş çıktısı |
|---|---|---|---|---|---|
| MoveNet MultiPose | %0 | %23 | %0 | %12 | dağınık |
| **MoveNet + IR kontrast** | %55 | **%76** | %24 | %22 | çoğunlukla Ayakta (yürüyenler için doğru) |
| MediaPipe Pose (tam) | %17 | %20 | %29 | %49 | hep Eğilmiş |
| MediaPipe + IR kontrast | %100 | %62 | %40 | %63 | hep Eğilmiş |

**Sonuçlar**
- IR kontrast iyileştirmesi iki modelde de tespiti belirgin artırıyor → varsayılan olarak açık.
- MediaPipe kişiyi daha sık buluyor ama bu açıda iskeleti ters kuruyor (gövde eğimi ~150°: omuzlar kalçanın altında). Duruş tespiti bu yüzden kullanılamaz. Kişiyi önce yüzden bulduğu için arkadan/yukarıdan bakan kamerada zayıf. Boş sahnede en çok yanlış tespiti de o veriyor.
- MoveNet daha tutarlı iskelet veriyor → varsayılan model. MediaPipe seçenek olarak duruyor.
- Boş sahnedeki yanlış tespitlere karşı: bir kişi en az 3 analizde görülmeden vardiyacı sayılmıyor. Vardiya bölgesi çizildiğinde bölge dışı tespitler zaten elenir.
- **Bu ölçüm, telefonla monitörden çekilmiş video üzerinde yapıldı. Kesin karar NVR kaydıyla verilecek.** Gerçek kayıtta da tespit oranı düşük kalırsa sonraki adım, kişi bulucusu ayrı olan daha güçlü bir modele (ör. YOLO-pose, ONNX Runtime Web ile tarayıcıda) geçmek.
