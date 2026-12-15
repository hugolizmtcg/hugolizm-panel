// FIN360 veri katmanı: cihazda (localStorage) + bulut (Supabase) birleştirme.
// İşlem: { id, tur: "gider"|"gelir"|"kart_odeme", tarih "YYYY-MM-DD", aciklama, tutar, para, kur, kategori, yontem, hesap, karsi, not, olusturma, g }
const ANAHTAR = "fin360-veri-v1";
export const GIDER_KAT = ["Market", "Yemek", "Kafe / Yeme-İçme", "Gıda / Fırın", "Ulaşım", "Kira", "Aidat", "Konut ve faturalar", "Aile", "Çocuk", "Sağlık", "Kişisel bakım",
  "Alışveriş", "Keyfi / eğlence", "Sosyal Yaşam / Kafe", "Tekel / Alkol & Abur cubur", "HUGOLİZM.TCG", "İş giderleri", "Finansal / borç", "Eğitim", "Seyahat", "Evcil hayvan", "Diğer"];
export const GELIR_KAT = ["Maaş", "İşletme geliri", "Danışmanlık", "HUGOLİZM.TCG satışları", "Pokémon kart satışları", "Yatırım geliri", "İade / geri ödeme", "Diğer gelir"];
export const YONTEMLER = ["Kredi kartı", "Banka kartı", "Nakit", "Havale / EFT", "Diğer"];
const LISTELER = ["islemler", "hesaplar", "butceler", "duzenli"];
const bos = () => ({ fin360: 1, islemler: [], hesaplar: [], butceler: [], duzenli: [], kategoriler: { gider: [...GIDER_KAT], gelir: [...GELIR_KAT] }, ayar: {} });

let durum = null;
const dinleyiciler = new Set();
const tamamla = () => { const b = bos(); for (const l of LISTELER) durum[l] ||= []; durum.kategoriler ||= b.kategoriler; durum.ayar ||= {}; durum.silinen ||= {}; };
export function yukle() { try { durum = JSON.parse(localStorage.getItem(ANAHTAR)) || bos(); } catch { durum = bos(); } tamamla(); return durum; }
export const veri = () => durum;
function kaydet() { durum.guncelleme = simdi(); localStorage.setItem(ANAHTAR, JSON.stringify(durum)); dinleyiciler.forEach(f => f()); }
export const degisince = f => dinleyiciler.add(f);
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const simdi = () => new Date().toISOString();

// Genel ekle / güncelle / sil (liste: islemler, hesaplar, butceler, duzenli)
export function ekle(liste, x) { const t = simdi(); const k = { id: yeniId(), olusturma: t, g: t, ...x }; durum[liste].unshift(k); kaydet(); return k; }
export function guncelle(liste, id, d) { const x = durum[liste].find(y => y.id === id); if (!x) return; Object.assign(x, d, { g: simdi() }); kaydet(); }
export function sil(liste, id) { durum.silinen[id] = simdi(); durum[liste] = durum[liste].filter(x => x.id !== id); kaydet(); }
export function ayarGuncelle(d) { Object.assign(durum.ayar, d); durum.ayarG = simdi(); kaydet(); }
export function kategoriEkle(tur, ad) { const l = durum.kategoriler[tur]; if (ad && !l.includes(ad)) { l.push(ad); durum.ayarG = simdi(); kaydet(); } }

