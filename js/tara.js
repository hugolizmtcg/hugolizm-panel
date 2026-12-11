// Kamera ile kart tanıma: fotoğraftaki yazıyı (OCR, Tesseract.js) okuyup kart numarası + adını bulur.
// Her şey telefonun içinde çalışır, ücretsizdir. İlk kullanımda okuma modeli (~3 MB) indirilir.
let worker = null, rakamci = null;
async function rakamHazirla() {
  if (rakamci) return rakamci;
  rakamci = await Tesseract.createWorker("eng", 1);
  await rakamci.setParameters({ tessedit_char_whitelist: "0123456789/", tessedit_pageseg_mode: "11" });
  return rakamci;
}
async function hazirla(ilerleme) {
  if (worker) return worker;
  if (!window.Tesseract) await new Promise((ok, hata) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"; s.onload = ok; s.onerror = hata; document.head.appendChild(s); });
  worker = await Tesseract.createWorker("eng", 1, { logger: m => m.status && ilerleme?.(m.status, m.progress) });
  return worker;
}
function resimYukle(dosya) {
  return new Promise((ok, hata) => { const img = new Image(); img.onload = () => ok(img); img.onerror = hata; img.src = URL.createObjectURL(dosya); });
}
// kirp: [x0, y0, x1, y1] oranlari; hedefGen: cikti genisligi
function tuval(img, kirp = [0, 0, 1, 1], hedefGen = 1600) {
  return new Promise(ok => {
      const sx = img.width * kirp[0], sy = img.height * kirp[1], sw = img.width * (kirp[2] - kirp[0]), sh = img.height * (kirp[3] - kirp[1]);
      const o = hedefGen / sw;
      const c = document.createElement("canvas"); c.width = Math.round(sw * o); c.height = Math.round(sh * o);
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      // gri + kontrast: küçük numara yazısı daha iyi okunsun
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { let v = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; v = Math.max(0, Math.min(255, (v - 128) * 1.5 + 128)); p[i] = p[i + 1] = p[i + 2] = v; }
      g.putImageData(d, 0, 0); ok(c);
  });
}
const BOS_KELIME = new Set(["pokemon", "basic", "stage", "ability", "weakness", "resistance", "retreat", "illus", "the", "and", "your", "this", "from", "when", "damage", "energy", "attack", "card", "cards", "opponent", "active", "bench", "benched", "each", "turn", "evolves", "rule", "knocked", "out", "takes", "prize", "nintendo", "creatures", "game", "freak"]);
export function metniCozumle(metin) {
  const duz = metin.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, "0").replace(/(?<=\d)[Il](?=\d)/g, "1");
  const gor = new Set(); const numaralar = [];
  for (const m of duz.matchAll(/(\d{1,3})\s*[\/|\\]\s*(\d{2,3})(?!\d)/g)) { const k = m[1] + "/" + m[2]; if (!gor.has(k) && Number(m[1]) > 0) { gor.add(k); numaralar.push({ no: m[1], toplam: m[2] }); } }
  const kelimeler = [...new Set((metin.match(/[A-Za-z][A-Za-z'é-]{2,}/g) || []).map(w => w.toLowerCase()).filter(w => !BOS_KELIME.has(w)))];
  return { numaralar, kelimeler };
}
// esik: siyah-beyaz (Otsu benzeri basit ortalama esik) — kucuk numara yazisi icin
function esikle(c) {
  const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height), p = d.data; let t = 0;
  for (let i = 0; i < p.length; i += 4) t += p[i]; t /= p.length / 4;
  for (let i = 0; i < p.length; i += 4) { const v = p[i] > t * 0.85 ? 255 : 0; p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0); return c;
}
export async function kartiOku(dosya, ilerleme) {
  const w = await hazirla(ilerleme);
  const img = await resimYukle(dosya);
  ilerleme?.("Kart okunuyor", 0.3);
  const metinler = [];
  metinler.push((await w.recognize(await tuval(img, [0, 0, 1, 1], 1600))).data.text);
  // numara icin: sadece rakam + "/" okuyan ozel gecisler (dagınık metin modu)
  ilerleme?.("Numara aranıyor", 0.6);
  const wd = await rakamHazirla();
  for (const [kirp, gen, esik] of [[[0, 0.55, 1, 1], 2400, false], [[0, 0.55, 1, 1], 2400, true], [[0, 0.75, 0.55, 1], 2600, true]]) {
    let c = await tuval(img, kirp, gen); if (esik) c = esikle(c);
    metinler.push((await wd.recognize(c)).data.text);
    if (metniCozumle(metinler.join("\n")).numaralar.length) break;
  }
  URL.revokeObjectURL(img.src);
  const metin = metinler.join("\n");
  return { metin, harfler: metinler[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""), ...metniCozumle(metin) };
}
