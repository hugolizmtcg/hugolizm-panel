// FIN360 — kişisel finans paneli (PWA). Veri: veri.js, bulut: bulut.js
import * as V from "./veri.js";
import * as B from "./bulut.js";
const SURUM = "v1 • 15 Aralık 2026";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const para = (n, yuvarla) => `<span class="para">${(yuvarla ? fmt0 : fmt).format(n || 0)}</span>`;
const tl = x => (+x.tutar || 0) * (+x.kur || 1);
const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const ayAd = a => `${AYLAR[+a.slice(5, 7) - 1]} ${a.slice(0, 4)}`;
const ayKay = (a, n) => { const d = new Date(+a.slice(0, 4), +a.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const gunAd = t => new Date(t + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
const ayGunSayisi = a => new Date(+a.slice(0, 4), +a.slice(5, 7), 0).getDate();
const RENK_GELIR = "#20b2aa", RENK_GIDER = "#ff5a4f";
const IKON = { "Market": "🛒", "Yemek": "🍽", "Kafe / Yeme-İçme": "☕", "Gıda / Fırın": "🥖", "Ulaşım": "🚕", "Kira": "🏠", "Aidat": "🏢", "Konut ve faturalar": "💡", "Aile": "👨‍👩‍👧",
  "Çocuk": "🧸", "Sağlık": "💊", "Kişisel bakım": "🧴", "Alışveriş": "🛍", "Keyfi / eğlence": "🎮", "Sosyal Yaşam / Kafe": "🎉", "Tekel / Alkol & Abur cubur": "🍾", "HUGOLİZM.TCG": "🃏",
  "İş giderleri": "💼", "Finansal / borç": "🏦", "Eğitim": "📚", "Seyahat": "✈", "Evcil hayvan": "🐾", "Kart borcu ödemesi": "💳" };
const ikon = x => x.tur === "gelir" ? "💰" : IKON[x.kategori] || "•";

const F = Object.assign({ sayfa: "ozet", ay: bugun().slice(0, 7), tur: "hepsi", hesap: "", kategori: "", ara: "", sira: "yeni", gizli: false },
  (() => { try { return JSON.parse(localStorage.getItem("fin360-filtre")) || {}; } catch { return {}; } })(), { ay: bugun().slice(0, 7), ara: "" });
const filtreKaydet = () => { const { sayfa, tur, hesap, kategori, sira, gizli } = F; localStorage.setItem("fin360-filtre", JSON.stringify({ sayfa, tur, hesap, kategori, sira, gizli })); };

// ---------- hesaplamalar ----------
const islemler = () => V.veri().islemler;
const aydakiler = a => islemler().filter(x => x.tarih?.startsWith(a));
const topla = (l, tur) => l.filter(x => x.tur === tur).reduce((s, x) => s + tl(x), 0);
function grupla(l, alan) { const m = new Map(); for (const x of l) m.set(x[alan] || "Belirtilmedi", (m.get(x[alan] || "Belirtilmedi") || 0) + tl(x)); return [...m].sort((a, b) => b[1] - a[1]); }
// Kredi kartı borcu (kayıtlara göre): açılış borcu + kartla yapılan giderler − kart borcu ödemeleri
function kartBorcu(h) {
  const l = islemler().filter(x => x.hesap === h.ad);
  return (+h.acilis || 0) + l.filter(x => x.tur === "gider" && x.yontem === "Kredi kartı").reduce((s, x) => s + tl(x), 0) - topla(l, "kart_odeme");
}
// Bir sonraki "ayın N. günü" tarihi ve kalan gün
function sonrakiGun(gun) {
  if (!gun) return null;
  const d = new Date(); d.setHours(12, 0, 0, 0);
  let t = new Date(d.getFullYear(), d.getMonth(), Math.min(gun, ayGunSayisi(bugun().slice(0, 7))), 12);
  if (t < d) t = new Date(d.getFullYear(), d.getMonth() + 1, gun, 12);
  return { tarih: t, kalan: Math.round((t - d) / 864e5) };
}
function donemHarcama(h) {
  if (!h.kesimGunu) return null;
  const d = new Date(); let k = new Date(d.getFullYear(), d.getMonth(), h.kesimGunu);
  if (k > d) k = new Date(d.getFullYear(), d.getMonth() - 1, h.kesimGunu);
  const bas = `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, "0")}-${String(k.getDate()).padStart(2, "0")}`;
  return islemler().filter(x => x.hesap === h.ad && x.tur === "gider" && x.yontem === "Kredi kartı" && x.tarih > bas).reduce((s, x) => s + tl(x), 0);
}
// Yaklaşan: işlenmemiş düzenli ödemeler + 10 gün içindeki kart son ödeme günleri
function yaklasanlar() {
  const ay = bugun().slice(0, 7), r = [];
  for (const d of V.veri().duzenli) if (d.sonAy !== ay) { r.push({ tip: "duzenli", d, ad: d.ad, tutar: +d.tutar, kalan: d.gun - +bugun().slice(8) }); }
  for (const h of V.veri().hesaplar) { const s = sonrakiGun(h.sonOdemeGunu), b = kartBorcu(h); if (s && s.kalan <= 10 && b > 1) r.push({ tip: "kart", h, ad: `${h.ad} kart son ödeme`, tutar: b, kalan: s.kalan }); }
  return r.sort((a, b) => a.kalan - b.kalan);
}
const kalanYazi = k => k < 0 ? `<span class="rozet kirmizi">${-k} gün geçti</span>` : k === 0 ? `<span class="rozet kirmizi">Bugün</span>` : k <= 3 ? `<span class="rozet turuncu">${k} gün kaldı</span>` : `<span class="rozet">${k} gün kaldı</span>`;

// ---------- çizim ----------
function ciz() {
  document.body.classList.toggle("gizli-tutar", F.gizli);
  document.querySelectorAll(".altnav button").forEach(b => b.classList.toggle("aktif", b.dataset.git === F.sayfa));
  const y = window.scrollY;
  $("#sayfa").innerHTML = ({ ozet: ozetSayfa, islemler: islemSayfa, butce: butceSayfa, hesaplar: hesapSayfa, rapor: raporSayfa })[F.sayfa]();
  grafikBagla();
  return y;
}
const aySecici = () => `<div class="ay-sec"><button data-ay="-1">‹</button><b>${ayAd(F.ay)}</b><button data-ay="1" ${F.ay >= bugun().slice(0, 7) ? "disabled style='opacity:.3'" : ""}>›</button></div>`;

function islemSatir(x) {
  const isaret = x.tur === "gelir" ? "+" : x.tur === "kart_odeme" ? "⇄ " : "−";
  const renk = x.tur === "gelir" ? "yesil" : x.tur === "kart_odeme" ? "soluk" : "";
  const alt = [x.kategori, x.hesap && x.hesap !== "Belirtilmedi" ? x.hesap : "", x.yontem === "Kredi kartı" ? "kredi kartı" : ""].filter(Boolean).join(" • ");
  return `<div class="islem" data-islem="${x.id}"><div class="ikon">${ikon(x)}</div><div class="orta"><b>${esc(x.aciklama || x.kategori)}</b><span>${esc(alt)}</span></div><div class="tut ${renk}">${isaret}${para(tl(x))}</div></div>`;
}

function ozetSayfa() {
  const l = aydakiler(F.ay), gelir = topla(l, "gelir"), gider = topla(l, "gider"), net = gelir - gider;
  const buAy = F.ay === bugun().slice(0, 7), gecen = buAy ? +bugun().slice(8) : ayGunSayisi(F.ay);
  const gunluk = gider / Math.max(1, gecen), tahmin = buAy ? gunluk * ayGunSayisi(F.ay) : gider;
  const onceki = topla(aydakiler(ayKay(F.ay, -1)), "gider");
  const toplamBorc = V.veri().hesaplar.filter(h => h.tur === "kredi").reduce((s, h) => s + Math.max(0, kartBorcu(h)), 0);
  const kat = grupla(l.filter(x => x.tur === "gider"), "kategori"), enCok = kat[0]?.[1] || 1;
  const yk = yaklasanlar().slice(0, 5);
  const fark = onceki ? (gider - onceki) / onceki * 100 : null;
  return `${aySecici()}
  <div class="kart hero"><div class="etiket">${buAy ? "Bu ay" : ayAd(F.ay)} kalan (gelir − gider)</div>
    <div class="buyuk ${net >= 0 ? "yesil" : "kirmizi"}">${net >= 0 ? "" : "−"}${para(Math.abs(net), 1)}</div>
    <div class="alt">${buAy ? `Günlük ortalama ${para(gunluk, 1)} • ay sonu tahmini gider ${para(tahmin, 1)}` : `Günlük ortalama ${para(gunluk, 1)}`}</div>
    <div class="uclu"><div><span>Gelir</span><b class="yesil">${para(gelir, 1)}</b></div><div><span>Gider</span><b class="kirmizi">${para(gider, 1)}</b></div><div><span>Kart borcu</span><b>${para(toplamBorc, 1)}</b></div></div>
    ${fark !== null ? `<div class="alt" style="margin-top:10px">Geçen aya göre gider ${fark >= 0 ? `<span class="kirmizi">%${fark.toFixed(0)} fazla</span>` : `<span class="yesil">%${(-fark).toFixed(0)} az</span>`}${buAy ? " (ay henüz bitmedi)" : ""}</div>` : ""}
  </div>
  ${yk.length ? `<div class="kart"><h3>Yaklaşan ödemeler <small>${yk.length}</small></h3>${yk.map(r => `<div class="cubuk-sat"><span class="ad">${esc(r.ad)} ${kalanYazi(r.kalan)}</span><span class="tutar">${para(r.tutar, 1)}</span></div>`).join("")}</div>` : ""}
  ${butceKutusu(l, true)}
  <div class="kart"><h3>Günlük harcama <small>dokun: gün detayı</small></h3>${gunlukGrafik(l)}</div>
  <div class="kart"><h3>Nereye gitti? <small>${kat.length} kategori</small></h3>
    ${kat.length ? kat.slice(0, 8).map(([k, v]) => `<div class="cubuk-sat" data-kat-git="${esc(k)}"><span class="ad">${IKON[k] || "•"} ${esc(k)} <span class="soluk">%${(v / gider * 100).toFixed(0)}</span></span><span class="tutar">${para(v, 1)}</span><div class="cubuk"><i style="width:${v / enCok * 100}%"></i></div></div>`).join("") : `<div class="bos">Bu ay gider yok.</div>`}
  </div>
  <div class="kart"><h3>Son işlemler <small><a href="#" data-git-link="islemler" style="color:var(--vurgu)">Tümü ›</a></small></h3>${l.length ? [...l].sort(siraFn("yeni")).slice(0, 6).map(islemSatir).join("") : `<div class="bos">Bu ay işlem yok. ＋ ile ekle.</div>`}</div>`;
}

function gunlukGrafik(l) {
  const n = ayGunSayisi(F.ay), g = Array(n).fill(0);
  for (const x of l) if (x.tur === "gider") g[+x.tarih.slice(8) - 1] += tl(x);
  const max = Math.max(...g, 1), W = 320, H = 120, bw = W / n;
  const ort = g.reduce((a, b) => a + b, 0) / Math.max(1, F.ay === bugun().slice(0, 7) ? +bugun().slice(8) : n), oy = H - ort / max * H;
  const bars = g.map((v, i) => { const h = v / max * H; return `<g data-ipucu="${i + 1} ${AYLAR[+F.ay.slice(5) - 1]}: ${fmt0.format(v)}"><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>${v ? `<rect x="${i * bw + 1}" y="${H - h}" width="${bw - 2}" height="${h}" rx="2" fill="var(--vurgu)"/>` : ""}</g>`; }).join("");
  const etk = [1, 8, 15, 22, n].map(d => `<text x="${(d - .5) * bw}" y="${H + 14}" font-size="9" fill="#8b93a1" text-anchor="middle">${d}</text>`).join("");
  return `<div class="grafik"><svg viewBox="0 -4 ${W} ${H + 20}"><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="#262b33"/>${bars}
    ${ort ? `<line x1="0" x2="${W}" y1="${oy}" y2="${oy}" stroke="#8b93a1" stroke-dasharray="3 3" stroke-width="1"/><text x="${W}" y="${oy - 3}" font-size="9" fill="#8b93a1" text-anchor="end">ort. ${fmt0.format(ort)}</text>` : ""}${etk}</svg></div>`;
}

function butceKutusu(l, ozet) {
  const bt = V.veri().butceler;
  if (!bt.length) return ozet ? `<div class="kart"><h3>Bütçe</h3><div class="ipucu">Henüz bütçe yok. Bütçe sekmesinden kategori bazında aylık limit koyabilirsin, aşmaya yaklaşınca burada uyarırım.</div></div>` : "";
  const harc = Object.fromEntries(grupla(l.filter(x => x.tur === "gider"), "kategori"));
  const buAy = F.ay === bugun().slice(0, 7), oran = buAy ? +bugun().slice(8) / ayGunSayisi(F.ay) : 1;
  const sat = bt.map(b => ({ b, h: harc[b.kategori] || 0 })).sort((a, b) => b.h / b.b.limit - a.h / a.b.limit);
  const toplamL = bt.reduce((s, b) => s + +b.limit, 0), toplamH = sat.reduce((s, x) => s + x.h, 0);
  return `<div class="kart"><h3>Bütçe <small>${para(toplamH, 1)} / ${para(toplamL, 1)}</small></h3>${sat.map(({ b, h }) => {
    const y = h / b.limit, cls = y > 1 ? "asti" : y > Math.max(.8, oran + .15) ? "yakin" : "iyi";
    const not = y > 1 ? `<span class="kirmizi">${para(h - b.limit, 1)} aştın</span>` : `${para(b.limit - h, 1)} kaldı${buAy && y > oran + .15 ? ` • <span class="turuncu">ayın %${(oran * 100).toFixed(0)}'indesin, harcama %${(y * 100).toFixed(0)}</span>` : ""}`;
    return `<div class="cubuk-sat" ${ozet ? "" : `data-butce="${b.id}"`}><span class="ad">${IKON[b.kategori] || "•"} ${esc(b.kategori)}</span><span class="tutar">${para(h, 1)} <span class="soluk">/ ${para(b.limit, 1)}</span></span><div class="cubuk"><i class="${cls}" style="width:${Math.min(100, y * 100)}%"></i></div><div class="not">${not}</div></div>`;
  }).join("")}</div>`;
}

const SIRA = { yeni: ["En yeni", (a, b) => (b.tarih + b.olusturma).localeCompare(a.tarih + a.olusturma)], eski: ["En eski", (a, b) => (a.tarih + a.olusturma).localeCompare(b.tarih + b.olusturma)],
  cok: ["Tutar: yüksekten düşüğe", (a, b) => tl(b) - tl(a)], az: ["Tutar: düşükten yükseğe", (a, b) => tl(a) - tl(b)] };
const siraFn = k => (SIRA[k] || SIRA.yeni)[1];
function islemListe() {
  const q = F.ara.toLocaleLowerCase("tr");
  return aydakiler(F.ay).filter(x => (F.tur === "hepsi" || x.tur === F.tur) && (!F.hesap || x.hesap === F.hesap) && (!F.kategori || x.kategori === F.kategori)
    && (!q || [x.aciklama, x.kategori, x.karsi, x.not, x.hesap].join(" ").toLocaleLowerCase("tr").includes(q))).sort(siraFn(F.sira));
}
function islemSayfa() {
  const tum = aydakiler(F.ay);
  const hesaplar = [...new Set(tum.map(x => x.hesap).filter(Boolean))], katlar = [...new Set(tum.map(x => x.kategori).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  return `${aySecici()}<input class="arama" id="ara" placeholder="Ara: taksi, Starbucks, ING…" value="${esc(F.ara)}">
  <div class="cipler">${[["hepsi", "Hepsi"], ["gider", "Gider"], ["gelir", "Gelir"], ["kart_odeme", "Kart ödemesi"]].map(([k, a]) => `<button class="cip ${F.tur === k ? "secili" : ""}" data-f="tur" data-v="${k}">${a}</button>`).join("")}</div>
  <div class="arac"><select data-fs="hesap"><option value="">Tüm hesaplar</option>${hesaplar.map(h => `<option ${F.hesap === h ? "selected" : ""}>${esc(h)}</option>`).join("")}</select>
    <select data-fs="kategori"><option value="">Tüm kategoriler</option>${katlar.map(h => `<option ${F.kategori === h ? "selected" : ""}>${esc(h)}</option>`).join("")}</select>
    <select data-fs="sira" style="grid-column:1/-1">${Object.entries(SIRA).map(([k, [a]]) => `<option value="${k}" ${F.sira === k ? "selected" : ""}>↕ ${a}</option>`).join("")}</select></div>
  <div id="liste">${islemListeHtml()}</div>`;
}
function islemListeHtml() {
  const l = islemListe();
  if (!l.length) return `<div class="bos">Bu filtreyle işlem yok.</div>`;
  const ozet = `<div class="ipucu" style="margin:6px 4px">${l.length} işlem • gider ${para(topla(l, "gider"))} • gelir ${para(topla(l, "gelir"))}</div>`;
  if (F.sira !== "yeni" && F.sira !== "eski") return ozet + l.map(islemSatir).join("");
  let son = "", h = ozet;
  for (const x of l) {
    if (x.tarih !== son) { son = x.tarih; const g = l.filter(y => y.tarih === son && y.tur === "gider").reduce((s, y) => s + tl(y), 0); h += `<div class="gun-baslik"><span>${gunAd(son)}</span><span>${g ? "−" + para(g) : ""}</span></div>`; }
    h += islemSatir(x);
  }
  return h;
}

function butceSayfa() {
  const l = aydakiler(F.ay), dz = V.veri().duzenli, ay = bugun().slice(0, 7);
  return `${aySecici()}${butceKutusu(l, false) || `<div class="kart"><h3>Bütçe</h3><div class="ipucu">Kategori başına aylık limit koy; ay içinde gidişatı, aşma riskini ve kalan tutarı gösteririm.</div></div>`}
  <button class="btn tam" id="butce-ekle">＋ Bütçe ekle</button>
  ${V.veri().butceler.length ? "" : `<button class="btn tam" id="butce-oner">✨ Son harcamalarıma göre bütçe öner</button>`}
  <div class="kart" style="margin-top:16px"><h3>Düzenli ödemeler <small>kira, aidat, abonelik…</small></h3>
    ${dz.length ? [...dz].sort((a, b) => a.gun - b.gun).map(d => `<div class="cubuk-sat"><span class="ad" data-duzenli="${d.id}">${IKON[d.kategori] || "•"} ${esc(d.ad)} <span class="soluk">her ayın ${d.gun}'i</span></span><span class="tutar">${para(d.tutar, 1)}</span>
      <div class="not">${d.sonAy === ay ? `<span class="yesil">✓ Bu ay işlendi</span>` : `${kalanYazi(d.gun - +bugun().slice(8))} <button class="btn kucuk" data-isle="${d.id}" style="margin-left:6px">Ödendi, kaydet</button>`}</div></div>`).join("") : `<div class="ipucu">Her ay tekrar eden ödemeleri ekle; günü yaklaşınca Özet'te hatırlatırım, tek dokunuşla işlerim.</div>`}
    <button class="btn tam" id="duzenli-ekle">＋ Düzenli ödeme ekle</button></div>`;
}

function hesapSayfa() {
  const hs = V.veri().hesaplar;
  return `${hs.map(h => {
    const ay = aydakiler(bugun().slice(0, 7)).filter(x => x.hesap === h.ad), harc = topla(ay, "gider"), s = sonrakiGun(h.sonOdemeGunu), dh = donemHarcama(h);
    if (h.tur === "kredi") { const b = kartBorcu(h);
      return `<div class="hesap-kart" data-hesap="${h.id}"><div class="ust-sat"><b>💳 ${esc(h.ad)}</b><span class="rozet">Kredi kartı</span></div>
        <div class="borc ${b > 0 ? "" : "yesil"}">${para(Math.max(0, b))}</div><div class="ipucu">Kayıtlara göre güncel borç${h.acilis ? "" : " (açılış borcu girilmedi)"}</div>
        ${h.limit ? `<div class="cubuk" style="margin-top:8px"><i class="${b / h.limit > .8 ? "asti" : ""}" style="width:${Math.min(100, Math.max(0, b / h.limit * 100))}%"></i></div><div class="satir"><span>Kullanılabilir</span><span>${para(h.limit - b, 1)}</span></div>` : ""}
        <div class="satir"><span>Bu ay harcama</span><span>${para(harc, 1)}</span></div>
        ${dh !== null ? `<div class="satir"><span>Bu dönem (kesimden beri)</span><span>${para(dh, 1)}</span></div>` : ""}
        <div class="satir"><span>Son ödeme</span><span>${s ? `${s.tarih.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${kalanYazi(s.kalan)}` : "girilmedi"}</span></div>
        <button class="btn tam kucuk" data-kart-ode="${h.id}">Borç ödemesi kaydet</button></div>`; }
    const bakiye = (+h.acilis || 0) + topla(islemler().filter(x => x.hesap === h.ad), "gelir") - islemler().filter(x => x.hesap === h.ad && x.tur === "gider" && x.yontem !== "Kredi kartı").reduce((s, x) => s + tl(x), 0);
    return `<div class="hesap-kart" data-hesap="${h.id}"><div class="ust-sat"><b>${h.tur === "nakit" ? "💵" : "🏦"} ${esc(h.ad)}</b><span class="rozet">${h.tur === "nakit" ? "Nakit" : "Banka"}</span></div>
      <div class="satir"><span>Bu ay harcama</span><span>${para(harc, 1)}</span></div><div class="satir"><span>Kayıtlara göre net hareket</span><span>${para(bakiye, 1)}</span></div></div>`;
  }).join("") || `<div class="bos">Henüz hesap yok.</div>`}
  <button class="btn tam" id="hesap-ekle">＋ Hesap / kart ekle</button>
  <p class="ipucu">Karta dokunup kesim günü, son ödeme günü, limit ve açılış borcunu girersen borç ve hatırlatmalar tam doğru çıkar.</p>`;
}

function raporSayfa() {
  const aylar = Array.from({ length: 6 }, (_, i) => ayKay(F.ay, i - 5));
  const v = aylar.map(a => { const l = aydakiler(a); return { a, gelir: topla(l, "gelir"), gider: topla(l, "gider") }; });
  const max = Math.max(1, ...v.flatMap(x => [x.gelir, x.gider])), W = 320, H = 130, gw = W / 6, bw = gw * .32;
  const bars = v.map((x, i) => { const hg = x.gelir / max * H, hd = x.gider / max * H, x0 = i * gw + gw * .16;
    return `<g data-ipucu="${ayAd(x.a)} • gelir ${fmt0.format(x.gelir)} • gider ${fmt0.format(x.gider)}"><rect x="${i * gw}" y="0" width="${gw}" height="${H}" fill="transparent"/>
      ${hg ? `<rect x="${x0}" y="${H - hg}" width="${bw}" height="${hg}" rx="3" fill="${RENK_GELIR}"/>` : ""}${hd ? `<rect x="${x0 + bw + 2}" y="${H - hd}" width="${bw}" height="${hd}" rx="3" fill="${RENK_GIDER}"/>` : ""}
      <text x="${i * gw + gw / 2}" y="${H + 14}" font-size="10" fill="#8b93a1" text-anchor="middle">${AYLAR[+x.a.slice(5) - 1].slice(0, 3)}</text></g>`; }).join("");
  const bu = aydakiler(F.ay).filter(x => x.tur === "gider"), once = aydakiler(ayKay(F.ay, -1)).filter(x => x.tur === "gider");
  const ob = Object.fromEntries(grupla(once, "kategori"));
  const yerler = grupla(bu.filter(x => x.karsi), "karsi").slice(0, 6);
  const yontem = grupla(bu, "yontem"), gt = topla(bu, "gider") || 1;
  const sayim = {}; for (const x of bu) sayim[x.karsi || x.aciklama] = (sayim[x.karsi || x.aciklama] || 0) + 1;
  return `${aySecici()}
  <div class="kart"><h3>Son 6 ay <small>dokun: ay detayı</small></h3><div class="grafik"><svg viewBox="0 -4 ${W} ${H + 20}"><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="#262b33"/>${bars}</svg></div>
    <div class="lejant"><span><i style="background:${RENK_GELIR}"></i>Gelir (sol)</span><span><i style="background:${RENK_GIDER}"></i>Gider (sağ)</span></div>
    <table class="tablo" style="margin-top:10px"><tr><th>Ay</th><th>Gelir</th><th>Gider</th><th>Net</th></tr>${v.map(x => `<tr><td>${ayAd(x.a)}</td><td>${para(x.gelir, 1)}</td><td>${para(x.gider, 1)}</td><td class="${x.gelir - x.gider >= 0 ? "yesil" : "kirmizi"}">${para(x.gelir - x.gider, 1)}</td></tr>`).join("")}</table></div>
  <div class="kart"><h3>Kategoriler: ${AYLAR[+F.ay.slice(5) - 1]} ve önceki ay</h3><table class="tablo"><tr><th>Kategori</th><th>${AYLAR[+F.ay.slice(5) - 1].slice(0, 3)}</th><th>${AYLAR[+ayKay(F.ay, -1).slice(5) - 1].slice(0, 3)}</th><th>Fark</th></tr>
    ${grupla(bu, "kategori").map(([k, t]) => { const o = ob[k] || 0; return `<tr><td>${IKON[k] || "•"} ${esc(k)}</td><td>${para(t, 1)}</td><td>${para(o, 1)}</td><td class="${t > o ? "kirmizi" : "yesil"}">${o ? (t > o ? "+" : "−") + "%" + Math.abs((t - o) / o * 100).toFixed(0) : "yeni"}</td></tr>`; }).join("") || `<tr><td colspan="4" class="soluk">Gider yok</td></tr>`}</table></div>
  <div class="kart"><h3>En çok harcadığın yerler</h3>${yerler.map(([k, t]) => `<div class="cubuk-sat"><span class="ad">${esc(k)} <span class="soluk">${sayim[k] || ""} kez</span></span><span class="tutar">${para(t, 1)}</span><div class="cubuk"><i style="width:${t / yerler[0][1] * 100}%"></i></div></div>`).join("") || `<div class="ipucu">Veri yok</div>`}</div>
  <div class="kart"><h3>Ödeme yöntemleri</h3>${yontem.map(([k, t]) => `<div class="cubuk-sat"><span class="ad">${esc(k)} <span class="soluk">%${(t / gt * 100).toFixed(0)}</span></span><span class="tutar">${para(t, 1)}</span><div class="cubuk"><i style="width:${t / gt * 100}%"></i></div></div>`).join("") || `<div class="ipucu">Veri yok</div>`}</div>`;
}

// grafiklerde dokun/üzerine gel → ipucu
function grafikBagla() {
  document.querySelectorAll(".grafik").forEach(g => {
    const goster = e => { const t = e.target.closest("[data-ipucu]"); let k = g.querySelector(".ipucu-kutu"); if (!t) { k?.remove(); return; }
      if (!k) { k = document.createElement("div"); k.className = "ipucu-kutu"; g.appendChild(k); }
      const r = g.getBoundingClientRect(), b = t.getBoundingClientRect(); k.textContent = t.dataset.ipucu;
      k.style.left = Math.min(r.width - 60, Math.max(60, b.left - r.left + b.width / 2)) + "px"; k.style.top = "0px"; };
    g.addEventListener("pointermove", goster); g.addEventListener("pointerdown", goster); g.addEventListener("pointerleave", () => g.querySelector(".ipucu-kutu")?.remove());
  });
}

// ---------- sheet (alt pencere) ----------
const ac = h => { $("#sheet").innerHTML = h; $("#perde").classList.remove("gizli"); };
const kapat = () => { $("#perde").classList.add("gizli"); dinleDur(); };
function bildir(m) { const b = $("#bildirim"); b.textContent = m; b.classList.remove("gizli"); clearTimeout(bildir.t); bildir.t = setTimeout(() => b.classList.add("gizli"), 2200); }

// Akıllı tahmin: geçmişte benzer açıklamalı işlem varsa kategori/hesap/yöntemi ondan al
const ANAHTAR_KAT = [[/taksi|uber|bitaksi|metro|otobüs|benzin|akaryakıt|otopark|marmaray|istanbulkart/, "Ulaşım"], [/şok|migros|a101|bim|carrefour|market|macro|file/, "Market"],
  [/starbucks|kahve|tchibo|espresso|kafe|cafe/, "Kafe / Yeme-İçme"], [/yemek|restoran|öğle|akşam yemeği|kahvaltı|burger|pizza|döner|kebap|yemeksepeti|getir/, "Yemek"],
  [/eczane|ilaç|doktor|hastane|diş/, "Sağlık"], [/kira/, "Kira"], [/aidat/, "Aidat"], [/fatura|elektrik|doğalgaz|su faturası|internet|turkcell|vodafone|türk telekom/, "Konut ve faturalar"],
  [/fırın|ekmek|simit|pastane/, "Gıda / Fırın"], [/tekel|alkol|bira|rakı|sigara|cips/, "Tekel / Alkol & Abur cubur"], [/pokemon|pokémon|booster|kart alımı|hugolizm|tcg|paket/, "HUGOLİZM.TCG"],
  [/parfüm|kuaför|berber|kozmetik/, "Kişisel bakım"], [/oyun parkı|çocuk|bebek|oyuncak/, "Çocuk"], [/nargile|maç|bar|lounge/, "Sosyal Yaşam / Kafe"], [/netflix|spotify|youtube|abonelik|sinema/, "Keyfi / eğlence"]];
function cozumle(metin) {
  const m = metin.toLocaleLowerCase("tr").trim(), r = {};
  const sayi = m.match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(?:bin)?/);
  if (sayi) { let s = sayi[1]; s = /\.\d{3}/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", "."); r.tutar = +s * (/\d\s*bin/.test(sayi[0]) ? 1000 : 1); }
  if (/maaş|gelir|kazanç|satış|tahsilat|para geldi|ödeme aldım|kripto çekim/.test(m)) r.tur = "gelir";
  if (/kart borcu|borç ödemesi|ekstre ödemesi|borcu ödedim|borcunu ödedim/.test(m)) r.tur = "kart_odeme";
  const h = V.veri().hesaplar.find(h => m.includes(h.ad.toLocaleLowerCase("tr"))); if (h) r.hesap = h.ad;
  if (/kredi/.test(m)) r.yontem = "Kredi kartı"; else if (/banka kart/.test(m)) r.yontem = "Banka kartı"; else if (/nakit/.test(m)) r.yontem = "Nakit"; else if (/havale|eft/.test(m)) r.yontem = "Havale / EFT"; else if (r.hesap && /kart/.test(m)) r.yontem = "Kredi kartı";
  let ac = m.replace(sayi?.[0] || "\u0000", " ").replace(/\b(lira|tl|₺|ile|ve|kartıyla|kartı ile|kartla|kart|kredi|banka|nakit|ödedim|harcadım|verdim|aldım|için|bugün|dün)\b/g, " ");
  if (r.hesap) ac = ac.replace(r.hesap.toLocaleLowerCase("tr"), " ");
  ac = ac.replace(/\s+/g, " ").trim(); r.aciklama = ac ? ac[0].toLocaleUpperCase("tr") + ac.slice(1) : "";
  if (/dün/.test(m)) { const d = new Date(Date.now() - 864e5); r.tarih = d.toISOString().slice(0, 10); }
  // geçmişten öğren
  const kel = ac.split(" ").filter(w => w.length >= 3);
  const once = [...islemler()].sort(siraFn("yeni")).find(x => kel.some(w => (x.aciklama + " " + x.karsi).toLocaleLowerCase("tr").includes(w)));
  if (once) { r.kategori = once.kategori; r.karsi ??= once.karsi; r.hesap ??= once.hesap; r.yontem ??= once.yontem; r.tur ??= once.tur; }
  if (!r.kategori && r.tur !== "gelir") r.kategori = ANAHTAR_KAT.find(([re]) => re.test(m))?.[1];
  return r;
}

let taslak = null;
function islemFormu(x) {
  taslak = x ? { ...x } : { tur: "gider", tarih: bugun(), tutar: "", aciklama: "", kategori: "", hesap: sonHesap().hesap, yontem: sonHesap().yontem, karsi: "", not: "", para: "TRY", kur: 1 };
  formCiz(!!x);
}
function sonHesap() { const s = [...islemler()].sort(siraFn("yeni")).find(x => x.tur === "gider"); return { hesap: s?.hesap || "", yontem: s?.yontem || "Kredi kartı" }; }
function formCiz(duzenle) {
  const t = taslak, d = V.veri();
  const katlar = t.tur === "gelir" ? d.kategoriler.gelir : t.tur === "kart_odeme" ? ["Kart borcu ödemesi"] : d.kategoriler.gider;
  const sik = {}; for (const x of islemler()) if (x.tur === t.tur) sik[x.kategori] = (sik[x.kategori] || 0) + 1;
  const kSira = [...katlar].sort((a, b) => (sik[b] || 0) - (sik[a] || 0));
  const hesaplar = d.hesaplar.filter(h => t.tur !== "kart_odeme" || h.tur === "kredi");
  ac(`<h2>${duzenle ? "İşlemi düzenle" : "Yeni işlem"}<button class="kapat" data-kapat>✕</button></h2>
    ${duzenle ? "" : `<div class="hizli"><input id="hizli" placeholder="Hızlı yaz: 450 öğle yemeği ING kredi" autocomplete="off"><button class="mik" id="mik" title="Sesle söyle">🎤</button></div><div class="ipucu" id="hizli-not" style="margin-top:4px">Yaz ya da söyle; tutarı, hesabı ve kategoriyi ben doldururum.</div>`}
    <div class="tur-sec">${[["gider", "Gider"], ["gelir", "Gelir"], ["kart_odeme", "Kart ödemesi"]].map(([k, a]) => `<button data-tur="${k}" class="${t.tur === k ? "secili" : ""}">${a}</button>`).join("")}</div>
    <input class="tutar-gir" id="f-tutar" inputmode="decimal" placeholder="0 ₺" value="${t.tutar || ""}">
    <label>Açıklama</label><input id="f-aciklama" value="${esc(t.aciklama)}" placeholder="Örn. ŞOK Market alışverişi">
    ${t.tur === "kart_odeme" ? "" : `<label>Kategori</label><div class="cipler sar" id="f-kat">${kSira.map(k => `<button class="cip ${t.kategori === k ? "secili" : ""}" data-kat="${esc(k)}">${IKON[k] || (t.tur === "gelir" ? "💰" : "•")} ${esc(k)}</button>`).join("")}<button class="cip" data-kat-yeni>＋ Yeni</button></div>`}
    <label>${t.tur === "kart_odeme" ? "Hangi kartın borcu" : "Hesap"}</label><div class="cipler sar">${hesaplar.map(h => `<button class="cip ${t.hesap === h.ad ? "secili" : ""}" data-hes="${esc(h.ad)}">${esc(h.ad)}</button>`).join("")}${t.tur === "gelir" ? `<button class="cip ${t.hesap === "Belirtilmedi" ? "secili" : ""}" data-hes="Belirtilmedi">Belirtilmedi</button>` : ""}</div>
    ${t.tur === "gider" ? `<label>Ödeme yöntemi</label><div class="cipler sar">${V.YONTEMLER.map(y => `<button class="cip ${t.yontem === y ? "secili" : ""}" data-yon="${y}">${y}</button>`).join("")}</div>` : ""}
    <div class="iki"><div><label>Tarih</label><input id="f-tarih" type="date" value="${t.tarih}"></div><div><label>${t.tur === "gelir" ? "Kimden" : "Nereye / kime"}</label><input id="f-karsi" value="${esc(t.karsi)}" placeholder="Örn. Starbucks"></div></div>
    <label>Not</label><input id="f-not" value="${esc(t.not)}" placeholder="İsteğe bağlı">
    <div class="btn-sira">${duzenle ? `<button class="btn tehlike" id="f-sil">Sil</button>` : ""}<button class="btn ana" id="f-kaydet">Kaydet</button></div>`);
  if (!duzenle) setTimeout(() => $("#hizli")?.focus(), 50);
}
function formOku() { taslak.tutar = parseFloat(String($("#f-tutar").value).replace(/\./g, "").replace(",", ".")) || 0; if (/^\d+\.\d{1,2}$/.test($("#f-tutar").value)) taslak.tutar = +$("#f-tutar").value;
  taslak.aciklama = $("#f-aciklama").value.trim(); taslak.tarih = $("#f-tarih").value || bugun(); taslak.karsi = $("#f-karsi").value.trim(); taslak.not = $("#f-not").value.trim(); }
function hizliUygula(metin) {
  formOku(); const r = cozumle(metin);
  Object.assign(taslak, Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== "")));
  if (taslak.tur === "kart_odeme") { taslak.kategori = "Kart borcu ödemesi"; taslak.aciklama ||= `${taslak.hesap} kredi kartı borç ödemesi`; }
  const h = metin; formCiz(false); $("#hizli").value = h;
  $("#hizli-not").innerHTML = r.tutar ? `✓ ${fmt.format(r.tutar)}${taslak.kategori ? " • " + esc(taslak.kategori) : ""}${taslak.hesap ? " • " + esc(taslak.hesap) : ""}. Kontrol et, Kaydet'e bas.` : "Tutarı anlayamadım, aşağıya yazabilirsin.";
}
// Sesle giriş (tarayıcının konuşma tanıması, Türkçe)
let tanima = null;
function dinle() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return bildir("Bu tarayıcı sesle girişi desteklemiyor");
  if (tanima) return dinleDur();
  tanima = new SR(); tanima.lang = "tr-TR"; tanima.interimResults = true;
  $("#mik").classList.add("dinliyor"); $("#hizli-not").textContent = "Dinliyorum… örn. “ING kredi kartıyla 450 lira öğle yemeği”";
  tanima.onresult = e => { const s = [...e.results].map(r => r[0].transcript).join(" "); $("#hizli").value = s; if (e.results[e.results.length - 1].isFinal) hizliUygula(s); };
  tanima.onend = () => { tanima = null; $("#mik")?.classList.remove("dinliyor"); };
  tanima.start();
}
function dinleDur() { try { tanima?.stop(); } catch { } tanima = null; }
function islemKaydet() {
  formOku(); const t = taslak;
  if (!(t.tutar > 0)) return bildir("Tutar gir");
  if (t.tur !== "kart_odeme" && !t.kategori) return bildir("Kategori seç");
  if (t.tur === "kart_odeme") { t.kategori = "Kart borcu ödemesi"; if (!t.hesap) return bildir("Hangi kartın borcu?"); t.aciklama ||= `${t.hesap} kredi kartı borç ödemesi`; }
  if (t.tur === "gelir") delete t.yontem;
  const { id, olusturma, g, ...d } = t;
  if (id) V.guncelle("islemler", id, d); else V.ekle("islemler", d);
  if (t.hesap && t.hesap !== "Belirtilmedi" && !V.veri().hesaplar.some(h => h.ad === t.hesap)) V.ekle("hesaplar", { ad: t.hesap, tur: "kredi", acilis: 0 });
  kapat(); ciz(); bildir(id ? "Güncellendi" : `Kaydedildi: ${fmt.format(t.tutar)}`);
}

function hesapFormu(h) {
  h ||= { ad: "", tur: "kredi", acilis: 0, kesimGunu: "", sonOdemeGunu: "", limit: "" };
  ac(`<h2>${h.id ? esc(h.ad) : "Yeni hesap / kart"}<button class="kapat" data-kapat>✕</button></h2>
    <label>Ad</label><input id="h-ad" value="${esc(h.ad)}" placeholder="Örn. ING">
    <label>Tür</label><select id="h-tur"><option value="kredi" ${h.tur === "kredi" ? "selected" : ""}>Kredi kartı</option><option value="banka" ${h.tur === "banka" ? "selected" : ""}>Banka hesabı</option><option value="nakit" ${h.tur === "nakit" ? "selected" : ""}>Nakit</option></select>
    <label id="h-acilis-et">${h.tur === "kredi" ? "Açılış borcu (kayıtlardan önceki borç, ₺)" : "Açılış bakiyesi (₺)"}</label><input id="h-acilis" inputmode="decimal" value="${h.acilis || ""}">
    <div class="iki"><div><label>Hesap kesim günü</label><input id="h-kesim" type="number" min="1" max="31" value="${h.kesimGunu || ""}"></div><div><label>Son ödeme günü</label><input id="h-son" type="number" min="1" max="31" value="${h.sonOdemeGunu || ""}"></div></div>
    <label>Kart limiti (₺)</label><input id="h-limit" inputmode="decimal" value="${h.limit || ""}">
    <div class="btn-sira">${h.id ? `<button class="btn tehlike" id="h-sil" data-id="${h.id}">Sil</button>` : ""}<button class="btn ana" id="h-kaydet" data-id="${h.id || ""}">Kaydet</button></div>`);
}
const sayiOku = s => parseFloat(String(s).replace(/\./g, "").replace(",", ".")) || 0;
function butceFormu(b) {
  const d = V.veri(), var_ = new Set(d.butceler.map(x => x.kategori));
  const son3 = [1, 2, 3].map(i => ayKay(bugun().slice(0, 7), -i));
  ac(`<h2>${b ? "Bütçeyi düzenle" : "Bütçe ekle"}<button class="kapat" data-kapat>✕</button></h2>
    <label>Kategori</label><select id="b-kat" ${b ? "disabled" : ""}>${d.kategoriler.gider.filter(k => b ? k === b.kategori : !var_.has(k)).map(k => `<option>${esc(k)}</option>`).join("")}</select>
    <label>Aylık limit (₺)</label><input id="b-limit" inputmode="decimal" value="${b?.limit || ""}">
    <div class="ipucu" id="b-ort"></div>
    <div class="btn-sira">${b ? `<button class="btn tehlike" id="b-sil" data-id="${b.id}">Sil</button>` : ""}<button class="btn ana" id="b-kaydet" data-id="${b?.id || ""}">Kaydet</button></div>`);
  const ortYaz = () => { const k = $("#b-kat").value, o = son3.map(a => topla(aydakiler(a).filter(x => x.kategori === k), "gider")); const say = o.filter(Boolean).length;
    $("#b-ort").textContent = say ? `Son aylarda bu kategoride ortalama ${fmt0.format(o.reduce((a, b) => a + b, 0) / say)} harcamışsın.` : ""; };
  ortYaz(); $("#b-kat").onchange = ortYaz;
}
function duzenliFormu(dz) {
  dz ||= { ad: "", tutar: "", gun: 1, kategori: "Kira", hesap: "", yontem: "Havale / EFT" };
  const d = V.veri();
  ac(`<h2>${dz.id ? "Düzenli ödemeyi düzenle" : "Düzenli ödeme ekle"}<button class="kapat" data-kapat>✕</button></h2>
    <label>Ad</label><input id="d-ad" value="${esc(dz.ad)}" placeholder="Örn. Ev kirası, Netflix">
    <div class="iki"><div><label>Tutar (₺)</label><input id="d-tutar" inputmode="decimal" value="${dz.tutar}"></div><div><label>Her ayın kaçı</label><input id="d-gun" type="number" min="1" max="31" value="${dz.gun}"></div></div>
    <label>Kategori</label><select id="d-kat">${d.kategoriler.gider.map(k => `<option ${k === dz.kategori ? "selected" : ""}>${esc(k)}</option>`).join("")}</select>
    <div class="iki"><div><label>Hesap</label><select id="d-hesap"><option value="">—</option>${d.hesaplar.map(h => `<option ${h.ad === dz.hesap ? "selected" : ""}>${esc(h.ad)}</option>`).join("")}</select></div>
    <div><label>Yöntem</label><select id="d-yon">${V.YONTEMLER.map(y => `<option ${y === dz.yontem ? "selected" : ""}>${y}</option>`).join("")}</select></div></div>
    <div class="btn-sira">${dz.id ? `<button class="btn tehlike" id="d-sil" data-id="${dz.id}">Sil</button>` : ""}<button class="btn ana" id="d-kaydet" data-id="${dz.id || ""}">Kaydet</button></div>`);
}
function butceOner() {
  const son3 = [1, 2, 3].map(i => ayKay(bugun().slice(0, 7), -i)).concat(bugun().slice(0, 7));
  const top = {}; for (const a of son3) for (const [k, v] of grupla(aydakiler(a).filter(x => x.tur === "gider"), "kategori")) top[k] = (top[k] || 0) + v;
  // veri olan ay sayısına göre aylık ortalama; %10 pay bırakıp yuvarla
  const ayS = son3.filter(a => aydakiler(a).length).length || 1;
  const oneri = Object.entries(top).map(([k, v]) => [k, Math.ceil(v / ayS * 1.1 / 250) * 250]).filter(([, v]) => v >= 500).sort((a, b) => b[1] - a[1]);
  ac(`<h2>Bütçe önerisi<button class="kapat" data-kapat>✕</button></h2><div class="ipucu">Son aylardaki harcamalarına %10 pay ekleyip yuvarladım. İstediğini işaretle, sonra her birini düzenleyebilirsin.</div>
    ${oneri.map(([k, v]) => `<label style="display:flex;gap:10px;align-items:center;color:var(--yazi);font-size:14px"><input type="checkbox" checked data-oner="${esc(k)}" data-limit="${v}" style="width:auto">${IKON[k] || "•"} ${esc(k)} <b style="margin-left:auto">${fmt0.format(v)}</b></label>`).join("") || `<div class="bos">Öneri için yeterli veri yok.</div>`}
    <button class="btn ana tam" id="oner-kaydet">Seçilenleri ekle</button>`);
}

function ayarSayfa() {
  const bd = B.bulutDurum(), d = V.veri();
  ac(`<h2>Ayarlar<button class="kapat" data-kapat>✕</button></h2>
    <div class="kart"><h3>Bulut senkronu</h3><div class="bulut-durum"><span class="nokta ${bd.bagli ? "acik" : bd.hata ? "hata" : ""}"></span><b>${esc(bd.yazi)}</b></div>
      ${bd.hata ? `<div class="ipucu">${esc(bd.hata)}</div>` : ""}<div class="ipucu">Telefon ve bilgisayarda aynı veriler. Veriler sadece senin hesabınla açılır.</div>
      ${!B.bulutAyar().url ? `<label>Supabase proje adresi</label><input id="sb-url" placeholder="https://xxxx.supabase.co"><label>Anon public anahtar</label><input id="sb-anahtar" placeholder="eyJhbGciOi…"><button class="btn ana tam" id="sb-bagla">Bağla</button>`
      : !bd.bagli ? `<label>E-posta</label><input id="sb-eposta" type="email" autocomplete="username"><label>Şifre</label><input id="sb-sifre" type="password" autocomplete="current-password"><div class="btn-sira"><button class="btn ana" id="sb-giris">Giriş yap</button></div>`
      : `<div class="btn-sira"><button class="btn" id="sb-senkron">Şimdi eşitle</button><button class="btn" id="sb-cikis">Çıkış</button></div>`}</div>
    <div class="kart"><h3>Yedek <small>${d.islemler.length} işlem</small></h3><div class="btn-sira"><button class="btn" id="yedek-indir">Yedek indir</button><button class="btn" id="yedek-yukle">Yedek yükle</button></div>
      <div class="ipucu" style="margin-top:6px">Eski FIN360 yedeği ya da aktarım dosyası da yüklenebilir; var olan işlemler tekrar eklenmez.</div><input type="file" id="yedek-dosya" accept=".json,application/json" hidden></div>
    <div class="kart"><h3>Kategoriler</h3><div class="ipucu">Gider: ${d.kategoriler.gider.length} • Gelir: ${d.kategoriler.gelir.length}. Yeni kategori, işlem eklerken “＋ Yeni” ile eklenir.</div></div>
    <p class="ipucu" style="text-align:center">FIN360 ${SURUM}</p>`);
}

// ---------- olaylar ----------
document.addEventListener("click", async e => {
  const t = e.target.closest("button, [data-islem], [data-hesap], [data-butce], [data-duzenli], [data-kat-git], [data-git-link], [data-kapat], #perde");
  if (!t) return;
  if (t.id === "perde" && e.target.id !== "perde") return;
  const ds = t.dataset;
  if (t.id === "perde" || "kapat" in ds) return kapat();
  if (ds.git || ds.gitLink) { e.preventDefault(); F.sayfa = ds.git || ds.gitLink; filtreKaydet(); ciz(); scrollTo(0, 0); return; }
  if (ds.ay) { F.ay = ayKay(F.ay, +ds.ay); ciz(); return; }
  if (ds.f) { F[ds.f] = ds.v; filtreKaydet(); ciz(); return; }
  if ("katGit" in ds) { F.sayfa = "islemler"; F.kategori = ds.katGit; F.tur = "gider"; filtreKaydet(); ciz(); scrollTo(0, 0); return; }
  if (ds.islem) return islemFormu(islemler().find(x => x.id === ds.islem));
  if (ds.kartOde) { const h = V.veri().hesaplar.find(x => x.id === ds.kartOde); taslak = { tur: "kart_odeme", tarih: bugun(), tutar: Math.max(0, Math.round(kartBorcu(h) * 100) / 100) || "", aciklama: `${h.ad} kredi kartı borç ödemesi`, kategori: "Kart borcu ödemesi", hesap: h.ad, yontem: "Havale / EFT", karsi: "", not: "", para: "TRY", kur: 1 }; formCiz(false); return; }
  if (ds.hesap) return hesapFormu(V.veri().hesaplar.find(x => x.id === ds.hesap));
  if (ds.butce) return butceFormu(V.veri().butceler.find(x => x.id === ds.butce));
  if (ds.duzenli) return duzenliFormu(V.veri().duzenli.find(x => x.id === ds.duzenli));
  if (ds.isle) { const d = V.veri().duzenli.find(x => x.id === ds.isle);
    V.ekle("islemler", { tur: "gider", tarih: bugun(), tutar: +d.tutar, para: "TRY", kur: 1, aciklama: d.ad, kategori: d.kategori, hesap: d.hesap, yontem: d.yontem, karsi: "", not: "Düzenli ödeme" });
    V.guncelle("duzenli", d.id, { sonAy: bugun().slice(0, 7) }); ciz(); bildir(`${d.ad} kaydedildi`); return; }
  // işlem formu
  if (ds.tur) { formOku(); taslak.tur = ds.tur; taslak.kategori = ds.tur === "kart_odeme" ? "Kart borcu ödemesi" : ""; formCiz(!!taslak.id); return; }
  if (ds.kat !== undefined) { formOku(); taslak.kategori = ds.kat; formCiz(!!taslak.id); return; }
  if ("katYeni" in ds) { const ad = prompt("Yeni kategori adı"); if (ad?.trim()) { V.kategoriEkle(taslak.tur === "gelir" ? "gelir" : "gider", ad.trim()); formOku(); taslak.kategori = ad.trim(); formCiz(!!taslak.id); } return; }
  if (ds.hes !== undefined) { formOku(); taslak.hesap = ds.hes; const h = V.veri().hesaplar.find(x => x.ad === ds.hes); if (h && taslak.tur === "gider") taslak.yontem = h.tur === "kredi" ? "Kredi kartı" : h.tur === "nakit" ? "Nakit" : "Banka kartı"; formCiz(!!taslak.id); return; }
  if (ds.yon) { formOku(); taslak.yontem = ds.yon; formCiz(!!taslak.id); return; }
  switch (t.id) {
    case "fab": return islemFormu();
    case "mik": return dinle();
    case "f-kaydet": return islemKaydet();
    case "f-sil": if (confirm("Bu işlem silinsin mi?")) { V.sil("islemler", taslak.id); kapat(); ciz(); bildir("Silindi"); } return;
    case "btn-ayar": return ayarSayfa();
    case "btn-gizle": F.gizli = !F.gizli; filtreKaydet(); ciz(); return;
    case "hesap-ekle": return hesapFormu();
    case "h-kaydet": { const ad = $("#h-ad").value.trim(); if (!ad) return bildir("Ad gir");
      const d = { ad, tur: $("#h-tur").value, acilis: sayiOku($("#h-acilis").value), kesimGunu: +$("#h-kesim").value || null, sonOdemeGunu: +$("#h-son").value || null, limit: sayiOku($("#h-limit").value) || null };
      if (ds.id) { const eski = V.veri().hesaplar.find(x => x.id === ds.id).ad; V.guncelle("hesaplar", ds.id, d);
        if (eski !== ad) for (const x of islemler().filter(x => x.hesap === eski)) V.guncelle("islemler", x.id, { hesap: ad }); }
      else V.ekle("hesaplar", d); kapat(); ciz(); return; }
    case "h-sil": if (confirm("Hesap silinsin mi? İşlemler silinmez.")) { V.sil("hesaplar", ds.id); kapat(); ciz(); } return;
    case "butce-ekle": return butceFormu();
    case "butce-oner": return butceOner();
    case "oner-kaydet": document.querySelectorAll("[data-oner]:checked").forEach(c => V.ekle("butceler", { kategori: c.dataset.oner, limit: +c.dataset.limit })); kapat(); ciz(); return;
    case "b-kaydet": { const l = sayiOku($("#b-limit").value); if (!l) return bildir("Limit gir");
      if (ds.id) V.guncelle("butceler", ds.id, { limit: l }); else V.ekle("butceler", { kategori: $("#b-kat").value, limit: l }); kapat(); ciz(); return; }
    case "b-sil": V.sil("butceler", ds.id); kapat(); ciz(); return;
    case "duzenli-ekle": return duzenliFormu();
    case "d-kaydet": { const ad = $("#d-ad").value.trim(), tutar = sayiOku($("#d-tutar").value); if (!ad || !tutar) return bildir("Ad ve tutar gir");
      const d = { ad, tutar, gun: Math.min(31, Math.max(1, +$("#d-gun").value || 1)), kategori: $("#d-kat").value, hesap: $("#d-hesap").value, yontem: $("#d-yon").value };
      if (ds.id) V.guncelle("duzenli", ds.id, d); else V.ekle("duzenli", d); kapat(); ciz(); return; }
    case "d-sil": V.sil("duzenli", ds.id); kapat(); ciz(); return;
    case "yedek-indir": return V.yedekIndir();
    case "yedek-yukle": return $("#yedek-dosya").click();
  }
  bulutTikla(t.id);
});
async function bulutTikla(id) {
  try {
    if (id === "sb-bagla") { B.bulutKaydetAyar($("#sb-url").value, $("#sb-anahtar").value); await B.bulutBaslat(); ayarSayfa(); }
    if (id === "sb-giris") { await B.bulutBaslat(); await B.girisYap($("#sb-eposta").value.trim(), $("#sb-sifre").value); await senkron(); ayarSayfa(); }
    if (id === "sb-cikis") { await B.cikisYap(); ayarSayfa(); }
    if (id === "sb-senkron") { await senkron(); bildir("Eşitlendi"); ayarSayfa(); }
  } catch (er) { bildir(er.message || "Hata"); }
}
document.addEventListener("change", async e => {
  if (e.target.dataset.fs) { F[e.target.dataset.fs] = e.target.value; filtreKaydet(); const y = ciz(); scrollTo(0, y); }
  if (e.target.id === "h-tur") $("#h-acilis-et").textContent = e.target.value === "kredi" ? "Açılış borcu (kayıtlardan önceki borç, ₺)" : "Açılış bakiyesi (₺)";
  if (e.target.id === "yedek-dosya" && e.target.files[0]) { try { const n = await V.yedekYukle(e.target.files[0]); kapat(); ciz(); bildir(`${n} yeni işlem eklendi`); } catch (er) { bildir(er.message); } }
});
document.addEventListener("input", e => { if (e.target.id === "ara") { F.ara = e.target.value; $("#liste").innerHTML = islemListeHtml(); } });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "hizli" && e.target.value.trim()) { e.preventDefault(); hizliUygula(e.target.value); } });

// ---------- bulut ----------
let senkronda = false;
async function senkron() {
  if (senkronda || !B.bulutDurum().bagli) return; senkronda = true;
  try { const uzak = await B.bulutOku(); const r = V.birlestir(uzak?.veri || null); if (r.yerelDegisti) ciz(); if (r.yazGerek) B.bulutaYaz(V.veri(), true); }
  finally { senkronda = false; }
}
function bulutEtiket() { const b = B.bulutDurum(); $("#bulut-etiket").textContent = b.bagli ? "☁ " + b.yazi.replace(/^Bağlı: .*/, "Bulut bağlı") : "Kişisel finans • bu cihazda"; }

async function basla() {
  V.yukle(); V.hesaplariTamamla();
  V.degisince(() => B.bulutaYaz(V.veri()));
  B.durumDegisince(bulutEtiket);
  ciz(); bulutEtiket();
  try { if (await B.bulutBaslat()) { await senkron(); setInterval(senkron, 60000); document.addEventListener("visibilitychange", () => { if (!document.hidden) senkron(); }); } } catch (er) { console.warn("bulut", er); }
  bulutEtiket();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => { });
}
basla();
