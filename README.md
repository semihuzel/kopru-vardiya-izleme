# Köprüüstü Vardiya İzleme

Gemi köprüüstündeki CCTV kamerasından vardiya zabitinin **oturma / ayakta durma sürelerini** kaydeden ve **uyuklama / hareketsizlik** durumunu tespit edip uyaran sistem.

> DersNabzı'dan ayrı, bağımsız bir projedir. DersNabzı koduna dokunulmaz; yalnızca kişi takibi, zaman çizelgesi ve rapor fikirleri buraya **uyarlanarak** taşınır.

**Canlı test paneli:** https://semihuzel.github.io/kopru-vardiya-izleme/

## Durum

**Aşama 1: tarayıcıda çalışan test paneli.** Kaptandan doğrudan NVR kayıtları gelince eşikler ve duruş tespiti gerçek görüntüyle ayarlanacak. Ayrıntılar: [kayitlar/ilerleme.md](kayitlar/ilerleme.md).

## Test paneli ne yapıyor?

Her şey tarayıcıda, kullanıcının bilgisayarında çalışır. Görüntü hiçbir sunucuya gönderilmez, kaydedilmez.

| Adım | Nasıl |
|---|---|
| Görüntü kaynağı | Video dosyası (NVR'dan dışa aktarılmış), bilgisayara bağlı kamera ya da **ekran paylaşımı** (Hikvision istemcisi veya NVR web arayüzü açıkken) |
| Kişi tespiti | Varsayılan **MoveNet MultiPose** (kişiyi tüm vücuttan bulur, yukarıdan bakan kamerada daha tutarlı). Seçenek olarak MediaPipe Pose. Varsayılan olarak IR kontrast iyileştirmesi açık. Karşılaştırma: [docs/ornek-video-analizi.md](docs/ornek-video-analizi.md) |
| Vardiyacı | Kurulumda çizilen **vardiya bölgesindeki** kişi. Bölge dışındakiler (gözcü, geçen biri) sayılmaz. Yeni bir kişi en az 3 analizde görülmeden seçilmez (tek karelik yanlış tespitlere karşı). Kişiye oturum boyunca sabit numara verilir, kimlik tanıma yapılmaz |
| Yakınlaştırma | Vardiya bölgesi çizilince model yalnızca o bölgeyi büyüterek işler. Düşük çözünürlüklü kamerada doğruluğu artırır |
| Duruş | Ayakta / Oturuyor / Eğilmiş-diğer / Görünmüyor. Varsayılan olarak kalça-diz açıları ve gövde eğimiyle karar verilir. **Kalibrasyon** (birkaç saniyelik "şu an oturuyor / ayakta" örneği) ile kamera açısına göre öğretilebilir |
| Hareketsizlik | Kişinin kutusundaki piksel değişimi + iskeletin 1 saniyelik yer değiştirmesi. Tüm karedeki ortak değişim (sarsıntı, IR geçişi, pozlama) çıkarılır |
| Baş eğilmesi | Burnun omuz hattına göre, kişinin kendi olağan baş konumundan sapması (yalnız hareketsizken sayılır) |
| Uyarılar | Dikkat → Alarm → Kaptan çağrısı. Ayakta duran için süreler ×2. Bölge uzun süre boşsa ayrıca uyarır. **Onayla** düğmesi sayaçları sıfırlar (BNWAS mantığı) |
| Kayıt | Duruş süreleri, saniyelik zaman çizelgesi, olay kaydı. Yazdırılabilir vardiya raporu (PDF) ve CSV dışa aktarma |

Varsayılan eşikler: hareketsizlik 45 sn dikkat, 90 sn alarm, alarmdan 60 sn sonra kaptan çağrısı. Baş eğikliği 20 / 40 sn. Bölge boş 120 sn. Hepsi panelden değiştirilebilir ve tarayıcıda saklanır.

## Panelle test etme

1. Siteyi Chrome veya Edge'de aç. İlk açılışta model bir kez indirilir (birkaç MB, 10–30 sn).
2. **Video dosyası aç** ile NVR kaydını seç. Hızı 4× veya 8× yaparak uzun kayıtları kısa sürede taratabilirsin.
3. **Vardiya bölgesi çiz**: konsolun ve koltuğun çevresine tıkla, çift tıklayarak bitir.
4. Bacaklar konsol arkasında kalıyorsa **Koltuk bölgesi çiz**.
5. Kişi otururken **Kalibrasyon → Oturuyor**, ayaktayken **Ayakta** düğmesine birkaç kez bas.
6. Sonuçları zaman çizelgesinden ve **Teşhis** bölümünden izle. **Raporu aç** ile PDF al.

## Klasör yapısı

```
web/                    test paneli (GitHub Pages'te yayınlanır)
├── index.html
├── css/app.css
└── js/
    ├── app.js          kaynaklar, analiz döngüsü, çizim, panel
    ├── poz.js          iskelet modelleri (MoveNet, MediaPipe) yükleme ve çalıştırma
    ├── cizelge.js      zaman çizelgesi (ekran ve rapor)
    ├── rapor.js        yazdırılabilir vardiya raporu
    ├── ses.js          kademeli sesli alarm
    └── core/           tarayıcıdan bağımsız analiz çekirdeği (node ile test edilir)
        ├── geometri.js
        ├── takip.js    kişi takibi, vardiyacı seçimi
        ├── durus.js    duruş sınıflama, kalibrasyon, yumuşatma
        ├── dikkat.js   hareketsizlik, baş eğilmesi, uyarı seviyeleri
        ├── hareket.js  piksel hareketi
        └── kayit.js    oturum kaydı, özet, CSV
tests/                  çekirdek birim testleri
docs/                   mimari, uyarlama planı, açık sorular, video analizleri
kayitlar/               karar günlüğü ve ilerleme kaydı
```

## Geliştirme

```bash
npm test                         # çekirdek testleri (Node 20+)
python3 -m http.server -d web    # yerelde http://localhost:8000
```

`main` dalına her gönderimde GitHub Actions önce testleri çalıştırır, geçerse siteyi yayınlar.

## Bilinen sınırlamalar

- **Kişi hiç tespit edilemezse** (ör. başını konsola koyup tamamen kapanmışsa) sistem 2,5 sn sonra "görünmüyor" der ve hareketsizlik alarmı yerine 120 sn'lik "bölge boş" uyarısı devreye girer. Gerçek kayıtlarla ölçülüp gerekirse ayrı bir kural eklenecek.
- Bu kamera açısı hazır iskelet modelleri için zor: örnek videoda en iyi ayarla bile kişi karelerin ancak %55–76'sında bulundu. Gerçek NVR kaydıyla yeniden ölçülecek. Yetersiz kalırsa daha güçlü bir modele geçilecek.
- Eğik açılı kamerada kural tabanlı duruş tespiti yanılabilir. Kalibrasyon önerilir.
- Elde tutulan telefonla monitörden çekilmiş video gerçek kamera görüntüsünü yansıtmaz. Test için NVR'dan doğrudan dışa aktarılmış kayıt gerekir.
- H.265 (HEVC) kodlu kayıtlar bazı tarayıcılarda açılmaz. Bu durumda NVR'dan H.264 olarak dışa aktarmak ya da dönüştürmek gerekir.
- Canlı izlemede sekme açık kalmalıdır. Arka planda analiz yavaşlar.

## Belgeler

- [docs/mimari.md](docs/mimari.md): mimari ve işlem hattı
- [docs/dersnabzi-uyarlama.md](docs/dersnabzi-uyarlama.md): DersNabzı'dan neyin, nasıl uyarlandığı
- [docs/acik-sorular.md](docs/acik-sorular.md): kaptandan öğrenilmesi gerekenler
- [docs/ornek-video-analizi.md](docs/ornek-video-analizi.md): ilk örnek videonun analizi
- [kayitlar/karar-gunlugu.md](kayitlar/karar-gunlugu.md): alınan kararlar
- [kayitlar/ilerleme.md](kayitlar/ilerleme.md): tarih sırasıyla çalışma kaydı

## Önemli not

Bu sistem, SOLAS gereği köprüüstünde bulunması zorunlu olan BNWAS (Köprüüstü Seyir Vardiyası Alarm Sistemi) yerine geçmez; onu **tamamlayan** bir izleme ve raporlama aracıdır. Mürettebat izleme konusunda bilgilendirilmeli ve onayı alınmalıdır.
