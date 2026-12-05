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
