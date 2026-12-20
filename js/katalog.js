// TCGplayer (TCGCSV) tabanlı Pokémon kataloğu: kartlar + kapalı ürünler + piyasa fiyatı
let IX = null, GR = null, META = null, ARAMA = null, IDX = null;
// Aktif oyun: "pk" Pokémon, "op" One Piece. Arama ve set listeleri sadece aktif oyunda çalışır.
let OYUN = "pk";
export const oyun = () => OYUN;
export const oyunAyarla = o => { OYUN = o === "op" ? "op" : "pk"; };
const gOyun = gid => (GR && GR[gid] && GR[gid][4]) || "pk";
export const oyunVar = o => !!GR && Object.values(GR).some(g => (g[4] || "pk") === o);

const tr = s => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();

export async function katalogYukle() {
  if (IX) return;
  const [i, g, m] = await Promise.all(["data/index.json", "data/groups.json", "data/meta.json"].map(u => fetch(u).then(r => r.json())));
  IX = i; GR = g; META = m;
  IDX = new Map(IX.map(x => [x[0], x]));
  ARAMA = IX.map(x => tr(`${x[1]} ${x[3]} ${(GR[x[2]] || [""])[0]} ${(GR[x[2]] || ["", ""])[1]} ${(GR[x[2]] || [])[3] === "JP" ? "japon japonca jp" : "ingilizce en"}`));
}
export const meta = () => META;
export const hazir = () => !!IX;

// Versiyonlar (TCGplayer alt türleri): kod -> okunur ad, sıralama
const VAD = { N: "Normal", H: "Holo", R: "Reverse Holo", "1": "1st Edition", "1N": "1st Ed. Normal", "1H": "1st Ed. Holo", U: "Unlimited", UH: "Unlimited Holo" };
const VSIRA = ["N", "H", "R", "1", "1N", "1H", "U", "UH"];
function varyantlar(x) {
  if (!x[8]) return [];
  return x[8].split(",").map(p => { const i = p.lastIndexOf(":"); const kod = p.slice(0, i), f = p.slice(i + 1); return { kod, ad: VAD[kod] || kod, fiyat: f === "" ? null : Number(f) }; })
    .sort((a, b) => (VSIRA.indexOf(a.kod) + 1 || 99) - (VSIRA.indexOf(b.kod) + 1 || 99));
}
export const varyantAdi = kod => VAD[kod] || kod || "";
// Katalog dışı (elle eklenen) ürünler: id "oz-…" (Endonezya, Korece vb. baskılar)
let OZEL = new Map();
export function ozelYukle(liste) { OZEL = new Map((liste || []).map(o => [o.id, o])); }
export const ozelMi = id => String(id || "").startsWith("oz-");
const ozelUrun = o => o && { id: o.id, ad: o.ad + (o.numara ? " - " + o.numara : ""), grupId: null, set: o.set || "Diğer", setKisa: o.set || "", tarih: "", numara: o.numara || "", nadirlik: "", tip: o.tip === "sealed" ? "sealed" : "kart", oyun: o.oyun || "pk", piyasa: o.deger != null && o.deger !== "" ? Number(o.deger) : null, enDusuk: null, dil: o.dil || "Diğer", varyantlar: [], ozel: true, collectr: o.collectr || "", foto: o.foto || null };
const OZEL_YER = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280"><rect width="200" height="280" rx="14" fill="#1e1e1e"/><text x="100" y="150" font-size="60" text-anchor="middle">🃏</text></svg>');
export function urun(id) {
  if (ozelMi(id)) return ozelUrun(OZEL.get(id)) || null;
  const x = IDX && IDX.get(Number(id));
  if (!x) return null;
  const g = GR[x[2]] || ["", "", ""];
  return { id: x[0], ad: x[1], grupId: x[2], set: g[0], setKisa: g[1], tarih: g[2], numara: x[3], nadirlik: x[4], tip: x[5] === "c" ? "kart" : "sealed", piyasa: x[6], enDusuk: x[7], dil: g[3] || "EN", oyun: g[4] || "pk", varyantlar: varyantlar(x) };
}
export const resim = (id, buyuk = false) => ozelMi(id) ? (OZEL.get(id)?.foto || OZEL_YER) : `https://tcgplayer-cdn.tcgplayer.com/product/${id}_${buyuk ? "in_1000x1000" : "200w"}.jpg`;
export const pcLink = u => `https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent(`${u.oyun === "op" ? "one piece" : "pokemon"} ${u.ad.replace(/ - \d.*$/, "")} ${u.numara ? u.numara.split("/")[0] : ""} ${u.set.replace(/^[A-Z0-9]+: /, "")}`.trim())}`;
export const collectrLink = u => u.collectr ? u.collectr : `https://app.getcollectr.com/?query=${encodeURIComponent(`${u.ad.replace(/ - .*$/, "")} ${u.set.replace(/^[A-Z0-9]+: /, "")}`.trim())}`;
export const tcgLink = id => `https://www.tcgplayer.com/product/${id}`;

