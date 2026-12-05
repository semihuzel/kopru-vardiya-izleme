# DersNabzı'dan Uyarlama Planı

Kural: **DersNabzı reposunda hiçbir değişiklik yapılmaz.** Gerekli parçalar buraya kopyalanıp bu projeye göre değiştirilir; iki proje arasında ortak bağımlılık kurulmaz.

| DersNabzı parçası | Burada karşılığı | Gerekli değişiklik |
|---|---|---|
| Kişi takibi | `app/detect/` | Çok kişiden tek vardiyacı odağına; tepe açısı ve IR görüntü için yeniden test; kişi kadrajdan çıkınca "YOK" durumu |
| Zaman çizelgesi | `app/report/` + `app/ui/` | İlgi/kafa karışıklığı eksenleri yerine: ayakta / oturuyor / yok / hareketsiz / alarm bantları; 4–12 saatlik vardiya ölçeği |
| PDF rapor | `app/report/` | Ders özeti yerine vardiya özeti: toplam oturma-ayakta süreleri, en uzun hareketsizlik, alarm sayısı ve saatleri, kaptan imza alanı |
| Cihaz içi işleme | Tüm hat | Aynen korunur; gemide internete bağımlı olunmaz |

Kullanılmayacaklar: duygu/ifade analizi, yüze dayalı ilgi skoru.
