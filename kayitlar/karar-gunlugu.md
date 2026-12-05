# Karar Günlüğü

Her karar: tarih, karar, gerekçe, alternatifler.

---

### 2026-12-06 — Proje DersNabzı'dan ayrı tutulacak
- **Karar:** Yeni bağımsız repo. DersNabzı'ya dokunulmayacak; takip, zaman çizelgesi ve PDF rapor fikirleri kopyalanıp uyarlanacak.
- **Gerekçe:** DersNabzı tamamlanmış ve ticarileşme aşamasında; iki ürünün gereksinimleri (tek vardiyacı, IR, tepe açısı, alarm) farklı.

### 2026-12-06 — Tüm işleme cihaz içinde
- **Karar:** Görüntü gemiden dışarı çıkmayacak, offline çalışacak.
- **Gerekçe:** Gemide internet kısıtlı; mahremiyet.

### 2026-12-06 — Uyuklama tespiti göz takibine dayanmayacak (ön karar)
- **Karar:** Hareketsizlik + duruş + (mümkünse) baş pozisyonu birleşimi.
- **Gerekçe:** Tepe açısı, IR ve düşük çözünürlük göz kapağı analizini güvenilmez kılar.
- **Doğrulama:** Örnek videolar gelince test edilecek.

### 2026-12-06 — Vardiyacı, konsol bölgesindeki kişi olarak tanımlanacak
- **Karar:** Kurulumda çizilen bölge (ROI) içindeki takip edilen kişi vardiyacı sayılır. Duruş sınıflarına "EĞİLMİŞ/DİĞER" eklendi.
- **Gerekçe:** İlk örnek videoda kadrajda ikinci kişi var ve vardiyacı bir ara eğilip çömeliyor.
- **Ek:** Kamera eğik açılı çıktı; pose (iskelet) tabanlı duruş tespiti birincil yöntem.

### 2026-12-06 — Önce tarayıcıda çalışan test paneli
- **Karar:** İşlem hattı önce MediaPipe Pose ile tarayıcıda çalışan bir test paneli olarak yazıldı ve GitHub Pages'te yayınlandı.
- **Gerekçe:** Kaptan ve kullanıcı kurulum yapmadan, kendi kayıtlarıyla deneyebilir. Görüntü cihazdan çıkmaz. DersNabzı'da aynı yöntem işe yaradı.
- **Alternatif:** Doğrudan Python + RTSP. Gerçek kayıt ve kamera bilgisi gelmeden erken bulundu.

### 2026-12-06 — Repo herkese açık
- **Karar:** Ücretsiz planda Pages yalnızca açık repolarda çalıştığı için repo herkese açık yapıldı (kullanıcı onayıyla).
- **Koşul:** Hiçbir görüntü veya kişisel veri repoya girmez (`.gitignore`).

### 2026-12-06 — Analiz çekirdeği tarayıcıdan bağımsız
- **Karar:** Takip, duruş, dikkat ve kayıt mantığı `web/js/core/` altında saf JS. Node ile test ediliyor.
- **Gerekçe:** Eşik ve kural değişiklikleri arayüz olmadan doğrulanabilir. İleride kalıcı sürümde aynı davranış referans alınır.

### 2026-12-06 — Kişi tespit edilemediğinde sayaç durmaz
- **Karar:** Vardiyacı birkaç kare tespit edilemezse "mevcut" sayılmaya devam eder ve hareketsizlik sayacı işler. "Görünmüyor" ancak 2,5 sn kesintisiz sürerse kesinleşir.
- **Gerekçe:** Uyuklayan kişinin iskeleti daha zor tespit edilir. Tek karelik kaçırma sayacı sıfırlamamalı.

### 2026-12-06 — Varsayılan model MoveNet + IR kontrast
- **Karar:** Varsayılan iskelet modeli MoveNet MultiPose, IR kontrast iyileştirmesi varsayılan olarak açık. MediaPipe Pose seçenek olarak kalıyor.
- **Gerekçe:** Örnek videoda MediaPipe kişiyi yüzden bulduğu için yukarıdan/arkadan bakan kamerada zayıf kaldı ve iskeleti ters kurdu (duruş hep "eğilmiş"). Kontrast iki modelde de tespiti belirgin artırdı. Ölçüm tablosu: `docs/ornek-video-analizi.md`.
- **Çekince:** Ölçüm, telefonla monitörden çekilmiş videoyla yapıldı. NVR kaydıyla tekrarlanacak.

### 2026-12-06 — Yeni kişi 3 görülmeden vardiyacı sayılmaz
- **Karar:** Takipteki yeni bir iz en az 3 analizde görülmeden vardiyacı adayı olmaz.
- **Gerekçe:** Boş sahnede modeller zaman zaman tek karelik hayalet kişiler üretiyor.
