# AI Sprite Studio

**AI Sprite Studio**, Gemini API ile 2D sprite sheet üretmek, PNG çıktıları işlemek, animasyon karelerini önizlemek ve sonuçları ZIP arşivi olarak dışa aktarmak için hazırlanmış yerel çalışan bir web uygulamasıdır.

Uygulama; tek tek promptlarla çalışmayı, Markdown/TXT dosyalarından prompt listesi içe aktarmayı, sırayla toplu üretimi ve eldeki görselleri ZIP paketine dönüştürmeyi destekler.

## Ekran Görüntüleri

### 1. Sprite üretim stüdyosu

![Sprite üretim stüdyosu](docs/screenshots/01-studio.webp)

- Sol panelde içe aktarılan varlıklar ve bunlara ait animasyon sayfaları listelenir.
- Orta alanda seçilen sprite sheet'in animasyon önizlemesi, kare seçimi ve sprite sheet görüntüsü bulunur.
- Önizleme duraklatılabilir; animasyon hızı ayarlanabilir.
- Sağ panelden Gemini görsel modeli seçilir ve seçili sayfa için üretim başlatılır.
- Arka planın alfa kanalıyla şeffaflaştırılması ve karelerin hedef ölçüye normalize edilmesi seçenekleri bulunur.
- Var olan PNG/JPG yüklenebilir ve yeniden işlenebilir.
- Sayfa promptu görüntülenebilir; ortak stil ile birleştirilmiş prompt önizlemesi açılabilir.

### 2. Ortak stil ve prompt kataloğu

![Ortak stil ve prompt kataloğu](docs/screenshots/02-common-style-and-prompt-catalog.webp)

- Ortak stil promptu, listedeki sayfaların promptlarının başına eklenebilir.
- Ortak stil alanı isteğe bağlıdır; boş bırakılabilir.
- Yüklenen varlık tanımları kod, ad, prompt açıklaması ve sayfa bilgisiyle tablo halinde görüntülenir.
- Birleştirilmiş prompt paketi TXT olarak dışa aktarılabilir.

### 3. Toplu üretim ve ZIP paketi

![Toplu üretim ve ZIP paketi](docs/screenshots/03-batch-generation-and-zip.webp)

- Bekleyen sayfalar Gemini API ile sırayla üretilebilir.
- Listedeki tüm sayfalar yeniden üretilebilir.
- Hazır PNG/JPG sprite dosyaları topluca yüklenebilir.
- ZIP içinde varlık klasörlerine göre dizin oluşturma seçeneği vardır.
- ZIP arşivine `prompts-manifest.json` eklenebilir.
- Hazır görseller tek bir ZIP arşivi olarak indirilebilir.

### 4. Markdown veya tekil prompt içe aktarma

![Markdown ve tekil prompt içe aktarma](docs/screenshots/04-markdown-and-single-prompt-import.webp)

- `.md` veya `.txt` dosyası sürükle-bırak ile içe aktarılabilir.
- Markdown içeriği metin alanına yapıştırılabilir.
- Tablo, başlık, madde listesi veya şablon + tablo biçimleri desteklenir.
- Tekil varlık/prompt ekleme sekmesi de bulunur.
- Algılanan varlıklar mevcut listeye eklenebilir veya yeni liste olarak yüklenebilir.
- İçe aktarma ekranından üretim akışı başlatılabilir.

## Özellikler

- Gemini API ile sprite sheet görsel üretimi.
- Birden fazla görsel modeli arasından seçim.
- Markdown/TXT prompt listesi içe aktarma ve prompt ayrıştırma.
- Tekil varlık ve prompt ekleme.
- Ortak stil promptu.
- Şeffaf PNG işleme (alfa kanalı).
- Sprite karelerini hedef boyuta hizalama/normalize etme.
- Animasyon önizlemesi ve hız kontrolü.
- Tekli PNG indirme.
- Toplu ve sıralı üretim.
- Toplu görsel yükleme ve ZIP dışa aktarma.
- İsteğe bağlı klasörleme ve prompt manifest'i.

## Gereksinimler

- Node.js **22.12 veya üzeri**
- Gemini API anahtarı
- Seçilen görsel model için etkin Gemini API faturalandırması ve yeterli kota

## Kurulum

1. Depoyu klonlayın:

   ```bash
   git clone https://github.com/Shedy1987/AI-Sprite-Studio.git
   cd AI-Sprite-Studio
   ```

2. Bağımlılıkları yükleyin:

   ```bash
   npm install
   ```

3. Proje kökünde `.env` dosyası oluşturun. `.env.example` dosyasını kopyalayıp `GEMINI_API_KEY` değerini girin:

   ```env
   GEMINI_API_KEY=your_gemini_api_key
   APP_PORT=3000
   ```

4. Geliştirme sunucusunu başlatın:

   ```bash
   npm run dev
   ```

5. Tarayıcıda `http://localhost:3000` adresini açın.

## Kullanılabilir Komutlar

```bash
npm run dev      # Yerel geliştirme sunucusu
npm run build    # Üretim derlemesi
npm run preview  # Üretim derlemesini önizleme
npm run lint     # TypeScript kontrolü
```

## API Anahtarı ve Güvenlik

- Gerçek API anahtarınızı yalnızca yerel `.env` dosyasında saklayın.
- `.env` dosyası Git tarafından yok sayılır; depoya eklenmemelidir.
- `.env.example` yalnızca boş/örnek değişkenleri içerir.
- API anahtarı tarayıcı tarafındaki kaynak koda gömülmez; istekler yerel Express sunucusu üzerinden Gemini API'ye iletilir.
- API anahtarınızı ekran görüntülerinde, issue'larda veya herkese açık mesajlarda paylaşmayın.

## Depo İçeriği

Bu depoda uygulamanın kaynak kodu, kurulum dokümantasyonu ve arayüzü anlatan dokümantasyon ekran görüntüleri bulunur. Orijinal paketteki uygulama asset klasörleri, örnek medya dosyaları, geçici AI Studio çıktıları ve proje-özel prompt/asset paketleri dağıtım dışında bırakılmıştır. Kendi prompt listenizi uygulama içinden Markdown veya TXT olarak içe aktarabilirsiniz.

## Lisans

Bu depodaki özgün uygulama kaynak kodu MIT Lisansı kapsamında sunulur. Ayrıntılar için [LICENSE](./LICENSE) dosyasına bakın.

- MIT lisansı, bu projeye ait özgün kaynak kod ve proje dokümantasyonu için geçerlidir.
- Üçüncü taraf paketler kendi lisansları altında dağıtılır; ilgili bildirimlere ve lisans koşullarına uyun.
- Gemini API kullanımı, API anahtarları, ücretler ve Google hizmet koşulları bu depodan bağımsızdır.
- Kullanıcıların içe aktardığı veya uygulamayla oluşturduğu görseller ve prompt içerikleri, aksi ayrıca belirtilmedikçe bu yazılım lisansının kapsamına girmez.
