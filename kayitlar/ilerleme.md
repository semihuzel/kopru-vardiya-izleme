# İlerleme Kaydı

## 2026-12-06
- Proje başlatıldı, repo iskeleti oluşturuldu.
- Saha koşulları belirlendi: tepe açılı kamera, gece IR, düşük çözünürlük.
- Taslak mimari ve DersNabzı uyarlama planı yazıldı.
- Kaptana sorulacak sorular listelendi.
- **Sıradaki:** mimari onayı + kaptandan örnek video ve kamera bilgisi.
- İlk örnek video geldi (telefonla monitörden çekilmiş, 20 sn, gece IR). Kamera Hikvision, model bilinmiyor. Analiz: `docs/ornek-video-analizi.md`.
  - Kamera eğik açılı, oturan kişi net, pose yaklaşımı umut verici.
  - Kadrajda ikinci kişi var: vardiyacı bölgesi (ROI) gerekli.
  - **Sıradaki:** NVR'dan doğrudan dışa aktarılmış 10–15 dk'lık kayıtlar.
- **Test paneli (Aşama 1)** yazıldı: `web/`. Video dosyası / kamera / ekran paylaşımı, MediaPipe Pose, vardiya ve koltuk bölgesi çizimi, bölgeye yakınlaştırma, duruş kalibrasyonu, kademeli uyarı + sesli alarm, zaman çizelgesi, olay kaydı, yazdırılabilir rapor, CSV.
  - Çekirdek modüller için 18 birim testi (`npm test`). Testler bölge boşken uyarının iki kez kaydedildiği bir hatayı yakaladı, düzeltildi.
  - Uçtan uca deneme (örnek video + taklit model): akış hatasız. Elde tutulan telefon videosunda tüm kare sallandığı için hareket hep yüksek çıkıyordu. **Tüm kare değişimini kişiden çıkaran düzeltme** eklendi.
  - Model kişiyi birkaç kare kaçırınca hareketsizlik sayacının sıfırlanması engellendi.
  - Repo herkese açık yapıldı, GitHub Pages + Actions (önce test, sonra yayın) kuruldu.
  - **Sıradaki:** NVR'dan doğrudan alınmış kayıtlarla duruş doğruluğunu ve eşikleri ölçmek.
- **Canlı sitede gerçek modelle ilk ölçüm** (örnek video): MediaPipe Pose bu açıda kişiyi çoğu karede bulamadı ve bulduğunda iskeleti ters kurdu. MoveNet MultiPose eklendi, 4 ayar karşılaştırıldı (`docs/ornek-video-analizi.md`). Varsayılan: MoveNet + IR kontrast. Yanlış tespitlere karşı "en az 3 görülme" kuralı eklendi.
  - Videonun başa sarılınca aynı bölümü iki kez saymaması için başa sarma yeni oturum başlatıyor.
  - **Sıradaki:** NVR kaydıyla tespit oranını yeniden ölçmek. Düşük kalırsa YOLO-pose (ONNX Runtime Web) denemek.
