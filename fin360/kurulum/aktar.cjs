// Eski FIN360_Panel.html içindeki işlemleri yeni panelin yedek biçimine çevirir (yerelde çalışır, repo'ya veri girmez)
const fs = require("fs");
const src = fs.readFileSync(process.argv[2], "utf8").replace(/\r/g, "");
const al = ad => { const i = src.indexOf("const " + ad + "=["); let d = 0, j = src.indexOf("[", i);
  for (let k = j; k < src.length; k++) { if (src[k] === "[") d++; else if (src[k] === "]" && --d === 0) return eval(src.slice(j, k + 1)); } };
const seed = al("seed"), st = al("settlements");
const t0 = new Date().toISOString();
const hesapTur = { Nakit: "nakit" };
const islemler = seed.map(t => ({ id: t.id, tur: t.type === "income" ? "gelir" : "gider", tarih: t.date, aciklama: t.desc, tutar: +t.amount, para: t.currency || "TRY", kur: t.rate || 1,
  kategori: t.category, yontem: t.method, hesap: t.account, karsi: t.party || "", not: t.note || "", olusturma: t.date + "T12:00:00.000Z", g: t0 }));
for (const s of st) islemler.push({ id: s.id, tur: "kart_odeme", tarih: s.date, aciklama: s.desc, tutar: +s.amount, para: "TRY", kur: 1, kategori: "Kart borcu ödemesi",
  yontem: s.method, hesap: s.account, karsi: "", not: s.note || "", olusturma: s.date + "T12:00:00.000Z", g: t0 });
const adlar = [...new Set(islemler.map(x => x.hesap))].filter(x => x && x !== "Belirtilmedi");
const hesaplar = adlar.map((ad, i) => ({ id: "h" + i, ad, tur: ad === "Nakit" ? "nakit" : "kredi", acilis: 0, kesimGunu: null, sonOdemeGunu: null, limit: null, g: t0 }));
const out = { fin360: 1, islemler, hesaplar, butceler: [], duzenli: [], ayar: {}, guncelleme: t0 };
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
console.log(islemler.length, "işlem,", hesaplar.map(h => h.ad).join(", "));
