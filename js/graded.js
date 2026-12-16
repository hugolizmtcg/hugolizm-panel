// Slab (graded) fiyatları: Supabase "graded-fiyat" fonksiyonu → PokemonPriceTracker (eBay satışları)
import * as B from "./bulut.js";
const ONB = "hugolizm-graded", GUN = 864e5;
const onbellek = () => { try { return JSON.parse(localStorage.getItem(ONB)) || {}; } catch { return {}; } };
// 24 saat önbellek: ücretsiz planda günlük kredi sınırlı
export async function gradedFiyat(urunId, dil = "EN", zorla = false) {
  const o = onbellek(), a = `${urunId}:${dil}`;
  if (!zorla && o[a] && Date.now() - o[a].t < GUN) return { ...o[a].v, onbellek: true };
  if (!B.bulutDurum().bagli) throw new Error("Slab fiyatı için önce Ayarlar'dan buluta giriş yap");
  let j;
  try { j = await B.fonksiyon("graded-fiyat", { tcgPlayerId: String(urunId), language: dil }); }
  catch (e) { throw new Error(/404|not found|Failed to send/i.test(e.message || "") ? "Slab fiyat servisi kurulu değil (Ayarlar > Slab fiyatları)" : e.message || "Servis hatası"); }
  if (j?.error) throw new Error(typeof j.error === "string" ? j.error : "Servis hatası");
  const v = ayikla(j);
  o[a] = { t: Date.now(), v };
  for (const [k, x] of Object.entries(o)) if (Date.now() - x.t > 7 * GUN) delete o[k];
  localStorage.setItem(ONB, JSON.stringify(o));
  return v;
}
// Yanıttaki ebay.salesByGrade (psa10, cgc9_5, bgs10, ace10, tag10…) → düz liste
export function ayikla(j) {
  const kart = Array.isArray(j?.data) ? j.data[0] : j?.data && !Array.isArray(j.data) ? j.data : j;
  const e = kart?.ebay || {}, sg = e.salesByGrade || e;
  const liste = [];
  for (const [k, v] of Object.entries(sg || {})) {
    const m = /^([a-z]+?)(\d{1,2})(?:[_.](\d))?$/i.exec(k);
    if (!m || !v || typeof v !== "object") continue;
    const fiyat = v.smartMarketPrice?.price ?? v.medianPrice ?? v.avg ?? v.averagePrice;
    if (fiyat == null || isNaN(fiyat)) continue;
    liste.push({ sirket: m[1].toUpperCase(), not: m[3] ? `${m[2]}.${m[3]}` : m[2], fiyat: +fiyat, adet: v.count ?? null, son: v.lastSaleDate ?? null, min: v.minPrice ?? null, max: v.maxPrice ?? null });
  }
  const sira = x => (x === "PSA" ? 0 : 1);
  liste.sort((a, b) => sira(a.sirket) - sira(b.sirket) || a.sirket.localeCompare(b.sirket) || parseFloat(b.not) - parseFloat(a.not));
  return { kart: kart?.name || null, liste, zaman: Date.now() };
}
