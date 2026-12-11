// Geçmiş fiyatlar: data/gecmis/YYYY-MM-DD.json (günlük TCGplayer piyasa fiyatı anlık görüntüleri)
let LISTE = null;
const onbellek = new Map();
export async function liste() {
  if (!LISTE) { try { LISTE = await (await fetch("data/gecmis/liste.json")).json(); } catch { LISTE = []; } }
  return LISTE;
}
// verilen tarihe eşit ya da ondan önceki en yakın anlık görüntünün tarihi
export async function enYakin(tarih) {
  const l = await liste(); let s = null;
  for (const t of l) if (t <= tarih) s = t;
  return s || l[0] || null;
}
// bir günün fiyatlarını yükle -> Map(id -> usd). Sadece istenen id'leri tutar (bellek için)
export async function gun(tarih, istenen) {
  const anahtar = tarih;
  if (!onbellek.has(anahtar)) {
    const j = await (await fetch(`data/gecmis/${tarih}.json`)).json();
    const m = new Map(); let id = 0;
    for (let i = 0; i < j.d.length; i += 2) { id += j.d[i]; if (!istenen || istenen.has(id)) m.set(id, j.d[i + 1] / 100); }
    onbellek.set(anahtar, m);
  }
  return onbellek.get(anahtar);
}
export const gunOnce = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