// İki cihazın verisini kayıt kayıt birleştir: en son değişen kazanır, silinen silinmiş kalır
export function birlestir(uzak) {
  if (!uzak) return { yerelDegisti: false, yazGerek: true };
  const zaman = x => x.g || x.olusturma || "";
  const sln = { ...durum.silinen };
  for (const [id, t] of Object.entries(uzak.silinen || {})) if (!sln[id] || sln[id] < t) sln[id] = t;
  const ozet = d => JSON.stringify([...LISTELER.map(l => (d[l] || []).map(x => x.id + zaman(x)).sort()), d.kategoriler, d.ayar]);
  const once = ozet(durum);
  for (const l of LISTELER) {
    const m = new Map();
    for (const x of [...(uzak[l] || []), ...durum[l]]) { const v = m.get(x.id); if (!v || zaman(x) > zaman(v)) m.set(x.id, x); }
    durum[l] = [...m.values()].filter(x => !(sln[x.id] && sln[x.id] >= zaman(x)));
  }
  durum.silinen = sln;
  if ((uzak.ayarG || "") > (durum.ayarG || "")) { durum.ayar = { ...durum.ayar, ...uzak.ayar }; if (uzak.kategoriler) durum.kategoriler = uzak.kategoriler; durum.ayarG = uzak.ayarG; }
  const sonra = ozet(durum);
  localStorage.setItem(ANAHTAR, JSON.stringify(durum));
  return { yerelDegisti: once !== sonra, yazGerek: sonra !== ozet({ ...bos(), ...uzak }) || Object.keys(sln).length !== Object.keys(uzak.silinen || {}).length };
}

export function yedekIndir() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(durum, null, 1)], { type: "application/json" }));
  a.download = `fin360-yedek-${new Date().toISOString().slice(0, 10)}.json`; a.click();
}
// Yedek yükle: yeni biçim ya da eski FIN360 dışa aktarımı ({ transactions, creditCardSettlements }). Var olanlarla birleştirir.
export async function yedekYukle(dosya) {
  const j = JSON.parse(await dosya.text());
  let gelen;
  if (Array.isArray(j.islemler)) gelen = j;
  else if (Array.isArray(j.transactions) || Array.isArray(j)) gelen = eskidenCevir(j);
  else throw new Error("Bu dosya tanınmadı");
  const t = simdi();
  let yeni = 0;
  for (const l of LISTELER) for (const x of gelen[l] || []) {
    if (durum[l].some(y => y.id === x.id) || (l === "hesaplar" && durum.hesaplar.some(h => h.ad === x.ad))) continue;
    durum[l].push({ ...x, g: t }); if (l === "islemler") yeni++;
  }
  for (const tur of ["gider", "gelir"]) for (const k of gelen.kategoriler?.[tur] || []) if (!durum.kategoriler[tur].includes(k)) durum.kategoriler[tur].push(k);
  hesaplariTamamla(); kaydet(); return yeni;
}
function eskidenCevir(j) {
  const tx = Array.isArray(j) ? j : j.transactions, st = j.creditCardSettlements || [];
  const islemler = tx.map(t => ({ id: t.id, tur: t.type === "income" ? "gelir" : "gider", tarih: t.date, aciklama: t.desc, tutar: +t.amount, para: t.currency || "TRY", kur: t.rate || 1,
    kategori: t.category, yontem: t.method, hesap: t.account, karsi: t.party || "", not: t.note || "", olusturma: t.date + "T12:00:00.000Z" }));
  for (const s of st) islemler.push({ id: s.id, tur: "kart_odeme", tarih: s.date, aciklama: s.desc, tutar: +s.amount, para: "TRY", kur: 1, kategori: "Kart borcu ödemesi",
    yontem: s.method, hesap: s.account, karsi: "", not: s.note || "", olusturma: s.date + "T12:00:00.000Z" });
  return { islemler };
}
// İşlemlerde geçen ama tanımlı olmayan hesapları ekle
export function hesaplariTamamla() {
  const t = simdi();
  for (const ad of new Set(durum.islemler.map(x => x.hesap))) {
    if (!ad || ad === "Belirtilmedi" || durum.hesaplar.some(h => h.ad === ad)) continue;
    durum.hesaplar.push({ id: yeniId(), ad, tur: ad === "Nakit" ? "nakit" : "kredi", acilis: 0, kesimGunu: null, sonOdemeGunu: null, limit: null, olusturma: t, g: t });
  }
}
