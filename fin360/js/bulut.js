// Supabase bulut senkronu (telefon + bilgisayar aynı veri).
// Tablo: public.fin360_veri (user_id uuid pk, veri jsonb, guncelleme timestamptz) — kurulum/supabase.sql
const AYAR = "fin360-bulut";
let sb = null, kullanici = null, durumYazi = "Bağlı değil", sonHata = null;
const durumDinle = new Set();
const bildirDurum = () => durumDinle.forEach(f => f());
// Aynı Supabase projesi hugolizm panelinde zaten kuruluysa (aynı site) onun ayarını kullan
export const bulutAyar = () => { for (const k of [AYAR, "hugolizm-bulut"]) { try { const a = JSON.parse(localStorage.getItem(k)); if (a?.url) return a; } catch {} } return {}; };
export const bulutDurum = () => ({ yazi: durumYazi, kullanici, hata: sonHata, bagli: !!kullanici });
export const durumDegisince = f => durumDinle.add(f);

export async function bulutBaslat() {
  const a = bulutAyar();
  if (!a.url || !a.anahtar) { durumYazi = "Bağlı değil"; return null; }
  a.url = adresTemizle(a.url);
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  sb = createClient(a.url, a.anahtar, { auth: { persistSession: true, autoRefreshToken: true } });
  const { data } = await sb.auth.getSession();
  kullanici = data.session?.user || null;
  durumYazi = kullanici ? `Bağlı: ${kullanici.email}` : "Giriş yapılmadı";
  bildirDurum();
  return kullanici;
}
// Adres sonuna yapıştırılan /rest/v1 gibi yolları temizle: sadece https://xxxx.supabase.co kalsın
export function adresTemizle(url) { let u = url.trim(); if (!/^https?:\/\//.test(u)) u = "https://" + u; try { return new URL(u).origin; } catch { return u; } }
export function bulutKaydetAyar(url, anahtar) { localStorage.setItem(AYAR, JSON.stringify({ url: adresTemizle(url), anahtar: anahtar.trim() })); }
export async function girisYap(eposta, sifre) {
  const { data, error } = await sb.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) throw error; kullanici = data.user; durumYazi = `Bağlı: ${kullanici.email}`; bildirDurum(); return kullanici;
}
export async function kayitOl(eposta, sifre) {
  const { error } = await sb.auth.signUp({ email: eposta, password: sifre });
  if (error) throw error;
}
export async function cikisYap() { await sb?.auth.signOut(); kullanici = null; durumYazi = "Giriş yapılmadı"; bildirDurum(); }

// buluttaki veriyi oku: { veri, guncelleme } ya da null
export async function bulutOku() {
  if (!sb || !kullanici) return null;
  const { data, error } = await sb.from("fin360_veri").select("veri, guncelleme").eq("user_id", kullanici.id).maybeSingle();
  if (error) { sonHata = error.message; durumYazi = "Bulut hatası"; bildirDurum(); return null; }
  return data;
}
let zamanlayici = null;
// yereldeki her değişiklikten sonra (1,5 sn bekleyip) buluta yaz
export function bulutaYaz(veri, hemen = false) {
  if (!sb || !kullanici) return;
  clearTimeout(zamanlayici);
  zamanlayici = setTimeout(async () => {
    const { error } = await sb.from("fin360_veri").upsert({ user_id: kullanici.id, veri, guncelleme: new Date().toISOString() });
    if (error) { sonHata = error.message; durumYazi = "Senkron hatası"; } else { sonHata = null; durumYazi = `Senkron ✓ ${new Date().toLocaleTimeString("tr-TR")}`; }
    bildirDurum();
  }, hemen ? 0 : 1500);
}
