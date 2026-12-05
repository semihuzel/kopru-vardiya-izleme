# Köprüüstü Vardiya İzleme

Gemi köprüüstündeki CCTV kamerasından vardiya zabitinin **oturma / ayakta durma sürelerini** kaydeden ve **uyuklama / hareketsizlik** durumunu tespit edip uyaran sistem.

> DersNabzı'dan ayrı, bağımsız bir projedir. DersNabzı koduna dokunulmaz; yalnızca kişi takibi, zaman çizelgesi ve PDF rapor fikirleri buraya **uyarlanarak** taşınır.

## Durum

**Aşama 0 — Keşif ve mimari.** Henüz kod yok. Mimari onaylanmadan geliştirmeye başlanmayacak.

## Saha koşulları

| Koşul | Etkisi |
|---|---|
| Kamera yukarıdan bakıyor (tepe açısı) | Yüz/göz kapağı analizi büyük ihtimalle mümkün değil; duruş ve hareket üzerinden çalışılacak |
| Gece IR modu (gri tonlama) | Renk bilgisi yok; modeller IR görüntüyle test edilmeli |
| Düşük çözünürlük | Ayrıntılı iskelet noktaları zayıf olabilir; bölge ve siluet tabanlı yöntemler yedek olarak tutulacak |
| Gemide internet kısıtlı/olmayabilir | Tüm işleme cihaz içinde (offline) |

## Belgeler

- [docs/mimari.md](docs/mimari.md) — önerilen klasör/modül mimarisi ve işlem hattı
- [docs/dersnabzi-uyarlama.md](docs/dersnabzi-uyarlama.md) — DersNabzı'dan neyin, nasıl uyarlanacağı
- [docs/acik-sorular.md](docs/acik-sorular.md) — kaptandan öğrenilmesi gerekenler
- [kayitlar/karar-gunlugu.md](kayitlar/karar-gunlugu.md) — alınan kararlar
- [kayitlar/ilerleme.md](kayitlar/ilerleme.md) — tarih sırasıyla çalışma kaydı

## Önemli not

Bu sistem, SOLAS gereği köprüüstünde bulunması zorunlu olan BNWAS (Köprüüstü Seyir Vardiyası Alarm Sistemi) yerine geçmez; onu **tamamlayan** bir izleme ve raporlama aracıdır.
