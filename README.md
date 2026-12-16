# Giydir.com V14 — AI entegrasyonu ve yükleme sınırı düzeltmeleri

Mobil uyumlu sanal kıyafet deneme MVP'si. Bu ZIP **yayında olan bir site değildir**; Git deposuna aktarılıp bir Node.js sunucusunda yayınlanması ve AI sağlayıcısının yetkili bir yetişkin tarafından yapılandırılması gerekir.

## V14'te yapılanlar

- FASHN Agent Images asenkron API akışı kullanılır.
- İstek `POST /v1/agent/images/run`, durum kontrolü `GET /v1/agent/status/{id}` üzerinden yapılır.
- Sonuç `predictions[].results[]` içinden alınır; 1K çözünürlük istenir.
- Agent API deneysel aşamadadır; sağlayıcı davranışı ve fiyatları değişebilir. Her başarılı görsel kredi tüketebilir.

## Önceki sürümden devralınan özellikler

- Mobil uyumlu arayüz ve yüklenebilir PWA kabuğu (ana ekrana eklenebilir).
- Kişisel kıyafet kataloğu: IndexedDB ile bu cihazın tarayıcısında saklama.
- Katalog JSON yedekleme ve geri yükleme.
- Mağaza adı ve HTTPS ürün bağlantısı ekleme (manuel; otomatik mağaza API'si değildir).
- AI isteğini başlatıp sonucu ayrı uç noktadan izleme. Uzun AI işlemi tek bir sunucu isteğini açık tutmaz.
- Sunucu sağlık kontrolü, istek sınırlandırma ve dosya imzası/MIME kontrolü. Görsel başına 7 MB yükleme sınırı, base64 dönüşümünden sonra sağlayıcının 10 MB sınırının altında kalmak için seçilmiştir.
- Sonucu görüntüleme ve telefona kaydetme.
- Gizlilik/kullanım bilgilendirme sayfası.
- Yalnızca yetişkin ve kullanım izni bulunan fotoğraflarla deneme için onay kutusu.

## Çalışan özellikler ve sınırlar

- AI anahtarı tanımlanmadan arayüz ve cihazdaki katalog kullanılabilir; AI denemesi yapılamaz.
- FASHN entegrasyonu Agent Images API'sini kullanır. Agent API deneysel aşamadadır. Her işlem ücret/kredi tüketebilir; 1K çözünürlük varsayılan olarak seçilir. Yayından önce sağlayıcının güncel fiyatı, veri koşulları ve moderasyon kuralları kontrol edilmelidir.
- Agent Images çıktısı `return_base64: true` ile istenir; sağlayıcı dokümanına göre base64 çıktı tamamlanma sonrası 60 dakika kullanılabilir. Harici sağlayıcının güncel koşulları esas alınmalıdır.
- Üst giyim, alt giyim ve tek parça kıyafetler desteklenir. Ceket üst giyim olarak eşlenir. Ayakkabı katalogda saklanabilir ancak AI denemesi bu sürümde desteklenmez.
- “Tam boy / belden yukarı” seçimi sonuç ekranında bilgi olarak gösterilir; mevcut sağlayıcı isteğine ayrı bir model parametresi olarak gönderilmez.
- Trendyol, Hepsiburada veya diğer mağazalarla otomatik ürün/API entegrasyonu yoktur. Ürünler, izinli ürün görselleri ve bağlantılar elle eklenir.
- Katalog yalnızca o tarayıcı/cihazdadır. Tarayıcı verisi silinirse kaybolabilir; JSON yedeği alın.
- PWA kabuğu çevrimdışı açılabilir; AI uç noktaları internet ve sunucu gerektirir. API yanıtları service worker tarafından önbelleğe alınmaz.
- Render ücretsiz hizmeti uykuya geçebilir; ticari/üretim kullanımı için uygunluk, maliyet ve servis seviyesi ayrıca değerlendirilmelidir.
- Bu sürümde IP bazlı istek sınırı vardır ancak kullanıcı hesabı, günlük harcama kotası, ödeme/abonelik veya gelişmiş kötüye kullanım takibi yoktur. Ücretli AI anahtarını herkese açık kullanıma açmadan önce bunlar eklenmelidir.

## Gizlilik ve fotoğraf kullanımı

- Bu MVP'ye yalnızca fotoğrafını kullanma izni bulunan yetişkin kişilerin fotoğrafları yüklenmelidir. Reşit olmayan kişilerin fotoğraflarını yüklemeyin.
- AI denemesi başlatıldığında kişi ve kıyafet görselleri sunucu belleğinde işlenir ve yapılandırılmış harici AI sağlayıcısına gönderilir. Uygulama sunucusu bunları kalıcı diske yazmaz; harici sağlayıcının veri işleme/saklama koşulları ayrıca geçerlidir.
- Katalog yedekleri ürün görselleri içerebilir; güvenli ve özel tutulmalıdır.
- `FASHN_API_KEY` hiçbir zaman HTML/JavaScript içine veya herkese açık Git deposuna konmamalıdır.
- `public/privacy.html` ilk bilgilendirme taslağıdır. Gerçek işletmeci, iletişim, saklama, hukuki dayanak ve kullanıcı hakları bilgileri yayından önce yetkili yetişkin ve hukuk danışmanı tarafından tamamlanmalıdır.

## Sağlayıcı dokümantasyonu

- [FASHN Agent Images API referansı](https://docs.fashn.ai/api-reference/agent-images)
- [FASHN Agent API hızlı başlangıç](https://docs.fashn.ai/getting-started/agent-quickstart)

## Yerel çalıştırma

Gereksinim: Node.js 20 veya üzeri.

```bash
cd server
npm install
cp .env.example .env
# FASHN_API_KEY yalnızca yetkili proje yöneticisi tarafından .env içine eklenir
npm run check
npm start
```

Ardından `http://localhost:3000` açılır. Sağlık kontrolü: `http://localhost:3000/api/health`.

## Render ile yayınlama

1. `giydircom_v12` klasörünün tamamını bir Git deposuna aktarın. `.env`, API anahtarı ve kullanıcı fotoğraflarını depoya eklemeyin.
2. Render'da **New → Blueprint** seçip Git deposunu bağlayın. `render.yaml` servis tanımını içerir.
3. Yetkili proje yöneticisi, Render Environment bölümünde `FASHN_API_KEY` değerini gizli ortam değişkeni olarak tanımlar.
4. Yayın sonrası `https://SİTE-ADRESİ/api/health` açılır. `ok: true` beklenir. `aiConfigured: false` ise AI anahtarı tanımlı değildir.
5. Gerçek kullanım öncesinde güncel AI sağlayıcı API'siyle uçtan uca test, gizlilik/hukuk incelemesi, fiyatlandırma ve kötüye kullanım önlemleri tamamlanmalıdır.

Hesap açma, sağlayıcı koşullarını inceleme, ücret/kredi satın alma, alan adı ve gizli API anahtarı işlemleri ebeveyn/yasal yetişkin veya yetkili proje yöneticisi tarafından yürütülmelidir.

## Kontrol komutu

`server` klasöründe `npm run check` komutu sunucu ve tarayıcı JavaScript sözdizimini, temel HTML öğelerini ve PWA dosyalarını kontrol eder.

## Yayın kontrol listesi

- [ ] Yetkili yetişkin proje sahibi ve alan adı belirledi.
- [ ] Güncel AI API sürümü, maliyeti ve veri koşulları doğrulandı.
- [ ] Sunucu anahtarı gizli ortam değişkeni olarak eklendi.
- [ ] Ücretli AI kullanımından önce hesap/kimlik doğrulama, günlük kota ve kötüye kullanım korumaları eklendi.
- [ ] Gizlilik metni işletmeci bilgileriyle tamamlandı.
- [ ] Yalnızca izinli yetişkin test görselleriyle test edildi.
- [ ] Telefon ve masaüstünde yükleme, deneme, hata ve yedek geri yükleme testleri yapıldı.
- [ ] Yedekleme, silme, destek/iletişim ve kötüye kullanım süreçleri belirlendi.
