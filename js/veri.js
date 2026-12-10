// Veri katmanı. Şimdilik cihazda (localStorage); bulut (Supabase) bağlanınca aynı arayüzle çalışacak.
const ANAHTAR = "hugolizm-veri-v1";
const bos = () => ({ kartlar: [], sealed: [], ayar: { konumlar: ["Binder", "Toploader kutusu", "Vitrin", "Grading'de", "Diğer"], kurElle: null }, surum: 1 });

let durum = null;
const dinleyiciler = new Set();

export function yukle() {
  try { durum = JSON.parse(localStorage.getItem(ANAHTAR)) || bos(); } catch { durum = bos(); }
  const b = bos();
  durum.ayar = { ...b.ayar, ...(durum.ayar || {}) };
  durum.kartlar ||= []; durum.sealed ||= [];
  return durum;
}
export const veri = () => durum;
function kaydet() {
  durum.guncelleme = new Date().toISOString();
  localStorage.setItem(ANAHTAR, JSON.stringify(durum));
  dinleyiciler.forEach(f => f());
}
export const degisince = f => dinleyiciler.add(f);
// buluttan gelen daha yeni veriyi uygula (tekrar buluta yazmadan)
export function disaridan(yeni) { durum = yeni; yukle_(); localStorage.setItem(ANAHTAR, JSON.stringify(durum)); }
function yukle_() { const b = bos(); durum.ayar = { ...b.ayar, ...(durum.ayar || {}) }; durum.kartlar ||= []; durum.sealed ||= []; }
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function kartEkle(k) { durum.kartlar.unshift({ id: yeniId(), olusturma: new Date().toISOString(), durum: "elimde", ...k }); kaydet(); }
export function kartGuncelle(id, d) { const k = durum.kartlar.find(x => x.id === id); Object.assign(k, d); kaydet(); }
export function kartSil(id) { durum.kartlar = durum.kartlar.filter(x => x.id !== id); kaydet(); }
export function sealedEkle(s) { durum.sealed.unshift({ id: yeniId(), olusturma: new Date().toISOString(), acilan: 0, satislar: [], ...s }); kaydet(); }
export function sealedGuncelle(id, d) { const s = durum.sealed.find(x => x.id === id); Object.assign(s, d); kaydet(); }
export function sealedSil(id) { durum.sealed = durum.sealed.filter(x => x.id !== id); kaydet(); }
export function ayarGuncelle(d) { Object.assign(durum.ayar, d); kaydet(); }

export function yedekIndir() {
  const blob = new Blob([JSON.stringify(durum, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `hugolizm-yedek-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
export async function yedekYukle(dosya) {
  const j = JSON.parse(await dosya.text());
  if (!Array.isArray(j.kartlar) || !Array.isArray(j.sealed)) throw new Error("Geçersiz yedek dosyası");
  durum = j; yukle(); kaydet();
}