// "151 charizard ex 199" gibi serbest aramayı puanlar
export function ara(sorgu, tip = "kart", limit = 30, dil = "hepsi") {
  if (!IX) return [];
  const t = tr(sorgu).split(" ").filter(Boolean);
  if (!t.length) return [];
  const sayilar = t.filter(w => /^\d+$/.test(w));
  const sonuc = [];
  for (let i = 0; i < IX.length; i++) {
    const x = IX[i];
    if ((tip === "kart") !== (x[5] === "c")) continue;
    if (gOyun(x[2]) !== OYUN) continue;
    if (/^code card/i.test(x[1]) || x[4] === "Code Card") continue;
    if (dil !== "hepsi" && ((GR[x[2]] || [])[3] || "EN") !== dil) continue;
    const s = ARAMA[i]; let puan = 0, tamam = true;
    for (const w of t) {
      if (s.includes(w)) puan += w.length;
      else if (/^\d+$/.test(w)) puan -= 1;          // sayı eşleşmezse hafif ceza
      else { tamam = false; break; }
    }
    if (!tamam) continue;
    for (const n of sayilar) if (x[3] && x[3].split("/")[0].replace(/^0+/, "") === n.replace(/^0+/, "")) puan += 15;
    puan += (x[6] || 0) > 0 ? Math.min(5, Math.log10(x[6] + 1) * 2) : 0; // değerli kartlar üste
    sonuc.push([puan, i]);
  }
  sonuc.sort((a, b) => b[0] - a[0]);
  // elle eklenen ürünler en üstte ("DIGER" = sadece bunlar)
  const oz = [...OZEL.values()].filter(o => (o.oyun || "pk") === OYUN && (o.tip === "sealed" ? "sealed" : "kart") === tip && (dil === "hepsi" || dil === "DIGER" || o.dil === dil) && t.every(w => tr(`${o.ad} ${o.set || ""} ${o.numara || ""} ${o.dil || ""}`).includes(w))).map(ozelUrun);
  if (dil === "DIGER") { const r0 = limit ? oz.slice(0, limit) : oz; r0.toplam = oz.length; return r0; }
  const r = [...oz, ...(limit ? sonuc.slice(0, Math.max(0, limit - oz.length)) : sonuc).map(([, i]) => urun(IX[i][0]))]; // limit 0 = hepsi
  sonuc.length += oz.length;
  r.toplam = sonuc.length; // toplam eşleşme sayısı (sadece limit kadarı nesneye çevrilir)
  return r;
}

// Kamera taramasından: "199/165" numarası + okunan kelimelerle kart bul
export function numaraIleBul(no, toplam, kelimeler = [], limit = 12) {
  if (!IX) return [];
  const n = String(no).replace(/^0+/, ""), t = toplam ? String(toplam).replace(/^0+/, "") : null;
  const kel = kelimeler.map(tr).filter(w => w.length >= 3);
  const sonuc = [];
  for (let i = 0; i < IX.length; i++) {
    const x = IX[i];
    if (x[5] !== "c" || !x[3]) continue;
    const [a, b] = x[3].split("/");
    if ((a || "").replace(/^0+/, "") !== n) continue;
    let puan = 10;
    if (t && (b || "").replace(/^0+/, "") === t) puan += 30;
    const s = ARAMA[i];
    for (const w of kel) if (s.includes(w)) puan += 8;
    puan += (x[6] || 0) > 0 ? Math.min(3, Math.log10(x[6] + 1)) : 0;
    sonuc.push([puan, i]);
  }
  sonuc.sort((a, b) => b[0] - a[0]);
  return sonuc.slice(0, limit).map(([p, i]) => ({ ...urun(IX[i][0]), puan: p }));
}

