// Gecmis fiyat anlik goruntuleri: data/gecmis/YYYY-MM-DD.json
// Kullanim: node scripts/gecmis.mjs 2026-11-10 2026-12-10   (TCGCSV gunluk arsivinden geriye donuk doldurur)
// Format: { t: tarih, d: [idFarki, sent, idFarki, sent, ...] } (id'ler sirali, fark kodlu; fiyat = sent/100 USD)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
const SEVEN = process.platform === "win32" ? "C:/Program Files/7-Zip/7z.exe" : "7z";
const KAT = ["3", "85"];
export function yaz(tarih, fiyatlar /* Map id->usd */) {
  mkdirSync("data/gecmis", { recursive: true });
  const ids = [...fiyatlar.keys()].sort((a, b) => a - b); const d = []; let onceki = 0;
  for (const id of ids) { const c = Math.round(fiyatlar.get(id) * 100); if (c <= 0) continue; d.push(id - onceki, c); onceki = id; }
  writeFileSync(`data/gecmis/${tarih}.json`, JSON.stringify({ t: tarih, d }));
}
export function temizle(gun = 35) {
  if (!existsSync("data/gecmis")) return;
  const sinir = new Date(Date.now() - gun * 864e5).toISOString().slice(0, 10);
  for (const f of readdirSync("data/gecmis")) if (/^\d{4}-/.test(f) && f.slice(0, 10) < sinir) rmSync(join("data/gecmis", f));
  listeYaz();
}
export function listeYaz() {
  const t = readdirSync("data/gecmis").filter(f => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f => f.slice(0, 10)).sort();
  writeFileSync("data/gecmis/liste.json", JSON.stringify(t));
}
async function arsivden(tarih) {
  const tmp = `tmp-arsiv`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const r = await fetch(`https://tcgcsv.com/archive/tcgplayer/prices-${tarih}.ppmd.7z`, { headers: { "User-Agent": "hugolizm-panel/1.0" } });
  if (!r.ok) { console.log(tarih, "arsiv yok", r.status); return; }
  writeFileSync(join(tmp, "a.7z"), Buffer.from(await r.arrayBuffer()));
  execFileSync(SEVEN, ["x", "-y", `-o${tmp}`, join(tmp, "a.7z"), ...KAT.map(k => `${tarih}/${k}/*`)], { stdio: "ignore" });
  const fy = new Map();
  for (const k of KAT) {
    const kd = join(tmp, tarih, k); if (!existsSync(kd)) continue;
    for (const g of readdirSync(kd)) {
      const f = join(kd, g, "prices"); if (!existsSync(f)) continue;
      for (const p of JSON.parse(readFileSync(f, "utf8")).results || []) {
        const m = p.marketPrice ?? p.midPrice; if (m == null) continue;
        if (!fy.has(p.productId) || m > fy.get(p.productId)) fy.set(p.productId, m);
      }
    }
  }
  yaz(tarih, fy); rmSync(tmp, { recursive: true, force: true }); console.log(tarih, fy.size, "urun");
}
if (process.argv[1] && process.argv[1].endsWith("gecmis.mjs") && process.argv[2]) {
  const [bas, son] = [process.argv[2], process.argv[3] || process.argv[2]];
  for (let t = new Date(bas); t <= new Date(son); t = new Date(+t + 864e5)) {
    const g = t.toISOString().slice(0, 10);
    if (existsSync(`data/gecmis/${g}.json`)) continue;
    try { await arsivden(g); } catch (e) { console.log(g, "hata", e.message); }
  }
  listeYaz();
}
