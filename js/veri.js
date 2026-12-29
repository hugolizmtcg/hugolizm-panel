// Veri katmanı. Şimdilik cihazda (localStorage); bulut (Supabase) bağlanınca aynı arayüzle çalışacak.
const ANAHTAR = "hugolizm-veri-v1";
const bos = () => ({ kartlar: [], sealed: [], ayar: { konumlar: ["Binder", "Toploader kutusu", "Vitrin", "Grading'de", "Diğer"], kurElle: null }, surum: 1 });

let durum = null;
const dinleyiciler = new Set();

export function yukle() {
  try { durum = JSON.parse(localStorage.getItem(ANAHTAR)) || bos(); } catch { durum = bos(); }
  const b = bos();
  durum.ayar = { ...b.ayar, ...(durum.ayar || {}) };
  durum.kartlar ||= []; durum.sealed ||= []; durum.masterler ||= []; durum.istekler ||= []; durum.vitrin ||= []; durum.magazalar ||= []; durum.ozelUrunler ||= [];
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
function yukle_() { const b = bos(); durum.ayar = { ...b.ayar, ...(durum.ayar || {}) }; durum.kartlar ||= []; durum.sealed ||= []; durum.masterler ||= []; durum.istekler ||= []; durum.vitrin ||= []; durum.magazalar ||= []; durum.ozelUrunler ||= []; }
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const simdi = () => new Date().toISOString();
const sil = (liste, id) => { durum.silinen ||= {}; durum.silinen[id] = simdi(); return durum[liste].filter(x => x.id !== id); };
export function kartEkle(k) { const t = simdi(); durum.kartlar.unshift({ id: yeniId(), olusturma: t, g: t, durum: "elimde", ...k }); kaydet(); }
export function kartGuncelle(id, d) { const k = durum.kartlar.find(x => x.id === id); Object.assign(k, d, { g: simdi() }); kaydet(); }
export function kartSil(id) { durum.kartlar = sil("kartlar", id); kaydet(); }
export function sealedEkle(s) { const t = simdi(); durum.sealed.unshift({ id: yeniId(), olusturma: t, g: t, acilan: 0, satislar: [], ...s }); kaydet(); }
export function sealedGuncelle(id, d) { const s = durum.sealed.find(x => x.id === id); Object.assign(s, d, { g: simdi() }); kaydet(); }
export function sealedSil(id) { durum.sealed = sil("sealed", id); kaydet(); }
// Master setler: { id, grupId, sahip: { urunId: { v: 1|0, t: zaman } } } — kart bazında son değişiklik kazanır
export function masterEkle(grupId) { const t = simdi(); const m = { id: yeniId(), olusturma: t, g: t, grupId, sahip: {} }; durum.masterler.unshift(m); kaydet(); return m; }
export function masterIsaretle(id, urunId, var_) { const m = durum.masterler.find(x => x.id === id); m.sahip ||= {}; m.sahip[urunId] = { v: var_ ? 1 : 0, t: simdi() }; m.g = simdi(); kaydet(); }
export function masterHaric(id, anahtar, cikar) { const m = durum.masterler.find(x => x.id === id); m.haric ||= {}; m.haric[anahtar] = { v: cikar ? 1 : 0, t: simdi() }; m.g = simdi(); kaydet(); }
export function masterSil(id) { durum.masterler = sil("masterler", id); kaydet(); }
// Wishlist (istek listesi): { id, urunId, tip: "kart"|"sealed", varyant, eklemeFiyat (USD), hedef (USD), not }
export function istekEkle(x) { const t = simdi(); durum.istekler.unshift({ id: yeniId(), olusturma: t, g: t, ...x }); kaydet(); }
export function istekGuncelle(id, d) { const x = durum.istekler.find(y => y.id === id); Object.assign(x, d, { g: simdi() }); kaydet(); }
export function istekSil(id) { durum.istekler = sil("istekler", id); kaydet(); }
// Vitrin (dükkan): { id, kayitId?, urunId?, tip: "kart"|"slab"|"sealed", ad, set, foto?, slab?, fiyat, para: "TRY"|"USD", durum: "satista"|"rezerve"|"satildi", not }
export function vitrinEkle(x) { const t = simdi(); const y = { id: yeniId(), olusturma: t, g: t, durum: "satista", ...x }; durum.vitrin.unshift(y); kaydet(); return y; }
export function vitrinGuncelle(id, d) { const x = durum.vitrin.find(y => y.id === id); Object.assign(x, d, { g: simdi() }); kaydet(); }
export function vitrinToplu(l) { const t = simdi(); for (const [id, d] of l) { const x = durum.vitrin.find(y => y.id === id); if (x) Object.assign(x, d, { g: t }); } kaydet(); }
export function vitrinSil(id) { durum.vitrin = sil("vitrin", id); kaydet(); }
// Vitrin mağazaları (ana mağaza "ana" = hugolizm.tcg, listede tutulmaz): { id, ad, aciklama, iletisim }
export function ozelUrunEkle(x) { const t = simdi(); const y = { id: "oz-" + yeniId(), olusturma: t, g: t, ...x }; durum.ozelUrunler.push(y); kaydet(); return y; }
export function ozelUrunGuncelle(id, d) { const x = durum.ozelUrunler.find(y => y.id === id); if (x) { Object.assign(x, d, { g: simdi() }); kaydet(); } }
export function magazaEkle(x) { const t = simdi(); const y = { id: yeniId(), olusturma: t, g: t, ...x }; durum.magazalar.push(y); kaydet(); return y; }
export function magazaGuncelle(id, d) { const x = durum.magazalar.find(y => y.id === id); Object.assign(x, d, { g: simdi() }); kaydet(); }
export function magazaSil(id) { for (const v of durum.vitrin.filter(x => x.magaza === id)) durum.vitrin = sil("vitrin", v.id); durum.magazalar = sil("magazalar", id); kaydet(); }
export function ayarGuncelle(d) { Object.assign(durum.ayar, d); durum.ayarG = simdi(); kaydet(); }

// İki cihazın verisini kayıt kayıt birleştir: her kayıtta en son değişen kazanır, silinenler silinmiş kalır.
// Dönen değer: yerelde değişiklik oldu mu, buluta yazmak gerekiyor mu
export function birlestir(uzak) {
  if (!uzak) return { yerelDegisti: false, yazGerek: true };
  const zaman = x => x.g || x.olusturma || "";
  const sln = { ...(uzak.silinen || {}), ...(durum.silinen || {}) };
  for (const [id, t] of Object.entries(uzak.silinen || {})) if (!durum.silinen?.[id] || durum.silinen[id] < t) sln[id] = t;
  const once = JSON.stringify([durum.kartlar, durum.sealed, durum.ayar, durum.masterler, durum.istekler, durum.vitrin, durum.magazalar, durum.ozelUrunler]);
  const birles = (a, b) => {
    const m = new Map();
    for (const x of [...(b || []), ...(a || [])]) { const v = m.get(x.id); if (!v || zaman(x) > zaman(v)) m.set(x.id, x); }
    return [...m.values()].filter(x => !(sln[x.id] && sln[x.id] >= zaman(x))).sort((x, y) => (y.olusturma || "").localeCompare(x.olusturma || ""));
  };
  durum.kartlar = birles(durum.kartlar, uzak.kartlar); durum.sealed = birles(durum.sealed, uzak.sealed); durum.silinen = sln;
  // master setler: kayıt birleşir, "sahip" işaretleri kart kart en yeni olan kazanır
  const um = new Map((uzak.masterler || []).map(x => [x.id, x]));
  const mb = birles(durum.masterler, uzak.masterler);
  for (const m of mb) {
    const a = (durum.masterler || []).find(x => x.id === m.id), b = um.get(m.id);
    if (a && b) for (const alan of ["sahip", "haric"]) { const sh = { ...(b[alan] || {}) }; for (const [k, v] of Object.entries(a[alan] || {})) if (!sh[k] || (v.t || "") > (sh[k].t || "")) sh[k] = v; m[alan] = sh; }
  }
  durum.masterler = mb;
  durum.istekler = birles(durum.istekler, uzak.istekler);
  durum.vitrin = birles(durum.vitrin, uzak.vitrin);
  durum.magazalar = birles(durum.magazalar, uzak.magazalar).sort((x, y) => (x.olusturma || "").localeCompare(y.olusturma || ""));
  durum.ozelUrunler = birles(durum.ozelUrunler, uzak.ozelUrunler);
  if ((uzak.ayarG || "") > (durum.ayarG || "")) { durum.ayar = { ...durum.ayar, ...uzak.ayar }; durum.ayarG = uzak.ayarG; }
  const sonra = JSON.stringify([durum.kartlar, durum.sealed, durum.ayar, durum.masterler, durum.istekler, durum.vitrin, durum.magazalar, durum.ozelUrunler]);
  const uzakHali = JSON.stringify([birles(uzak.kartlar, []), birles(uzak.sealed, []), uzak.ayar, birles(uzak.masterler, []), birles(uzak.istekler, []), birles(uzak.vitrin, []), birles(uzak.magazalar, []).sort((x, y) => (x.olusturma || "").localeCompare(y.olusturma || "")), birles(uzak.ozelUrunler, [])]);
  localStorage.setItem(ANAHTAR, JSON.stringify(durum));
  return { yerelDegisti: once !== sonra, yazGerek: sonra !== uzakHali || JSON.stringify(uzak.silinen || {}) !== JSON.stringify(sln) };
}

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
