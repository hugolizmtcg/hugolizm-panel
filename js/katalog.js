// TCGplayer (TCGCSV) tabanlı Pokémon kataloğu: kartlar + kapalı ürünler + piyasa fiyatı
let IX = null, GR = null, META = null, ARAMA = null, IDX = null;

const tr = s => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();

export async function katalogYukle() {
  if (IX) return;
  const [i, g, m] = await Promise.all(["data/index.json", "data/groups.json", "data/meta.json"].map(u => fetch(u).then(r => r.json())));
  IX = i; GR = g; META = m;
  IDX = new Map(IX.map(x => [x[0], x]));
  ARAMA = IX.map(x => tr(`${x[1]} ${x[3]} ${(GR[x[2]] || [""])[0]} ${(GR[x[2]] || ["", ""])[1]}`));
}
export const meta = () => META;
export const hazir = () => !!IX;

export function urun(id) {
  const x = IDX && IDX.get(Number(id));
  if (!x) return null;
  const g = GR[x[2]] || ["", "", ""];
  return { id: x[0], ad: x[1], grupId: x[2], set: g[0], setKisa: g[1], tarih: g[2], numara: x[3], nadirlik: x[4], tip: x[5] === "c" ? "kart" : "sealed", piyasa: x[6], enDusuk: x[7] };
}
export const resim = (id, buyuk = false) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_${buyuk ? "in_1000x1000" : "200w"}.jpg`;
export const pcLink = u => `https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent(`pokemon ${u.ad.replace(/ - \d.*$/, "")} ${u.numara ? u.numara.split("/")[0] : ""} ${u.set.replace(/^[A-Z0-9]+: /, "")}`.trim())}`;
export const tcgLink = id => `https://www.tcgplayer.com/product/${id}`;

// "151 charizard ex 199" gibi serbest aramayı puanlar
export function ara(sorgu, tip = "kart", limit = 30) {
  if (!IX) return [];
  const t = tr(sorgu).split(" ").filter(Boolean);
  if (!t.length) return [];
  const sayilar = t.filter(w => /^\d+$/.test(w));
  const sonuc = [];
  for (let i = 0; i < IX.length; i++) {
    const x = IX[i];
    if ((tip === "kart") !== (x[5] === "c")) continue;
    if (x[5] === "s" && /^code card/i.test(x[1])) continue;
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
  return sonuc.slice(0, limit).map(([, i]) => urun(IX[i][0]));
}
