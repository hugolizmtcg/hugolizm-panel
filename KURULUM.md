# hugolizm.tcg Panel — Kurulum

Uygulama: kart + kapalı ürün takibi, resimli arama, TCGplayer fiyatı, USD/TL, sesle giriş.
Veriler cihazda saklanır; Supabase bağlanınca telefon ve bilgisayar senkron olur.

## 1) GitHub (uygulamayı yayınlamak + her gün otomatik fiyat güncellemesi)
1. github.com'da ücretsiz hesap aç.
2. Johnny'ye "GitHub hesabını açtım, kullanıcı adım: ..." de. Depoyu (repository) oluşturup dosyaları yükleme adımlarını birlikte yapacağız.
3. Depo ayarlarında **Pages** açılınca uygulama şu adreste yayında olur: `https://KULLANICIADI.github.io/hugolizm-panel/`
4. Fiyatlar her gün 06:30'da otomatik güncellenir (Actions → "Fiyatları güncelle").

## 2) Supabase (bulut veritabanı)
1. supabase.com'da ücretsiz hesap aç → **New project** (bölge: Frankfurt/Avrupa).
2. Sol menü **SQL Editor** → `kurulum/supabase.sql` içeriğini yapıştır → **Run**.
3. **Project Settings → API**: "Project URL" ve "anon public" anahtarını kopyala.
4. Uygulamada **Ayarlar → Bulut senkronu**: adresi ve anahtarı yapıştır → **Bağla**.
5. E-posta + şifre ile **Hesap oluştur**, gelen onay e-postasındaki bağlantıya tıkla, sonra **Giriş yap**.
6. Telefonda da aynı e-posta/şifreyle giriş yap → veriler senkron.

## 3) Telefona uygulama gibi ekle
- **iPhone (Safari):** adresi aç → Paylaş → **Ana Ekrana Ekle**.
- **Android (Chrome):** adresi aç → ⋮ → **Uygulamayı yükle**.

## Notlar
- Fiyat kaynağı: TCGplayer piyasa fiyatı (TCGCSV). Her kartta "PriceCharting'de aç" butonu var.
  PriceCharting aboneliği alınırsa API anahtarıyla fiyatlar oradan da çekilebilir.
- Yedek: Ayarlar → Yedek indir (JSON). Bulut olsa bile ara sıra yedek almak iyi olur.