// OCR metninin harf dizisinde geçen kart adlarını bul (ör. "gisdcharizardx..." -> "Charizard ex")
let ADLAR = null;
function adIndeks() {
  if (ADLAR) return ADLAR;
  ADLAR = new Map();
  for (let i = 0; i < IX.length; i++) {
    const x = IX[i]; if (x[5] !== "c") continue;
    const taban = x[1].replace(/\s*-\s*[^-]*$/, "").replace(/\(.*?\)/g, "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    if (taban.length < 4) continue;
    if (!ADLAR.has(taban)) ADLAR.set(taban, []);
    ADLAR.get(taban).push(i);
  }
  return ADLAR;
}
export function taramadanBul(harfler, numaralar = [], limit = 12) {
  if (!IX) return [];
  const eslesen = [];
  for (const [taban, liste] of adIndeks()) if (harfler.includes(taban)) eslesen.push([taban, liste]);
  eslesen.sort((a, b) => b[0].length - a[0].length);
  const enUzun = eslesen.length ? eslesen[0][0].length : 0;
  const adaylar = eslesen.filter(([t]) => t.length >= enUzun - 2).flatMap(([, l]) => l);
  const sonuc = [];
  for (const i of adaylar) {
    const x = IX[i]; let puan = 20;
    const [a, b] = (x[3] || "").split("/");
    for (const n of numaralar) {
      if ((a || "").replace(/^0+/, "") === String(n.no).replace(/^0+/, "")) { puan += 40; if ((b || "").replace(/^0+/, "") === String(n.toplam).replace(/^0+/, "")) puan += 40; }
    }
    puan += (x[6] || 0) > 0 ? Math.min(3, Math.log10(x[6] + 1)) : 0;
    sonuc.push([puan, i]);
  }
  // numara var ama ad okunamadiysa: sadece numarayla
  if (!sonuc.length) for (const n of numaralar.filter(n => n.no.length >= 2 && n.toplam.length >= 2)) for (const u of numaraIleBul(n.no, n.toplam, [], limit)) sonuc.push([u.puan, IX.findIndex(x => x[0] === u.id)]);
  sonuc.sort((a, b) => b[0] - a[0]);
  return [...new Map(sonuc.map(([p, i]) => [IX[i][0], { ...urun(IX[i][0]), puan: p }])).values()].slice(0, limit);
}

// Master set: set (grup) listesi ve bir setin tüm kartları numara sırasıyla
export function gruplar() {
  if (!GR) return [];
  return Object.entries(GR).filter(([, g]) => (g[4] || "pk") === OYUN).map(([id, g]) => ({ id: Number(id), ad: g[0], kisa: g[1], tarih: g[2], dil: g[3] || "EN", oyun: g[4] || "pk" })).sort((a, b) => (b.tarih || "").localeCompare(a.tarih || ""));
}
export function grupAra(sorgu, limit = 30) {
  const t = tr(sorgu).split(" ").filter(Boolean);
  const l = gruplar().filter(g => { const s = tr(`${g.ad} ${g.kisa} ${g.dil === "JP" ? "japon japonca jp" : "ingilizce en"}`); return t.every(w => s.includes(w)); });
  // kartı olan setler (promo/sealed-only grupları ele)
  const kartli = new Set(IX.filter(x => x[5] === "c").map(x => x[2]));
  return l.filter(g => kartli.has(g.id)).slice(0, limit);
}
const numAnahtar = n => { const m = String(n || "").match(/^([A-Za-z]*)(\d+)/); return m ? [m[1] ? 1 : 0, m[1], Number(m[2])] : [2, String(n), 0]; };
const kodKarti = x => x[4] === "Code Card" || /^code card/i.test(x[1]);
export function setKartlari(grupId) {
  return IX.filter(x => x[2] === Number(grupId) && x[5] === "c" && !kodKarti(x)).map(x => urun(x[0])).sort((a, b) => {
    const x = numAnahtar(a.numara), y = numAnahtar(b.numara);
    return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2] - y[2] || a.ad.localeCompare(b.ad);
  });
}
export const grup = id => { const g = GR && GR[id]; return g ? { id: Number(id), ad: g[0], kisa: g[1], tarih: g[2], dil: g[3] || "EN", oyun: g[4] || "pk" } : null; };

// Master set satırları: her kartın her versiyonu ayrı (anahtar = "urunId:kod")
export function setGirisleri(grupId) {
  return setKartlari(grupId).flatMap(u => (u.varyantlar.length ? u.varyantlar : [{ kod: "", ad: "", fiyat: u.piyasa }]).map(v => ({ u, kod: v.kod, ad: v.ad, fiyat: v.fiyat, anahtar: `${u.id}:${v.kod}` })));
}
export const ilkVaryant = u => (u?.varyantlar?.[0]?.kod ?? "");
export const varyantFiyat = (u, kod) => (u ? (kod != null && u.varyantlar?.length ? u.varyantlar.find(v => v.kod === kod)?.fiyat ?? u.piyasa : u.piyasa) : null);
