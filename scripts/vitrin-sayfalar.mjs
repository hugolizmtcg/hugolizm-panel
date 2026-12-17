// Kısa vitrin linkleri için önizleme sayfaları üretir: m/<link-adı>/index.html (+ logo.png)
// WhatsApp / Instagram gibi uygulamalar JS çalıştırmaz; logo, ad ve açıklamayı bu sabit sayfanın meta etiketlerinden okur.
// Bağlantı bilgisi vitrin-ayar.json'da (Supabase proje kodu, herkese açık anon anahtar, kullanıcı id). Gizli anahtar YOK.
import fs from "fs";
import sharp from "sharp";
if (!fs.existsSync("vitrin-ayar.json")) { console.log("vitrin-ayar.json yok, atlandı"); process.exit(0); }
const c = JSON.parse(fs.readFileSync("vitrin-ayar.json", "utf8"));
const [sahip, repo] = (process.env.GITHUB_REPOSITORY || "hugolizmtcg/hugolizm-panel").split("/");
const TABAN = process.env.VITRIN_TABAN || `https://${sahip}.github.io/${repo}/`;
const r = process.env.VITRIN_TEST ? { ok: true, json: async () => JSON.parse(fs.readFileSync(process.env.VITRIN_TEST, "utf8")) } : await fetch(`https://${c.p}.supabase.co/rest/v1/vitrin_yayin?user_id=eq.${c.u}&select=veri`, { headers: { apikey: c.k, Authorization: `Bearer ${c.k}` } });
if (!r.ok) throw new Error("vitrin okunamadı: " + r.status);
const j = await r.json(), v = j[0]?.veri || {};
const magazalar = v.kapali ? [] : (v.magazalar || []);
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
fs.rmSync("m", { recursive: true, force: true });
for (const m of magazalar) {
  const k = String(m.kisa || "");
  if (!/^[a-z0-9-]{2,30}$/.test(k)) continue;
  fs.mkdirSync(`m/${k}`, { recursive: true });
  let gorsel;
  if (m.id === "ana") gorsel = sharp("icons/icon-512.png");
  else if (/^data:image\/(png|jpeg|webp|gif);base64,/.test(m.logo || "")) gorsel = sharp(Buffer.from(m.logo.split(",")[1], "base64"));
  else {
    const harf = esc((m.ad || "?").trim().charAt(0).toLocaleUpperCase("tr"));
    gorsel = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" rx="70" fill="#e3350d"/><text x="200" y="270" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="220" fill="#fff" text-anchor="middle">${harf}</text></svg>`));
  }
  await gorsel.resize(400, 400, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).png().toFile(`m/${k}/logo.png`);
  const baslik = `${m.ad} • Vitrin`, aciklama = m.aciklama || "Satıştaki Pokémon kartları, slablar ve kapalı ürünler", url = `${TABAN}m/${k}/`;
  fs.writeFileSync(`m/${k}/index.html`, `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(baslik)}</title><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(m.ad)}">
<meta property="og:title" content="${esc(baslik)}"><meta property="og:description" content="${esc(aciklama)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${url}logo.png"><meta property="og:image:width" content="400"><meta property="og:image:height" content="400">
<meta name="twitter:card" content="summary"><meta name="description" content="${esc(aciklama)}">
<link rel="icon" href="logo.png"><style>body{background:#0a0a0a;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding-top:30vh}a{color:#fff}</style>
</head><body><p>${esc(m.ad)} vitrini açılıyor… <a href="../../v.html#m=${k}">Aç</a></p>
<script>location.replace("../../v.html#m=${k}");</script></body></html>
`);
  console.log("sayfa:", k);
}
