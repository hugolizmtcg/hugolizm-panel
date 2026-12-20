// TCGCSV (TCGplayer gunluk dokum) -> uygulamanin kullandigi kompakt Pokemon indeksi
// Cikti: data/index.json  [ [id, ad, grupId, numara, nadirlik, tip(c/s), piyasaFiyati, enDusuk] ... ]
//        data/groups.json { grupId: [ad, kisaltma, yayinTarihi] }
import { writeFileSync, mkdirSync } from "node:fs";
import { yaz as gecmisYaz, temizle as gecmisTemizle } from "./gecmis.mjs";
const KATEGORI = [[3, "EN", "pk"], [85, "JP", "pk"], [68, "EN", "op"]]; // TCGplayer: Pokemon (English) + Pokemon Japan + One Piece Card Game
const UA = { headers: { "User-Agent": "hugolizm-panel/1.0" } };
async function al(url, deneme = 6) {
  for (let i = 0; i < deneme; i++) {
    try { const r = await fetch(url, UA); if (r.ok) return await r.json(); } catch {}
    await new Promise(r => setTimeout(r, 1500 * (i + 1)));
  }
  throw new Error("alinamadi " + url);
}
const VKOD = { "Normal": "N", "Holofoil": "H", "Reverse Holofoil": "R", "1st Edition": "1", "1st Edition Holofoil": "1H", "1st Edition Normal": "1N", "Unlimited": "U", "Unlimited Holofoil": "UH" };
const G = {}, index = [];
let n = 0, toplamGrup = 0;
for (const [CAT, DIL, OYUN] of KATEGORI) {
const gruplar = (await al(`https://tcgcsv.com/tcgplayer/${CAT}/groups`)).results; toplamGrup += gruplar.length;
for (const g of gruplar) {
  G[g.groupId] = [g.name, g.abbreviation || "", (g.publishedOn || "").slice(0, 10), DIL, OYUN];
  const [urunler, fiyatlar] = await Promise.all([al(`https://tcgcsv.com/tcgplayer/${CAT}/${g.groupId}/products`), al(`https://tcgcsv.com/tcgplayer/${CAT}/${g.groupId}/prices`)]);
  const fy = {};
  for (const f of fiyatlar.results) {
    const e = fy[f.productId] || { v: [] };
    const m = f.marketPrice ?? f.midPrice ?? null;
    if (m != null && (e.m == null || m > e.m)) { e.m = m; e.l = f.lowPrice ?? null; e.t = f.subTypeName; }
    // her versiyon (Normal / Holofoil / Reverse Holofoil / 1st Edition ...) ayrı: "kod:fiyat"
    e.v.push(`${VKOD[f.subTypeName] || f.subTypeName}:${m != null ? Math.round(m * 100) / 100 : ""}`);
    fy[f.productId] = e;
  }
  for (const p of urunler.results) {
    const ext = Object.fromEntries((p.extendedData || []).map(x => [x.name, x.value]));
    const kart = ("Number" in ext || "Rarity" in ext) && ext.Rarity !== "Code Card" && !/^code card/i.test(p.name); // promo/enerji kart; kod kartlari degil
    const f = fy[p.productId] || {};
    index.push([p.productId, p.name, g.groupId, ext.Number || "", ext.Rarity || "", kart ? "c" : "s", f.m != null ? Math.round(f.m * 100) / 100 : null, f.l != null ? Math.round(f.l * 100) / 100 : null, kart && f.v && f.v.length ? f.v.join(",") : ""]);
  }
  if (++n % 20 === 0) console.log(DIL, n, "grup");
}
}
mkdirSync("data", { recursive: true });
writeFileSync("data/index.json", JSON.stringify(index));
writeFileSync("data/groups.json", JSON.stringify(G));
// bugunun fiyat anlik goruntusu (3/7/30 gun degisim icin) + 35 gunden eskileri sil
gecmisYaz(new Date().toISOString().slice(0, 10), new Map(index.filter(x => x[6] != null).map(x => [x[0], x[6]])));
gecmisTemizle(35);
writeFileSync("data/meta.json", JSON.stringify({ guncelleme: new Date().toISOString(), urun: index.length, grup: toplamGrup }));
console.log("bitti:", index.length, "urun,", toplamGrup, "grup");
