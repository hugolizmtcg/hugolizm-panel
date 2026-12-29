import * as V from "./veri.js";
import * as K from "./katalog.js";
import { kurYukle, guncelKur, kurBilgi, fTL, fUSD, tlYap } from "./kur.js";
import { dinle, cozumle, sesVar } from "./ses.js";
import * as B from "./bulut.js";
import { gradedFiyat } from "./graded.js";
import { kartiOku } from "./tara.js";
import * as G from "./gecmis.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const bugun = () => new Date().toISOString().slice(0, 10);
let aktifSayfa = "koleksiyon";
const filtre = { kartDurum: "elimde", kartKonum: "hepsi", kartArama: "", sealedDurum: "hepsi", kolTip: "kart", kolMod: "hepsi", masterMod: "hepsi", slabDurum: "elimde", slabSirket: "hepsi",
  dil: "hepsi", siraKart: "deger_az", siraSlab: "deger_az", siraSealed: "deger_az", siraIstek: "yeni", siraMaster: "tamam_az", siraMasterDetay: "numara" };
// dil + sıralama tercihleri kalıcı (cihazda) saklanır
const KALICI = ["dil", "siraKart", "siraSlab", "siraSealed", "siraIstek", "siraMaster", "siraMasterDetay"];
try { const k = JSON.parse(localStorage.getItem("hugolizm-filtre") || "{}"); for (const a of KALICI) if (k[a]) filtre[a] = k[a]; } catch {}
const filtreKaydet = () => localStorage.setItem("hugolizm-filtre", JSON.stringify(Object.fromEntries(KALICI.map(a => [a, filtre[a]]))));
// ---------- dil filtresi (İngilizce / Japonca) — her listede ortak
const dilOf = urunId => K.urun(urunId)?.dil || "EN";
const dilUyar = urunId => K.oyun() === "op" || filtre.dil === "hepsi" || dilOf(urunId) === filtre.dil;
const DIL_AD = { hepsi: "Tüm diller", EN: "🇬🇧 İngilizce", JP: "🇯🇵 Japonca" };
// ---------- sıralama: seçenek = [anahtar, etiket, değer-fonksiyonu, yön(1 artan, -1 azalan)]
function sirala(liste, alan, secenekler) {
  const s = secenekler.find(x => x[0] === filtre[alan]) || secenekler[0]; const [, , f, yon] = s;
  if (!f) return liste;
  return liste.map((x, i) => ({ x, i, v: f(x) })).sort((a, b) => {
    const av = a.v, bv = b.v, ab = av == null || av === "" || Number.isNaN(av), bb = bv == null || bv === "" || Number.isNaN(bv);
    if (ab || bb) return ab && bb ? a.i - b.i : ab ? 1 : -1;   // değeri olmayanlar hep sonda
    const c = typeof av === "string" ? av.localeCompare(bv, "tr") : av - bv;
    return (c * yon) || a.i - b.i;
  }).map(o => o.x);
}
function aracBar(alan, secenekler, dilYok = false) {
  const dil = dilYok || K.oyun() === "op" ? "" : `<div class="chip-sira">${Object.entries(DIL_AD).map(([d, ad]) => `<button class="chip ${filtre.dil === d ? "aktif" : ""}" data-filtre="dil" data-deger="${d}">${ad}</button>`).join("")}</div>`;
  const sira = secenekler ? `<label class="sira-kutu"><span>↕ Sırala</span><select data-sira="${alan}">${secenekler.map(([k, ad]) => `<option value="${k}" ${filtre[alan] === k ? "selected" : ""}>${ad}</option>`).join("")}</select></label>` : "";
  return `<div class="arac-bar">${dil}${sira}</div>`;
}
// Filtre ve sıralama tek düğmenin arkasında durur; hangi süzgeçlerin açık olduğu yanında yazar
let suzAcik = false;
function suzgec(icerik, etkin, ozet, sag = "") {
  const n = etkin.filter(Boolean).length;
  return `<div class="suz"><button class="chip suz-ac ${suzAcik ? "acik" : ""}" data-suz aria-expanded="${suzAcik}">Filtrele ve sırala${n ? ` <b>${n}</b>` : ""} <i>▾</i></button><span class="suz-ozet">${ozet.filter(Boolean).map(esc).join(" • ")}</span>${sag}</div>${suzAcik ? `<div class="suz-ic">${icerik}</div>` : ""}`;
}
const dilOzet = () => K.oyun() === "op" || filtre.dil === "hepsi" ? "" : DIL_AD[filtre.dil];
const siraOzet = (alan, l) => (l.find(x => x[0] === filtre[alan]) || l[0])[1];
const paylasTus = (tur, hedef, tip = "") => `<button class="chip paylas-kucuk" data-paylas-tur="${tur}" data-paylas-hedef="${esc(hedef)}"${tip ? ` data-paylas-tip="${tip}"` : ""}>🔗 Paylaş</button>`;
// Kartlar / Slabs / Kapalı tek "Ürünlerim" sekmesinde, üstteki seçiciyle ayrı ayrı durur
const URUN = [["kartlar", "🃏 Kartlar"], ["slab", "🏆 Slablar"], ["sealed", "📦 Kapalı"]];
const urunMu = s => URUN.some(x => x[0] === s);
const urunSec = () => `<div class="para-sec tip-sec">${URUN.map(([g, ad]) => `<button data-urun="${g}" class="${aktifSayfa === g ? "aktif" : ""}">${ad}</button>`).join("")}</div>`;
const tarihOf = x => x.olusturma || x.alisTarih || "";
const adOf = (x, u) => (u?.ad || x.ad || "").toLocaleLowerCase("tr");

function bildir(m) { const b = $("#bildirim"); b.textContent = m; b.classList.remove("gizli"); clearTimeout(bildir.t); bildir.t = setTimeout(() => b.classList.add("gizli"), 2200); }
function sheetAc(html, kur) { $("#sheet").innerHTML = `<div class="tutamak"></div>` + html; $("#perde").classList.remove("gizli"); kur?.($("#sheet")); }
function sheetKapat() { $("#perde").classList.add("gizli"); $("#sheet").innerHTML = ""; }
$("#perde").addEventListener("click", e => { if (e.target.id === "perde") sheetKapat(); });

// ---------- resimler: kendi fotoğrafı > TCGplayer küçük > TCGplayer büyük > yer tutucu
const YER_TUTUCU = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="16" fill="#1e1e1e"/><text x="100" y="95" font-size="54" text-anchor="middle">📦</text><text x="100" y="140" font-size="16" fill="#9a9a9a" text-anchor="middle" font-family="sans-serif">Görsel yok</text></svg>`);
window.resimHata = img => { const y = img.dataset.y; if (y) { img.removeAttribute("data-y"); img.src = y; } else { img.onerror = null; img.src = YER_TUTUCU; } };
const RS = (id, buyuk = false, foto = null) => foto ? `src="${foto}"` : `src="${K.resim(id, buyuk)}" data-y="${buyuk ? YER_TUTUCU : K.resim(id, true)}" onerror="resimHata(this)"`;
// kendi fotoğrafı: küçültüp (en fazla 480px) JPEG veri adresi olarak sakla
function logoKucult(dosya) {
  return new Promise((ok, hata) => { const img = new Image(); img.onload = () => { const o = Math.min(1, 200 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * o); c.height = Math.round(img.height * o); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); let d = c.toDataURL("image/webp", 0.85); if (!d.startsWith("data:image/webp")) d = c.toDataURL("image/png"); ok(d); }; img.onerror = hata; img.src = URL.createObjectURL(dosya); });
}
const logoGecerli = l => typeof l === "string" && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(l);
function fotoKucult(dosya) {
  return new Promise((ok, hata) => { const img = new Image(); img.onload = () => { const o = Math.min(1, 480 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * o); c.height = Math.round(img.height * o); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL("image/jpeg", 0.72)); }; img.onerror = hata; img.src = URL.createObjectURL(dosya); });
}

// ---------- hesaplar
// ---------- görüntü para birimi (₺ / $). Alışlar alış günündeki kurla çevrilir.
let MOD = localStorage.getItem("hugolizm-para") || "TRY";
const cv = (t, p, kurAn) => (t == null ? null : MOD === "TRY" ? tlYap(t, p, kurAn) : p === "USD" ? t : t / (kurAn || guncelKur()));
const pv = usd => (usd == null ? null : MOD === "TRY" ? usd * guncelKur() : usd);
const fP = n => (MOD === "TRY" ? fTL(n) : fUSD(n));
const fDiger = n => (n == null ? "—" : MOD === "TRY" ? fUSD(n / guncelKur()) : fTL(n * guncelKur()));
// ---------- portföyler (binder/dosya). "hepsi" = tüm portföyler birlikte
let PF = localStorage.getItem("hugolizm-portfoy") || "hepsi";
const portfoyler = () => (V.veri().ayar.portfoyler?.length ? V.veri().ayar.portfoyler : ["Ana portföy"]);
const pfAd = x => (x.portfoy && portfoyler().includes(x.portfoy) ? x.portfoy : portfoyler()[0]);
const pfIcinde = x => PF === "hepsi" || pfAd(x) === PF;
// Oyun alanı: Pokémon (pk) / One Piece (op). Ürünün oyunu kataloğundan gelir; her liste sadece aktif oyunu gösterir.
const oyunOf = id => K.urun(id)?.oyun || "pk";
const oyundaMi = x => oyunOf(x.urunId) === K.oyun();
const tumKartlarF = () => V.veri().kartlar.filter(x => pfIcinde(x) && oyundaMi(x));
const kartlarF = () => tumKartlarF().filter(k => !slabMi(k));
const slablarF = () => tumKartlarF().filter(slabMi);
const sealedF = () => V.veri().sealed.filter(x => pfIcinde(x) && oyundaMi(x));
// Sekmeye göre portföyler: kartlar sekmesinde sadece kartı olan portföyler, slablarda slabı olanlar, kapalıda kapalı ürünü olanlar.
// Hiç kaydı olmayan (yeni açılmış) portföyler her yerde görünür; seçili olan da hep görünür.
function pfSekmeTipi() {
  if (aktifSayfa === "kartlar") return "kart";
  if (aktifSayfa === "slab" || aktifSayfa === "sealed") return aktifSayfa;
  if (aktifSayfa === "koleksiyon") return filtre.kolTip || "kart";
  return null;
}
function pfGorunen() {
  const l = portfoyler(), tip = pfSekmeTipi(); if (!tip) return l;
  const d = V.veri(), sayac = {}, ekle = (x, t) => { const p = pfAd(x); (sayac[p] ||= new Set()).add(t); };
  for (const k of d.kartlar) if (oyundaMi(k)) ekle(k, slabMi(k) ? "slab" : "kart");
  for (const s of d.sealed) if (oyundaMi(s)) ekle(s, "sealed");
  return l.filter(p => p === PF || !sayac[p] || sayac[p].has(tip));
}
function pfBar() {
  const t = portfoyler(), l = pfGorunen(); if (t.length < 2 && PF === "hepsi") return `<div class="chip-sira pf-sira"><span class="pf-etiket">Portföy:</span><button class="chip aktif">${esc(t[0])}</button><button class="chip" data-git-ayar="1">＋ Yeni portföy</button></div>`;
  return `<div class="chip-sira pf-sira"><span class="pf-etiket">Portföy:</span><button class="chip ${PF === "hepsi" ? "aktif" : ""}" data-pf="hepsi">Tümü</button>${l.map(x => `<button class="chip ${PF === x ? "aktif" : ""}" data-pf="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
}
// ---------- slab (graded) kartlar: kartlar içinde k.slab = { sirket, not, sertNo }; kartlardan HER YERDE ayrı tutulur
const SIRKETLER = [["PSA", "PSA"], ["BGS", "Beckett (BGS)"], ["CGC", "CGC"], ["SGC", "SGC"], ["ACE", "ACE"], ["TAG", "TAG"], ["ARS", "ARS"], ["AGS", "AGS"], ["Diğer", "Diğer"]];
const NOTLAR = ["10 Black Label", "10 Pristine", "10", "9.5", "9", "8.5", "8", "7.5", "7", "6.5", "6", "5.5", "5", "4.5", "4", "3.5", "3", "2.5", "2", "1.5", "1"];
const NOT_KELIME = { "10": "GEM MINT", "9.5": "GEM MINT", "9": "MINT", "8.5": "NM-MT+", "8": "NM-MT", "7.5": "NM+", "7": "NM", "6.5": "EX-MT+", "6": "EX-MT", "5.5": "EX+", "5": "EX", "4.5": "VG-EX+", "4": "VG-EX", "3.5": "VG+", "3": "VG", "2.5": "GOOD+", "2": "GOOD", "1.5": "FAIR", "1": "POOR" };
const PSA_KELIME = { "10": "GEM MT", "9": "MINT", "8": "NM-MT", "7": "NM", "6": "EX-MT", "5": "EX", "4": "VG-EX", "3": "VG", "2": "GOOD", "1": "PR" };
const notKelime = (sirket, not) => /Black/.test(not) ? "BLACK LABEL" : /Pristine/.test(not) ? "PRISTINE" : (sirket === "PSA" && PSA_KELIME[not]) || (sirket === "CGC" && not === "9.5" ? "MINT+" : NOT_KELIME[not]) || "";
const slabMi = k => !!k?.slab?.sirket;
const slabAd = k => `${k.slab.sirket} ${String(k.slab.not).replace(" Black Label", " BL").replace(" Pristine", " Pristine")}`;
const kartAdKisa = ad => (ad || "").replace(/ - \d.*$/, "").replace(/\s*\(.*?\)/g, "");
function slabGorsel(k, buyuk = false) {
  const s = k.slab, u = K.urun(k.urunId);
  if (k.foto) return `<div class="slab-foto"><img src="${k.foto}" alt=""><span class="slab-rozet">${esc(slabAd(k))}</span></div>`;
  const sinif = "sl-" + s.sirket.toLowerCase().replace(/[^a-z]/g, "") + (/Black/.test(s.not) ? " sl-black" : "");
  return `<div class="slab ${sinif}${buyuk ? " buyuk" : ""}"><div class="slab-etiket" lang="en"><div class="sl-sol"><b class="sl-sirket">${esc(s.sirket === "Diğer" ? "GRADED" : s.sirket)}</b><span class="sl-ad">${esc(kartAdKisa(u?.ad || k.ad))}</span><span class="sl-set">${esc(u?.setKisa || u?.set || k.set || "")}${u?.numara ? " #" + esc(u.numara.split("/")[0]) : ""}${s.sertNo ? " • " + esc(s.sertNo) : ""}</span></div><div class="sl-sag"><span class="sl-kelime">${esc(notKelime(s.sirket, s.not))}</span><b class="sl-not">${esc(String(parseFloat(s.not)))}</b></div></div><div class="slab-pencere"><img ${RS(k.urunId, buyuk)} loading="lazy" alt=""></div></div>`;
}
// elle girilen slab değerinin tarihçesi: [{ d: "YYYY-MM-DD", v: usd }]
const gecmisDeger = (g, tarih) => { if (!g?.length) return null; let v = g[0].v; for (const x of g) if (x.d <= tarih) v = x.v; return v; };
const ebayLink = (u, k) => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(`${u.oyun === "op" ? "one piece" : "pokemon"} ${kartAdKisa(u.ad)} ${u.numara ? u.numara.split("/")[0] : ""} ${k.slab.sirket === "Diğer" ? "" : k.slab.sirket} ${parseFloat(k.slab.not)}`.replace(/\s+/g, " ").trim())}&LH_Sold=1&LH_Complete=1`;
function kartHesap(k) {
  const u = K.urun(k.urunId);
  const adet = Number(k.adet || 1);
  const elle = k.elleDeger != null && k.elleDeger !== "" ? Number(k.elleDeger) : null;
  const piyasaUSD = slabMi(k) ? elle : elle ?? (k.varyant != null ? K.varyantFiyat(u, k.varyant) : u?.piyasa) ?? null;
  const maliyetTL = k.maliyetYok ? null : cv(Number(k.alisFiyat || 0), k.alisPara, k.alisKur) * adet;
  const degerTL = piyasaUSD != null ? pv(piyasaUSD) * adet : null;
  const satisTL = k.durum === "satildi" && k.satis ? cv(Number(k.satis.fiyat || 0), k.satis.para, k.satis.kur) : null;
  return { u, adet, piyasaUSD, maliyetTL, degerTL, satisTL, karTL: maliyetTL == null ? null : k.durum === "satildi" ? satisTL - maliyetTL : degerTL != null ? degerTL - maliyetTL : null };
}
function sealedHesap(s) {
  const u = K.urun(s.urunId);
  const adet = Number(s.adet || 0), acilan = Number(s.acilan || 0);
  const satilan = (s.satislar || []).reduce((t, x) => t + Number(x.adet || 0), 0);
  const kalan = Math.max(0, adet - acilan - satilan);
  const maliyetTL = s.maliyetYok ? null : cv(Number(s.birimFiyat || 0), s.alisPara, s.alisKur) * adet;
  const satisTL = (s.satislar || []).reduce((t, x) => t + cv(Number(x.fiyat || 0), x.para, x.kur), 0);
  const piyasaUSD = s.elleDeger != null && s.elleDeger !== "" ? Number(s.elleDeger) : u?.piyasa ?? null;
  const kalanDegerTL = piyasaUSD != null ? pv(piyasaUSD) * kalan : null;
  return { u, adet, acilan, satilan, kalan, maliyetTL, satisTL, piyasaUSD, kalanDegerTL };
}
function karHtml(n) { if (n == null || isNaN(n)) return `<span class="kar">—</span>`; return `<span class="kar ${n >= 0 ? "arti" : "eksi"}">${n >= 0 ? "▲" : "▼"} ${fP(Math.abs(n))}</span>`; }

// ---------- sayfalar
// ---------- koleksiyon: elimdeki her şey (kart + açılmamış kapalı ürün)
function eldekiler() {
  // kartlar, slablar ve kapalı ürünler ASLA karışmaz: filtre.kolTip = "kart" | "slab" | "sealed"
  const l = [];
  if (filtre.kolTip === "slab") for (const k of slablarF()) if (k.durum !== "satildi") l.push({ slab: true, fiyatsiz: !!k.maliyetYok, id: k.urunId, adet: Number(k.adet || 1), elle: k.elleDeger != null && k.elleDeger !== "" ? Number(k.elleDeger) : null, gecmis: k.degerGecmis, ad: k.ad, tip: "kart", kayit: k.id, foto: k.foto });
  if (filtre.kolTip === "kart") for (const k of kartlarF()) if (k.durum !== "satildi") l.push({ fiyatsiz: !!k.maliyetYok, id: k.urunId, adet: Number(k.adet || 1), elle: k.elleDeger != null && k.elleDeger !== "" ? Number(k.elleDeger) : (k.varyant != null ? K.varyantFiyat(K.urun(k.urunId), k.varyant) : null), ad: k.ad, tip: "kart", kayit: k.id, foto: k.foto });
  if (filtre.kolTip === "sealed") for (const s of sealedF()) { const h = sealedHesap(s); if (h.kalan > 0) l.push({ fiyatsiz: !!s.maliyetYok, id: s.urunId, adet: h.kalan, elle: s.elleDeger != null && s.elleDeger !== "" ? Number(s.elleDeger) : null, ad: s.ad, tip: "sealed", kayit: s.id, foto: s.foto }); }
  const d = l.filter(x => dilUyar(x.id));
  return filtre.kolMod === "fiyatsiz" ? d.filter(x => x.fiyatsiz) : d;
}
const pct = (a, b) => (b ? ((a - b) / b) * 100 : null);
function degisimHtml(fark, yuzde) {
  if (fark == null || isNaN(fark)) return `<span class="kar">—</span>`;
  const c = fark >= 0 ? "arti" : "eksi";
  return `<span class="kar ${c}">${fark >= 0 ? "▲" : "▼"} ${fP(pv(Math.abs(fark)))}${yuzde != null ? ` (${fark >= 0 ? "+" : "−"}${Math.abs(yuzde).toFixed(1)}%)` : ""}</span>`;
}
async function kolDoldur() {
  const kutu = document.getElementById("kol-tablo"); if (!kutu) return;
  const el = eldekiler();
  if (!el.length) { kutu.innerHTML = ""; return; }
  const ids = new Set(el.map(x => x.id));
  const simdi = x => x.slab ? x.elle ?? 0 : x.elle ?? K.urun(x.id)?.piyasa ?? 0;
  const eskiD = (x, f, tarih) => x.slab ? gecmisDeger(x.gecmis, tarih) ?? x.elle : x.elle ?? f.get(x.id);
  const bugunDeger = el.reduce((t, x) => t + simdi(x) * x.adet, 0);
  const satirlar = [];
  let hafta = null, haftaT = null;
  for (const n of [3, 7, 30]) {
    const tarih = await G.enYakin(G.gunOnce(n));
    if (!tarih) { satirlar.push(`<tr><td>${n} gün</td><td colspan="2">Veri yok</td></tr>`); continue; }
    const f = await G.gun(tarih, ids);
    const eski = el.reduce((t, x) => t + (eskiD(x, f, tarih) ?? simdi(x)) * x.adet, 0);
    const gercekGun = Math.round((new Date(G.gunOnce(0)) - new Date(tarih)) / 864e5);
    satirlar.push(`<tr><td><b>${n} gün</b>${gercekGun !== n ? `<br><span class="soluk">${gercekGun} gün önce</span>` : ""}</td><td>${fP(pv(eski))}<br><span class="soluk">${fDiger(pv(eski))}</span></td><td>${degisimHtml(bugunDeger - eski, pct(bugunDeger, eski))}<br><span class="soluk">${fDiger(pv(bugunDeger - eski))}</span></td></tr>`);
    if (n === 7) { hafta = f; haftaT = tarih; }
  }
  let hareket = "";
  if (filtre.kolMod === "fiyatsiz") {
    const t30 = await G.enYakin(G.gunOnce(30)); const f30 = t30 ? await G.gun(t30, ids) : new Map();
    const h = el.map(x => { const eski = eskiD(x, f30, t30 || ""); const yeni = simdi(x); return { ...x, deger: yeni * x.adet, fark: eski == null ? null : (yeni - eski) * x.adet, yuzde: eski ? pct(yeni, eski) : null }; }).sort((a, b) => b.deger - a.deger);
    hareket = `<h2>Uzun vade kalemlerin (son ~30 gün)</h2>` + h.map(x => `<button class="liste-satir" ${x.tip === "kart" ? `data-kart="${x.kayit}"` : `data-sealed="${x.kayit}"`}><img ${RS(x.id, false, x.foto)} loading="lazy" alt=""><div class="orta"><b>${esc(K.urun(x.id)?.ad || x.ad)}</b><span>${x.adet} adet • değer ${fP(pv(x.deger))}</span></div><div class="sag">${degisimHtml(x.fark, x.yuzde)}</div></button>`).join("");
  } else if (hafta) {
    const h = el.map(x => { const eski = eskiD(x, hafta, haftaT); const yeni = simdi(x); return { ...x, fark: eski == null ? null : (yeni - eski) * x.adet, yuzde: eski ? pct(yeni, eski) : null }; }).filter(x => x.fark).sort((a, b) => Math.abs(b.fark) - Math.abs(a.fark)).slice(0, 6);
    hareket = h.length ? `<h2>Son 7 günde en çok değişenler</h2>` + h.map(x => `<button class="liste-satir" ${x.tip === "kart" ? `data-kart="${x.kayit}"` : `data-sealed="${x.kayit}"`}><img ${RS(x.id, false, x.foto)} loading="lazy" alt=""><div class="orta"><b>${esc(K.urun(x.id)?.ad || x.ad)}</b><span>${x.adet} adet • şimdi ${fP(pv(simdi(x)))}</span></div><div class="sag">${degisimHtml(x.fark, x.yuzde)}</div></button>`).join("") : "";
  }
  kutu.innerHTML = `<div class="grafik" style="padding:6px 10px"><table class="degisim"><thead><tr><th>Dönem</th><th>O günkü değer</th><th>Değişim</th></tr></thead><tbody>${satirlar.join("")}</tbody></table></div>${hareket}
    <p class="ipucu">Fiyatlar: TCGplayer piyasa fiyatı, her gün otomatik güncellenir. Değişim dolar bazındadır; TL karşılığı bugünkü kurla gösterilir. ${filtre.kolTip === "slab" ? "Slab değerleri senin girdiğin değerlerdir; her güncellemen tarihiyle saklanır ve değişim buna göre hesaplanır." : "Değerini elle girdiğin kayıtlar sabit sayılır."}</p>`;
}

// ---------- master setler
let aktifMaster = null;
// koleksiyondaki kartlar "urunId:versiyon" olarak (versiyon seçilmemişse ilk versiyon sayılır)
const koleksiyonda = () => new Set(V.veri().kartlar.filter(k => k.durum !== "satildi").map(k => `${k.urunId}:${k.varyant ?? K.ilkVaryant(K.urun(k.urunId))}`));
const haricMi = (m, g) => m.haric?.[g.anahtar]?.v === 1 || m.haric?.[`${g.u.id}:*`]?.v === 1;
function masterDurum(m) {
  const tumu = K.setGirisleri(m.grupId), kol = koleksiyonda();
  const girisler = tumu.filter(g => !haricMi(m, g)), cikarilan = tumu.filter(g => haricMi(m, g));
  const sahipMi = g => m.sahip?.[g.anahtar]?.v === 1 || (g.kod === K.ilkVaryant(g.u) && m.sahip?.[g.u.id]?.v === 1) || kol.has(g.anahtar);
  const sahip = girisler.filter(sahipMi), eksik = girisler.filter(g => !sahipMi(g));
  return { kartlar: girisler, cikarilan, sahipMi, kol, sahipSay: sahip.length, toplam: girisler.length, yuzde: girisler.length ? (100 * sahip.length / girisler.length) : 0,
           eksikDeger: eksik.reduce((t, g) => t + (g.fiyat || 0), 0), sahipDeger: sahip.reduce((t, g) => t + (g.fiyat || 0), 0) };
}
const MS = [["tamam_az", "Tamamlanma: en çok", x => x.d.yuzde, -1], ["tamam_ar", "Tamamlanma: en az", x => x.d.yuzde, 1], ["eksik_az", "Eksik tutarı: en yüksek", x => x.d.eksikDeger, -1],
  ["eksik_ar", "Eksik tutarı: en düşük", x => x.d.eksikDeger, 1], ["deger", "Sahip olduklarımın değeri", x => x.d.sahipDeger, -1], ["ad", "Set adı (A → Z)", x => (K.grup(x.m.grupId)?.ad || "").toLocaleLowerCase("tr"), 1], ["yeni", "En son başlattığım", x => x.i, 1]];
function masterListe() {
  const l = (V.veri().masterler || []).filter(m => (K.grup(m.grupId)?.oyun || "pk") === K.oyun() && (filtre.dil === "hepsi" || (K.grup(m.grupId)?.dil || "EN") === filtre.dil));
  return `
    <div class="bolum-bas"><h2>Master setlerim</h2><button class="btn ana" data-master-yeni="1">＋ Yeni master set</button></div>
    ${suzgec(aracBar("siraMaster", MS), [dilOzet()], [dilOzet(), siraOzet("siraMaster", MS)])}
    ${l.length ? sirala(l.map((m, i) => ({ m, i, d: masterDurum(m) })), "siraMaster", MS).map((o, j) => ({ ...o, j })).sort((x, y) => (y.d.toplam && y.d.sahipSay >= y.d.toplam) - (x.d.toplam && x.d.sahipSay >= x.d.toplam) || x.j - y.j).map(({ m, d }) => { const g = K.grup(m.grupId);
      const tamam = d.toplam > 0 && d.sahipSay >= d.toplam, p = tamam ? 1 : Math.max(0, (d.yuzde - 40) / 60); return `
      <button class="master-kart ${tamam ? "tamam" : p > 0 ? "yakin" : ""}" style="--p:${p.toFixed(2)}" data-master-ac="${m.id}">
        <span class="mk-sil" data-master-sil="${m.id}" title="Seti sil">🗑</span>
        ${tamam ? `<div class="tamam-rozet">🏆 MASTER TAMAMLANDI</div>` : ""}
        <div class="mk-ust"><b>${g?.dil === "JP" ? "🇯🇵 " : ""}${esc(g?.ad || "Bilinmeyen set")}</b><span>${d.sahipSay} / ${d.toplam}</span></div>
        <div class="bar buyuk-bar"><i class="ac" style="width:${d.yuzde.toFixed(1)}%"></i></div>
        <div class="mk-alt"><span>%${d.yuzde.toFixed(1)} tamam</span><span>${tamam ? "Eksik yok, tebrikler!" : `${d.toplam - d.sahipSay} eksik • ${fP(pv(d.eksikDeger))} tutar`}</span></div>
      </button>`; }).join("") : (V.veri().masterler || []).length ? `<div class="bos"><big>★</big>Bu dilde master setin yok.</div>` : `<div class="bos"><big>★</big>Henüz master set başlatmadın.<br>“＋ Yeni master set” ile set seç, sahip olduğun kartları işaretle.</div>`}`;
}
function masterDetay(m) {
  const g = K.grup(m.grupId); const d = masterDurum(m);
  const mod = filtre.masterMod;
  const MD = [["numara", "Kart numarası", null, 1], ["fiyat_az", "Fiyat: yüksekten düşüğe", g => g.fiyat, -1], ["fiyat_ar", "Fiyat: düşükten yükseğe", g => g.fiyat, 1], ["ad", "İsim (A → Z)", g => (g.u.ad || "").toLocaleLowerCase("tr"), 1], ["nadir", "Nadirliğe göre", g => (g.u.nadirlik || "").toLocaleLowerCase("tr"), 1]];
  const liste = sirala(mod === "cikarilan" ? d.cikarilan : d.kartlar.filter(g => mod === "hepsi" || (mod === "eksik" ? !d.sahipMi(g) : d.sahipMi(g))), "siraMasterDetay", MD);
  const chip = (v, ad) => `<button class="chip ${mod === v ? "aktif" : ""}" data-filtre="masterMod" data-deger="${v}">${ad}</button>`;
  return `
    <div class="btn-sira" style="margin-top:6px"><button class="btn" data-master-geri="1">‹ Master setlerim</button><button class="btn tehlike" data-master-sil="${m.id}">🗑 Bu seti sil</button><button class="btn" data-paylas-tur="master" data-paylas-hedef="${m.id}">🔗 Eksiklerimi paylaş</button></div>
    <h2>${g?.dil === "JP" ? "🇯🇵 " : ""}${esc(g?.ad || "")}</h2>
    <div class="istat-grid">
      <div class="istat buyuk"><div class="baslik">İlerleme</div><div class="deger">${d.sahipSay} / ${d.toplam} <span style="font-size:18px;color:#9a9a9a">(%${d.yuzde.toFixed(1)})</span></div><div class="bar buyuk-bar"><i class="ac" style="width:${d.yuzde.toFixed(1)}%"></i></div></div>
      <div class="istat"><div class="baslik">Eksik kart</div><div class="deger">${d.toplam - d.sahipSay}</div><div class="alt">Tamamlama tutarı ≈ ${fP(pv(d.eksikDeger))}</div></div>
      <div class="istat"><div class="baslik">Sahip olduklarımın değeri</div><div class="deger" style="font-size:20px">${fP(pv(d.sahipDeger))}</div><div class="alt">Koleksiyondaki kartlar otomatik sayılır</div></div>
    </div>
    ${suzgec(aracBar("siraMasterDetay", MD, true), [], [siraOzet("siraMasterDetay", MD)])}
    <div class="chip-sira">${chip("hepsi", `Hepsi (${d.toplam})`)}${chip("eksik", `Eksikler (${d.toplam - d.sahipSay})`)}${chip("sahip", `Sahip olduklarım (${d.sahipSay})`)}${d.cikarilan.length ? chip("cikarilan", `Çıkarılanlar (${d.cikarilan.length})`) : ""}</div>
    <div class="kart-grid master-grid">${liste.map(g => { const u = g.u, var_ = d.sahipMi(g), kol = d.kol.has(g.anahtar); return `
      <div class="kutu ${mod === "cikarilan" ? "cikarildi" : var_ ? "sahip" : "yok"}" data-master-kart="${esc(g.anahtar)}">
        <div class="resim"><img ${RS(u.id)} loading="lazy" alt=""><button class="menu-btn" data-master-menu="${esc(g.anahtar)}" title="Seçenekler">⋯</button>${g.kod && g.kod !== "N" ? `<span class="rozet versiyon v-${g.kod}">${esc(g.ad)}</span>` : ""}${kol ? `<span class="rozet kol-rozet">KOLEKSİYONDA</span>` : ""}</div>
        <div class="bilgi"><div class="ad">${esc(u.numara || "")} • ${esc(u.ad.replace(/ - .*$/, ""))}</div><div class="set">${esc(g.ad ? g.ad + " • " : "")}${esc(u.nadirlik || "")}</div>
        <div class="fiyat-sira"><span class="fiyat">${g.fiyat != null ? fP(pv(g.fiyat)) : "—"}</span>
        <button class="isaret ${var_ ? "var" : ""}" data-master-isaret="${esc(g.anahtar)}" ${kol ? "disabled title='Koleksiyonunda var'" : ""}>${var_ ? "✓" : "＋"}</button></div></div>
      </div>`; }).join("")}</div>
    <button class="btn tehlike tam" data-master-sil="${m.id}" style="margin-top:18px">Bu master seti sil</button>
    <p class="ipucu">Bir kartı setten çıkarmak için karta sağ tıkla, telefonda basılı tut ya da köşedeki ⋯ butonuna bas. Kod kartları otomatik çıkarılır. Her kartın her versiyonu (Normal, Holo, Reverse Holo, 1st Edition…) ayrı listelenir. Koleksiyonuna eklediğin kartlar seçtiğin versiyonla otomatik “sahip” sayılır. Fiyatlar: TCGplayer piyasa, versiyon bazında (günlük).</p>`;
}
function masterMenu(anahtar) {
  const m = V.veri().masterler.find(x => x.id === aktifMaster); if (!m) return;
  const [uid, kod] = anahtar.split(":"); const u = K.urun(uid); const cikMi = m.haric?.[anahtar]?.v === 1 || m.haric?.[`${uid}:*`]?.v === 1;
  sheetAc(`<div class="detay-ust"><img ${RS(u.id, true)} alt=""><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}${kod ? " • " + esc(K.varyantAdi(kod)) : ""}</span></div></div>
    ${cikMi ? `<button class="btn ana tam" id="mm-geri">↩ Sete geri al</button>` : `<button class="btn tam" id="mm-bu">Bu versiyonu setten çıkar</button>${u.varyantlar?.length > 1 ? `<button class="btn tam" id="mm-hepsi" style="margin-top:8px">Kartın tüm versiyonlarını çıkar (${u.varyantlar.length})</button>` : ""}`}
    <p class="ipucu">Çıkarılan kartlar ilerlemeye ve eksik tutarına sayılmaz. “Çıkarılanlar” filtresinden geri alabilirsin.</p>`, kok => {
    $("#mm-bu", kok)?.addEventListener("click", () => { V.masterHaric(m.id, anahtar, true); sheetKapat(); ciz(); bildir("Setten çıkarıldı"); });
    $("#mm-hepsi", kok)?.addEventListener("click", () => { V.masterHaric(m.id, `${uid}:*`, true); sheetKapat(); ciz(); bildir("Tüm versiyonlar setten çıkarıldı"); });
    $("#mm-geri", kok)?.addEventListener("click", () => { V.masterHaric(m.id, anahtar, false); V.masterHaric(m.id, `${uid}:*`, false); sheetKapat(); ciz(); bildir("Sete geri alındı"); });
  });
}
// tüm slabların değerini tek ekranda güncelle (graded fiyat için otomatik kaynak yok)
function slabTopluGuncelle() {
  const l = slablarF().filter(k => k.durum !== "satildi").sort((a, b) => (Number(b.elleDeger) || 0) - (Number(a.elleDeger) || 0));
  const otoBas = async b => { if (!B.bulutDurum().bagli) return bildir("Önce Ayarlar'dan buluta giriş yap"); b.disabled = true; b.textContent = "Güncelleniyor…"; const n = await slabOtoGuncelle(true); sheetKapat(); ciz(); bildir(n ? `${n} slab güncellendi ✓` : "Güncellenecek slab yok (bugün güncellenmiş ya da fiyat bulunamadı)"); };
  sheetAc(`<h3>⟳ Slab değerlerini güncelle</h3>
    <button class="btn ana tam" id="toplu-oto">⟳ eBay satışlarından otomatik güncelle</button>
    <p class="ipucu">Panel her gün açıldığında bunu kendisi yapar (şirket + nota göre eBay satış ortalaması). Elle değer yazmak istersen aşağıya yaz; boş bıraktıkların değişmez.</p>
    ${l.map(k => { const u = K.urun(k.urunId) || { ad: k.ad, set: k.set }; const son = k.degerGecmis?.[k.degerGecmis.length - 1]; return `
    <div class="toplu-satir"><div class="toplu-resim">${slabGorsel(k)}</div><div class="toplu-orta"><b>${esc(kartAdKisa(u.ad))}</b><span>${esc(slabAd(k))} • ${esc(u.setKisa || u.set || "")}</span>
      <span>Şu an: <b>${k.elleDeger != null && k.elleDeger !== "" ? fUSD(Number(k.elleDeger)) : "girilmedi"}</b>${son ? ` • ${esc(son.d)}` : ""}</span>
      <input data-toplu="${k.id}" inputmode="decimal" placeholder="Yeni değer ($)">
      <div class="toplu-link"><a class="btn mini" href="${ebayLink(u, k)}" target="_blank" rel="noopener">eBay ↗</a><a class="btn mini" href="${K.collectrLink(u)}" target="_blank" rel="noopener">Collectr ↗</a><a class="btn mini" href="${K.pcLink(u)}" target="_blank" rel="noopener">PC ↗</a></div></div></div>`; }).join("")}
    <button class="btn ana tam" id="toplu-kaydet">Hepsini kaydet</button>`, kok => {
    $("#toplu-oto", kok).addEventListener("click", e => otoBas(e.currentTarget));
    $("#toplu-kaydet", kok).addEventListener("click", () => {
      let n = 0;
      kok.querySelectorAll("[data-toplu]").forEach(i => {
        const v = sayi(i.value); if (v == null || isNaN(v)) return;
        const k = V.veri().kartlar.find(x => x.id === i.dataset.toplu); if (!k) return;
        let g = k.degerGecmis || []; const son = g[g.length - 1]; g = son?.d === bugun() ? [...g.slice(0, -1), { d: bugun(), v }] : [...g, { d: bugun(), v }];
        V.kartGuncelle(k.id, { elleDeger: v, degerGecmis: g }); n++;
      });
      sheetKapat(); ciz(); bildir(n ? `${n} slabın değeri güncellendi ✓` : "Değişiklik yok");
    });
  });
}
function masterYeni() {
  sheetAc(`<h3>Yeni master set</h3>
    <div class="arama"><input id="set-ara" placeholder="Set adı yaz: örn. aura seeker, 151, prismatic" autocomplete="off"></div>
    <div id="set-sonuc" style="margin-top:10px"></div>`, kok => {
    const ara = () => {
      const q = $("#set-ara", kok).value.trim();
      const r = q ? K.grupAra(q, 25) : [];
      $("#set-sonuc", kok).innerHTML = r.map(g => `<button class="liste-satir" data-set-sec="${g.id}"><div class="orta"><b>${g.dil === "JP" ? "🇯🇵 " : ""}${esc(g.ad)}</b><span>${esc(g.kisa || "")} • ${esc(g.tarih || "")} • ${K.setGirisleri(g.id).length} kart (tüm versiyonlar)</span></div><div class="sag">Seç ›</div></button>`).join("") || (q ? `<div class="yukleniyor">Set bulunamadı</div>` : "");
    };
    $("#set-ara", kok).addEventListener("input", ara); setTimeout(() => $("#set-ara", kok).focus(), 250);
    $("#set-sonuc", kok).addEventListener("click", e => {
      const b = e.target.closest("[data-set-sec]"); if (!b) return;
      const gid = Number(b.dataset.setSec); const var_ = (V.veri().masterler || []).find(m => m.grupId === gid);
      const m = var_ || V.masterEkle(gid); aktifMaster = m.id; filtre.masterMod = "hepsi"; sheetKapat(); aktifSayfa = "master"; ciz(); bildir(var_ ? "Bu set zaten listende" : "Master set başladı ★");
    });
  });
}

// ---------- wishlist (istek listesi): kartlar ve kapalı ürünler ayrı, liste düzeni
const istekFiyat = x => { const u = K.urun(x.urunId); return x.tip === "kart" && x.varyant != null ? K.varyantFiyat(u, x.varyant) : u?.piyasa ?? null; };
function sparkSvg(seri) {
  const v = seri.filter(x => x != null); if (v.length < 2) return "";
  const mn = Math.min(...v), mx = Math.max(...v), w = 90, h = 30, n = seri.length;
  const pts = seri.map((y, i) => y == null ? null : `${(i * w / (n - 1)).toFixed(1)},${(h - 3 - (mx === mn ? h / 2 - 3 : (y - mn) / (mx - mn) * (h - 6))).toFixed(1)}`).filter(Boolean).join(" ");
  const renk = v[v.length - 1] > v[0] ? "#ff4d4d" : v[v.length - 1] < v[0] ? "#2ecc71" : "#9a9a9a"; // alıcı gözüyle: düşüş iyi
  return `<svg viewBox="0 0 ${w} ${h}" class="spark"><polyline points="${pts}" fill="none" stroke="${renk}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
const istekTipi = () => filtre.istekTip || "kart";
const IS = [["yeni", "En yeni eklenen", tarihOf, -1], ["eski", "En eski eklenen", tarihOf, 1], ["fiyat_az", "Fiyat: yüksekten düşüğe", istekFiyat, -1], ["fiyat_ar", "Fiyat: düşükten yükseğe", istekFiyat, 1],
  ["hedef", "Hedef fiyata en yakın", x => { const f = istekFiyat(x); return x.hedef && f != null ? f / x.hedef : null; }, 1],
  ["dusen", "Eklediğimden beri en çok düşen", x => { const f = istekFiyat(x); return f != null && x.eklemeFiyat ? f - x.eklemeFiyat : null; }, 1], ["ad", "İsim (A → Z)", x => adOf(x, K.urun(x.urunId)), 1]];
const istekListe = () => sirala((V.veri().istekler || []).filter(x => (x.tip || "kart") === istekTipi() && dilUyar(x.urunId) && oyundaMi(x)), "siraIstek", IS);
function istekSayfa() {
  const l = istekListe();
  const toplam = l.reduce((t, x) => t + (istekFiyat(x) || 0), 0);
  return `
    <div class="para-sec tip-sec">${["kart", "sealed"].map(t => `<button data-filtre="istekTip" data-deger="${t}" class="${istekTipi() === t ? "aktif" : ""}">${t === "kart" ? "🃏 Kart istekleri" : "📦 Kapalı ürün istekleri"}</button>`).join("")}</div>
    ${suzgec(aracBar("siraIstek", IS), [dilOzet()], [dilOzet(), siraOzet("siraIstek", IS)], paylasTus("istek", "hepsi"))}
    <div class="bolum-bas" style="margin-top:4px"><div><b style="font-size:18px">${l.length} ${istekTipi() === "kart" ? "kart" : "ürün"}</b><div class="soluk">Hepsini almak ≈ ${fP(pv(toplam))}</div></div><button class="btn ana" data-istek-yeni="1">＋ Ekle</button></div>
    ${l.length ? l.map(x => { const u = K.urun(x.urunId) || { ad: x.ad, set: "" }; const f = istekFiyat(x); const ekl = x.eklemeFiyat; const fark = f != null && ekl ? f - ekl : null;
      const hedefte = x.hedef && f != null && f <= x.hedef; return `
      <div class="istek-satir ${hedefte ? "hedefte" : ""}" id="ist-${x.id}">
        <img ${RS(x.urunId, false)} loading="lazy" alt="" class="${x.tip === "sealed" ? "sealed" : ""}">
        <div class="ist-orta" data-istek-ac="${x.id}">
          <b>${esc(u.ad)}</b>
          <span>${u.dil === "JP" ? "🇯🇵 " : ""}${esc(u.set || "")}${x.varyant && x.varyant !== "N" ? " • " + esc(K.varyantAdi(x.varyant)) : ""}</span>
          <span class="soluk">Eklendi ${esc((x.olusturma || "").slice(0, 10))}${ekl ? " • o gün " + fP(pv(ekl)) : ""}${x.hedef ? " • hedef " + fP(pv(x.hedef)) : ""}</span>
          ${hedefte ? `<span class="hedef-rozet">✓ HEDEF FİYATTA!</span>` : ""}
          <div class="ist-degisim"><span class="d7">7g …</span><span class="d30">30g …</span></div>
        </div>
        <div class="ist-sag">
          <div class="ist-fiyat">${f != null ? fP(pv(f)) : "—"}</div>
          ${fark != null && Math.abs(fark) >= 0.01 ? `<div class="kar ${fark > 0 ? "eksi" : "arti"}">${fark > 0 ? "▲" : "▼"} ${fP(pv(Math.abs(fark)))}<br><small>eklediğimden beri</small></div>` : `<div class="kar" style="color:#9a9a9a">değişim yok<br><small>eklediğimden beri</small></div>`}
          <div class="spark-kutu"></div>
          <button class="btn mini" data-istek-al="${x.id}">Aldım</button>
        </div>
      </div>`; }).join("") : `<div class="bos"><big>♡</big>Wishlist'in boş.<br>“＋ Ekle” ile almak istediğin ${istekTipi() === "kart" ? "kartları" : "kapalı ürünleri"} ekle; fiyatlarını günlük takip et.</div>`}
    <p class="ipucu">Fiyatlar: TCGplayer piyasa (günlük). Fiyat düşüşü yeşil, artış kırmızı gösterilir (alıcı gözüyle). Hedef fiyat koyarsan, fiyat ona inince satır yeşil yanar.</p>`;
}
async function istekDoldur() {
  const l = istekListe(); if (!l.length) return;
  const gunler = [30, 21, 14, 7, 3, 0]; const haritalar = [];
  for (const n of gunler) { const t = await G.enYakin(G.gunOnce(n)); haritalar.push(t ? await G.gun(t) : null); }
  for (const x of l) {
    const el = document.getElementById(`ist-${x.id}`); if (!el) continue;
    const seri = haritalar.map((m, i) => i === haritalar.length - 1 ? istekFiyat(x) : m?.get(x.urunId) ?? null);
    const simdi = istekFiyat(x);
    const yaz = (sel, eski, ad) => { const e = el.querySelector(sel); if (!e) return; if (eski == null || simdi == null) { e.textContent = `${ad} —`; return; } const p = (simdi - eski) / eski * 100; e.textContent = `${ad} ${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(1)}%`; e.className += p > 0 ? " eksi" : p < 0 ? " arti" : ""; };
    yaz(".d7", seri[3], "7g"); yaz(".d30", seri[0], "30g");
    el.querySelector(".spark-kutu").innerHTML = sparkSvg(seri);
  }
}
function istekForm(id, u) {
  const x = id ? V.veri().istekler.find(y => y.id === id) : null;
  u ||= K.urun(x.urunId);
  const kartMi = u.tip === "kart";
  sheetAc(`<h3>${x ? "Wishlist kalemi" : "♡ Wishlist'e ekle"}</h3>
    <div class="detay-ust"><img ${RS(u.id, true)} alt="" class="${kartMi ? "" : "sealed-img"}"><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}</span><span>Güncel: <b style="display:inline;font-size:14px">${fUSD(u.piyasa)}</b> ≈ ${fTL(u.piyasa * guncelKur())}</span></div></div>
    ${kartMi && u.varyantlar?.length > 1 ? `<label>Versiyon</label><div class="para-sec" id="i-var">${u.varyantlar.map(v => `<button type="button" data-v="${esc(v.kod)}" class="${(x?.varyant ?? u.varyantlar[0].kod) === v.kod ? "aktif" : ""}">${esc(v.ad)}<br><small>${v.fiyat != null ? fUSD(v.fiyat) : "—"}</small></button>`).join("")}</div>` : ""}
    <label>Hedef fiyat ($, isteğe bağlı)</label><input id="i-hedef" inputmode="decimal" value="${x?.hedef ?? ""}" placeholder="Bu fiyata inince haber versin">
    <label>Not</label><input id="i-not" value="${esc(x?.not || "")}">
    <button class="btn ana tam" id="i-kaydet">${x ? "Kaydet" : "Wishlist'e ekle"}</button>
    ${x ? `<div class="btn-sira"><button class="btn" id="i-al">✓ Aldım → koleksiyona ekle</button><button class="btn tehlike" id="i-sil">Listeden çıkar</button></div>` : ""}`, kok => {
    $("#i-var", kok)?.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; kok.querySelectorAll("#i-var [data-v]").forEach(y => y.classList.toggle("aktif", y === b)); });
    $("#i-kaydet", kok).addEventListener("click", () => {
      const varyant = kartMi ? ($("#i-var .aktif", kok)?.dataset.v ?? u.varyantlar?.[0]?.kod ?? null) : null;
      const veri = { urunId: u.id, ad: u.ad, tip: kartMi ? "kart" : "sealed", varyant, hedef: sayi($("#i-hedef", kok).value), not: $("#i-not", kok).value };
      if (x) V.istekGuncelle(x.id, veri); else V.istekEkle({ ...veri, eklemeFiyat: kartMi && varyant != null ? K.varyantFiyat(u, varyant) : u.piyasa });
      sheetKapat(); aktifSayfa = "istek"; filtre.istekTip = veri.tip; ciz(); bildir(x ? "Güncellendi" : "Wishlist'e eklendi ♡");
    });
    $("#i-sil", kok)?.addEventListener("click", () => { V.istekSil(x.id); sheetKapat(); ciz(); bildir("Listeden çıkarıldı"); });
    $("#i-al", kok)?.addEventListener("click", () => istekAldim(x.id));
  });
}
function istekAldim(id) {
  const x = V.veri().istekler.find(y => y.id === id); const u = K.urun(x.urunId);
  const sonra = () => { V.istekSil(x.id); bildir("Koleksiyona eklendi, wishlist'ten çıktı ✓"); };
  (x.tip === "sealed") ? sealedForm(null, u, null, sonra) : kartForm(null, u, null, sonra, x.varyant);
}

const ayarAcik = new Set(); // ayarlarda açık bırakılan bölümler
document.addEventListener("toggle", e => { const g = e.target.dataset?.ayar; if (g) ayarAcik[e.target.open ? "add" : "delete"](g); }, true);
const SAYFALAR = {
  vitrinYonet() { return vitrinYonetSayfa(); },
  magazaListe() { return magazaListeSayfa(); },
  istek() { return istekSayfa(); },
  master() {
    const m = aktifMaster && (V.veri().masterler || []).find(x => x.id === aktifMaster);
    return m ? masterDetay(m) : masterListe();
  },
  koleksiyon() {
    const el = eldekiler(), sealedMi = filtre.kolTip === "sealed", slabT = filtre.kolTip === "slab";
    const usdDeger = el.reduce((t, x) => t + (x.slab ? x.elle ?? 0 : x.elle ?? K.urun(x.id)?.piyasa ?? 0) * x.adet, 0);
    const degersiz = el.filter(x => x.slab && x.elle == null).length;
    const adet = el.reduce((t, x) => t + x.adet, 0);
    const chip = (alan, deger, ad, aktif) => `<button class="chip ${aktif ? "aktif" : ""}" data-filtre="${alan}" data-deger="${deger}">${ad}</button>`;
    return `
    <div class="para-sec tip-sec">${[["kart", "🃏 Kartlar"], ["slab", "🏆 Slablar"], ["sealed", "📦 Kapalı"]].map(([t, ad]) => `<button data-filtre="kolTip" data-deger="${t}" class="${(filtre.kolTip || "kart") === t ? "aktif" : ""}">${ad}</button>`).join("")}</div>
    <div class="istat-grid"><div class="istat buyuk"><div class="baslik">${sealedMi ? "Kapalı ürünlerimin değeri" : slabT ? "Slablarımın değeri" : "Kartlarımın değeri"}${filtre.kolMod === "fiyatsiz" ? " • uzun vade" : ""}${filtre.dil !== "hepsi" ? " • " + DIL_AD[filtre.dil] : ""}</div><div class="deger" data-sayac="${pv(usdDeger)}">${fP(pv(usdDeger))}</div><div class="alt">${fDiger(pv(usdDeger))} • ${adet} ${sealedMi ? "açılmamış ürün" : slabT ? "slab" : "kart"}${degersiz ? ` • ⚠️ ${degersiz} slabın değeri girilmedi` : ""}</div></div></div>
    ${suzgec(aracBar(null, null) + `<div class="chip-sira">${chip("kolMod", "hepsi", "Hepsi", filtre.kolMod !== "fiyatsiz")}${chip("kolMod", "fiyatsiz", "Uzun vade (fiyatsız)", filtre.kolMod === "fiyatsiz")}</div>`, [dilOzet(), filtre.kolMod === "fiyatsiz"], [dilOzet(), filtre.kolMod === "fiyatsiz" ? "Uzun vade" : ""], paylasTus("portfoy", PF))}
    <h2>Değer nasıl değişti?</h2>
    ${el.length ? `<div id="kol-tablo"><div class="yukleniyor">Geçmiş fiyatlar yükleniyor…</div></div>` : `<div class="bos"><big>${sealedMi ? "📦" : slabT ? "🏆" : "🃏"}</big>${filtre.kolMod === "fiyatsiz" ? "Fiyatsız (uzun vade) kalemin yok.<br>Eklerken “Alış fiyatını bilmiyorum” kutusunu işaretle." : sealedMi ? "Elinde açılmamış kapalı ürün yok." : slabT ? "Henüz slab eklemedin.<br>＋ → 🏆 Slab ile ekle." : "Elinde kart yok.<br>＋ ile ekle."}</div>`}`;
  },
  ozet() {
    const KF = kartlarF(), SF = sealedF();
    // ---- KARTLAR
    let maliyet = 0, deger = 0, gercek = 0, elimde = 0, satildi = 0, kfzDeger = 0, kfzAdet = 0;
    const tum = KF.map(k => ({ k, h: kartHesap(k) }));
    for (const { k, h } of tum) {
      if (k.durum === "satildi") { satildi += h.adet; gercek += h.karTL || 0; }
      else if (h.maliyetTL == null) { elimde += h.adet; kfzAdet += h.adet; kfzDeger += h.degerTL || 0; }
      else { elimde += h.adet; maliyet += h.maliyetTL; deger += h.degerTL ?? h.maliyetTL; }
    }
    const kartDeger = deger + kfzDeger, kagit = deger - maliyet;
    const enDegerli = tum.filter(x => x.k.durum !== "satildi" && x.h.degerTL != null).sort((a, b) => b.h.degerTL - a.h.degerTL).slice(0, 5);
    // ---- KAPALI ÜRÜNLER
    let sMal = 0, sSat = 0, sDeger = 0, sAdet = 0, sAcilan = 0, sSatilan = 0, sKalan = 0, sfzAdet = 0;
    const stum = SF.map(s => ({ s, h: sealedHesap(s) }));
    for (const { s, h } of stum) { if (h.maliyetTL == null && h.kalan) sfzAdet += h.kalan; sMal += h.maliyetTL || 0; sSat += h.satisTL; sDeger += h.kalanDegerTL || 0; sAdet += h.adet; sAcilan += h.acilan; sSatilan += h.satilan; sKalan += h.kalan; }
    const sEnDegerli = stum.filter(x => x.h.kalan > 0 && x.h.kalanDegerTL != null).sort((a, b) => b.h.kalanDegerTL - a.h.kalanDegerTL).slice(0, 5);
    // ---- aylık harcama (ayrı ayrı)
    const grafikCiz = ay => {
      const aylar = Object.keys(ay).sort().slice(-6); const mx = Math.max(1, ...aylar.map(a => ay[a]));
      return aylar.length ? `<svg viewBox="0 0 ${aylar.length * 60} 160">${aylar.map((a, i) => { const h = 120 * ay[a] / mx; return `<rect x="${i * 60 + 12}" y="${130 - h}" width="36" height="${h}" rx="6" fill="${i === aylar.length - 1 ? "#e3350d" : "#e8e8e8"}"/><text x="${i * 60 + 30}" y="150" fill="#9a9a9a" font-size="11" text-anchor="middle">${a.slice(5)}/${a.slice(2, 4)}</text>`; }).join("")}</svg>` : `<div class="yukleniyor">Henüz harcama yok</div>`;
    };
    const kay = {}, say = {};
    for (const { k, h } of tum) { const m = (k.alisTarih || k.olusturma || "").slice(0, 7); if (m && h.maliyetTL) kay[m] = (kay[m] || 0) + h.maliyetTL; }
    for (const { s, h } of stum) { const m = (s.alisTarih || s.olusturma || "").slice(0, 7); if (m && h.maliyetTL) say[m] = (say[m] || 0) + h.maliyetTL; }
    return `
    <h2 class="bolum-baslik">🃏 Kartlar</h2>
    <div class="istat-grid">
      <div class="istat buyuk"><div class="baslik">Kartlarımın değeri</div><div class="deger">${fP(kartDeger)}</div><div class="alt">${fDiger(kartDeger)} • ${elimde} kart elimde</div></div>
      <div class="istat buyuk"><div class="baslik">Kâğıt üzerindeki kâr</div><div class="deger ${kagit >= 0 ? "arti" : "eksi"}">${kagit >= 0 ? "+" : ""}${fP(kagit)}</div><div class="alt">Maliyet ${fP(maliyet)} → değer ${fP(deger)}</div></div>
      <div class="istat"><div class="baslik">Gerçekleşen kâr</div><div class="deger ${gercek >= 0 ? "arti" : "eksi"}">${fP(gercek)}</div><div class="alt">${satildi} kart satıldı</div></div>
      <div class="istat"><div class="baslik">${kfzAdet ? "Uzun vade (fiyatsız)" : "Kayıt"}</div><div class="deger">${kfzAdet ? fP(kfzDeger) : KF.length}</div><div class="alt">${kfzAdet ? `${kfzAdet} kart • kâra dahil değil` : "kart kaydı"}</div></div>
    </div>
    <h2>En değerli kartların</h2>
    ${enDegerli.length ? enDegerli.map(({ k, h }) => `<button class="liste-satir" data-kart="${k.id}"><img ${RS(k.urunId, false, k.foto)} loading="lazy" alt=""><div class="orta"><b>${esc(h.u?.ad || k.ad)}</b><span>${esc(h.u?.set || k.set || "")}</span></div><div class="sag">${fP(h.degerTL)}<br>${karHtml(h.karTL)}</div></button>`).join("") : `<div class="bos"><big>🃏</big>Henüz kart eklemedin.<br>Sağ alttaki <b>＋</b> ile başla.</div>`}
    <h2>Kartlara aylık harcama</h2><div class="grafik">${grafikCiz(kay)}</div>

    <h2 class="bolum-baslik">📦 Kapalı ürünler</h2>
    <div class="istat-grid">
      <div class="istat buyuk"><div class="baslik">Kapalı ürünlerimin değeri</div><div class="deger">${fP(sDeger)}</div><div class="alt">${fDiger(sDeger)} • ${sKalan} açılmamış ürün</div></div>
      <div class="istat"><div class="baslik">Harcanan</div><div class="deger">${fP(sMal)}</div><div class="alt">Satıştan dönen ${fP(sSat)}</div></div>
      <div class="istat"><div class="baslik">Adet</div><div class="deger">${sAdet}</div><div class="alt">${sAcilan} açıldı • ${sKalan} duruyor • ${sSatilan} satıldı${sfzAdet ? ` • ${sfzAdet} fiyatsız` : ""}</div></div>
    </div>
    <h2>En değerli kapalı ürünlerin</h2>
    ${sEnDegerli.length ? sEnDegerli.map(({ s, h }) => `<button class="liste-satir sealed" data-sealed="${s.id}"><img ${RS(s.urunId, false, s.foto)} loading="lazy" alt=""><div class="orta"><b>${esc(h.u?.ad || s.ad)}</b><span>${h.kalan} adet duruyor</span></div><div class="sag">${fP(h.kalanDegerTL)}</div></button>`).join("") : `<div class="bos"><big>📦</big>Elinde açılmamış kapalı ürün yok.</div>`}
    <h2>Kapalı ürünlere aylık harcama</h2><div class="grafik">${grafikCiz(say)}</div>`;
  },
  kartlar() {
    const d = V.veri();
    const q = filtre.kartArama.toLocaleLowerCase("tr");
    const enUst = new Set(kartlarF().filter(k => k.durum !== "satildi").map(k => [k.id, kartHesap(k).degerTL || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]));
    const ham = kartlarF().filter(k => dilUyar(k.urunId) && (filtre.kartDurum === "hepsi" || k.durum === filtre.kartDurum) && (filtre.kartKonum === "hepsi" || k.konum === filtre.kartKonum) && (!q || `${k.ad} ${k.set} ${k.not || ""}`.toLocaleLowerCase("tr").includes(q)));
    const KD = k => { const h = kartHesap(k); return k.durum === "satildi" ? h.satisTL : h.degerTL; };
    const SK = [["deger_az", "Değer: yüksekten düşüğe", KD, -1], ["deger_ar", "Değer: düşükten yükseğe", KD, 1], ["kar_az", "Kâr: en çok kazandıran", k => kartHesap(k).karTL, -1], ["kar_ar", "Kâr: en çok kaybettiren", k => kartHesap(k).karTL, 1],
      ["yeni", "En yeni eklenen", tarihOf, -1], ["eski", "En eski eklenen", tarihOf, 1], ["ad", "İsim (A → Z)", k => adOf(k, K.urun(k.urunId)), 1], ["set", "Set adına göre", k => (K.urun(k.urunId)?.set || k.set || "").toLocaleLowerCase("tr"), 1]];
    const liste = sirala(ham, "siraKart", SK);
    const chip = (alan, deger, ad) => `<button class="chip ${filtre[alan] === deger ? "aktif" : ""}" data-filtre="${alan}" data-deger="${esc(deger)}">${esc(ad)}</button>`;
    return `
    ${urunSec()}
    <div class="arama"><input id="kart-ara" placeholder="Kartlarımda ara…" value="${esc(filtre.kartArama)}"></div>
    ${suzgec(aracBar("siraKart", SK) + `<div class="chip-sira">${chip("kartDurum", "elimde", "Elimde")}${chip("kartDurum", "satildi", "Satıldı")}${chip("kartDurum", "hepsi", "Hepsi")}</div><div class="chip-sira">${chip("kartKonum", "hepsi", "Tüm konumlar")}${d.ayar.konumlar.map(x => chip("kartKonum", x, x)).join("")}</div>`,
      [dilOzet(), filtre.kartDurum !== "elimde", filtre.kartKonum !== "hepsi"], [{ elimde: "Elimde", satildi: "Satıldı", hepsi: "Hepsi" }[filtre.kartDurum], filtre.kartKonum !== "hepsi" && filtre.kartKonum, dilOzet(), siraOzet("siraKart", SK)])}
    ${liste.length ? `<div class="kart-grid">${liste.map(k => { const h = kartHesap(k); return `
      <button class="kutu ${enUst.has(k.id) ? "holo" : ""}" data-kart="${k.id}">
        <div class="resim"><img ${RS(k.urunId, false, k.foto)} loading="lazy" alt="">${k.durum === "satildi" ? `<span class="rozet satildi">SATILDI</span>` : k.maliyetYok ? `<span class="rozet">UZUN VADE</span>` : k.konum ? `<span class="rozet">${esc(k.konum)}</span>` : ""}</div>
        <div class="bilgi"><div class="ad">${esc(h.u?.ad || k.ad)}${h.adet > 1 ? ` ×${h.adet}` : ""}</div><div class="set">${k.varyant && k.varyant !== "N" ? esc(K.varyantAdi(k.varyant)) + " • " : ""}${esc(h.u?.set || k.set || "")}</div>
        <div class="fiyat-sira"><span class="fiyat">${k.durum === "satildi" ? fP(h.satisTL) : fP(h.degerTL)}</span>${karHtml(h.karTL)}</div></div>
      </button>`; }).join("")}</div>` : `<div class="bos"><big>🔍</big>Bu filtrede kart yok.${filtre.dil !== "hepsi" ? `<br>Dil filtresi: ${DIL_AD[filtre.dil]}` : ""}</div>`}`;
  },
  slab() {
    const tum = slablarF(), q = filtre.slabSirket;
    const enUst = new Set(tum.filter(k => k.durum !== "satildi").map(k => [k.id, kartHesap(k).degerTL || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]));
    const SD = k => { const h = kartHesap(k); return k.durum === "satildi" ? h.satisTL : h.degerTL; }, NOT = k => parseFloat(k.slab.not) || null;
    const SS = [["deger_az", "Değer: yüksekten düşüğe", SD, -1], ["deger_ar", "Değer: düşükten yükseğe", SD, 1], ["not_az", "Not: yüksekten düşüğe", NOT, -1], ["not_ar", "Not: düşükten yükseğe", NOT, 1],
      ["yeni", "En yeni eklenen", tarihOf, -1], ["eski", "En eski eklenen", tarihOf, 1], ["ad", "İsim (A → Z)", k => adOf(k, K.urun(k.urunId)), 1]];
    const liste = sirala(tum.filter(k => dilUyar(k.urunId) && (filtre.slabDurum === "hepsi" || k.durum === filtre.slabDurum) && (q === "hepsi" || k.slab.sirket === q)), "siraSlab", SS);
    const elde = tum.filter(k => k.durum !== "satildi"), hs = elde.map(kartHesap);
    const toplam = hs.reduce((t, h) => t + (h.degerTL || 0), 0), maliyet = hs.reduce((t, h) => t + (h.maliyetTL || 0), 0), degersiz = hs.filter(h => h.piyasaUSD == null).length;
    const sirketler = [...new Set(tum.map(k => k.slab.sirket))];
    const chip = (alan, deger, ad) => `<button class="chip ${filtre[alan] === deger ? "aktif" : ""}" data-filtre="${alan}" data-deger="${esc(deger)}">${esc(ad)}</button>`;
    return `
    ${urunSec()}
    <div class="istat-grid"><div class="istat buyuk"><div class="baslik">Slab koleksiyonumun değeri</div><div class="deger" data-sayac="${toplam}">${fP(toplam)}</div><div class="alt">${fDiger(toplam)} • ${elde.length} slab${maliyet ? ` • maliyet ${fP(maliyet)}` : ""}${degersiz ? ` • ⚠️ ${degersiz} tanesinin değeri girilmedi` : ""}</div>${elde.length ? `<button class="btn ana tam" data-slab-toplu="1" style="margin-top:12px">⟳ Değerleri güncelle</button>` : ""}</div></div>
    ${suzgec(aracBar("siraSlab", SS) + `<div class="chip-sira">${chip("slabDurum", "elimde", "Elimde")}${chip("slabDurum", "satildi", "Satıldı")}${chip("slabDurum", "hepsi", "Hepsi")}</div>` + (sirketler.length > 1 ? `<div class="chip-sira">${chip("slabSirket", "hepsi", "Tüm şirketler")}${sirketler.map(x => chip("slabSirket", x, x)).join("")}</div>` : ""),
      [dilOzet(), filtre.slabDurum !== "elimde", q !== "hepsi"], [{ elimde: "Elimde", satildi: "Satıldı", hepsi: "Hepsi" }[filtre.slabDurum], q !== "hepsi" && q, dilOzet(), siraOzet("siraSlab", SS)], paylasTus("portfoy", PF, "slab"))}
    ${liste.length ? `<div class="kart-grid slab-grid">${liste.map(k => { const h = kartHesap(k); return `
      <button class="kutu slab-kutu ${enUst.has(k.id) ? "holo" : ""}" data-kart="${k.id}">
        <div class="slab-yer">${slabGorsel(k)}${k.durum === "satildi" ? `<span class="rozet satildi">SATILDI</span>` : ""}</div>
        <div class="bilgi"><div class="ad">${esc(kartAdKisa(h.u?.ad || k.ad))}${h.adet > 1 ? ` ×${h.adet}` : ""}</div><div class="set">${esc(slabAd(k))} • ${esc(h.u?.set || k.set || "")}</div>
        <div class="fiyat-sira"><span class="fiyat">${k.durum === "satildi" ? fP(h.satisTL) : h.degerTL != null ? fP(h.degerTL) : `<span class="soluk">değer gir</span>`}</span>${karHtml(h.karTL)}</div></div>
      </button>`; }).join("")}</div>` : `<div class="bos"><big>🏆</big>${tum.length ? "Bu filtrede slab yok." : "Henüz slab eklemedin.<br>Sağ alttaki ＋ → “🏆 Slab” ile kartı seç, şirketi ve notu gir."}</div>`}
    <p class="ipucu">Graded fiyatlar için ücretsiz otomatik kaynak yok; değeri sen giriyorsun. Kartı açınca eBay'de satılanlar, PriceCharting ve Collectr butonlarıyla tek dokunuşla bakıp “Değeri güncelle” ile yazabilirsin.</p>`;
  },
  sealed() {
    const KS = [["deger_az", "Değer: yüksekten düşüğe", s => sealedHesap(s).kalanDegerTL, -1], ["deger_ar", "Değer: düşükten yükseğe", s => sealedHesap(s).kalanDegerTL, 1], ["harcama", "En çok harcanan", s => sealedHesap(s).maliyetTL, -1],
      ["adet", "En çok duran adet", s => sealedHesap(s).kalan, -1], ["yeni", "En yeni eklenen", tarihOf, -1], ["eski", "En eski eklenen", tarihOf, 1], ["ad", "İsim (A → Z)", s => adOf(s, K.urun(s.urunId)), 1]];
    const liste = sirala(sealedF().filter(s => { const h = sealedHesap(s); return dilUyar(s.urunId) && (filtre.sealedDurum === "hepsi" || (filtre.sealedDurum === "duran" ? h.kalan > 0 : h.kalan === 0)); }), "siraSealed", KS);
    const chip = (deger, ad) => `<button class="chip ${filtre.sealedDurum === deger ? "aktif" : ""}" data-filtre="sealedDurum" data-deger="${deger}">${ad}</button>`;
    return `
    ${urunSec()}
    ${suzgec(aracBar("siraSealed", KS) + `<div class="chip-sira">${chip("hepsi", "Hepsi")}${chip("duran", "Elimde duran")}${chip("biten", "Bitenler")}</div>`, [dilOzet(), filtre.sealedDurum !== "hepsi"], [{ hepsi: "Hepsi", duran: "Elimde duran", biten: "Bitenler" }[filtre.sealedDurum], dilOzet(), siraOzet("siraSealed", KS)])}
    ${liste.length ? `<div class="kart-grid">${liste.map(s => { const h = sealedHesap(s); const p = v => (h.adet ? (100 * v / h.adet) : 0).toFixed(1); return `
      <button class="kutu sealed" data-sealed="${s.id}">
        <div class="resim"><img ${RS(s.urunId, false, s.foto)} loading="lazy" alt=""><span class="rozet">${h.kalan}/${h.adet} duruyor</span></div>
        <div class="bilgi"><div class="ad">${esc(h.u?.ad || s.ad)}</div><div class="set">${esc(h.u?.set || s.set || "")}</div>
        <div class="bar"><i class="ac" style="width:${p(h.acilan)}%"></i><i class="sat" style="width:${p(h.satilan)}%"></i><i class="tut" style="width:${p(h.kalan)}%"></i></div>
        <div class="efsane"><span><b style="background:#fff"></b>${h.acilan} açıldı</span><span><b style="background:#e3350d"></b>${h.satilan} satıldı</span><span><b style="background:#777"></b>${h.kalan} duruyor</span></div>
        <div class="fiyat-sira">${h.maliyetTL == null ? `<span class="fiyat">${fP(h.kalanDegerTL)}</span><span class="kar" style="color:#9a9a9a">uzun vade</span>` : `<span class="fiyat">${fP(h.maliyetTL)}</span><span class="kar" style="color:#9a9a9a">harcandı</span>`}</div></div>
      </button>`; }).join("")}</div>` : `<div class="bos"><big>📦</big>${sealedF().length ? "Bu filtrede kapalı ürün yok." : "Kapalı ürün eklemedin.<br>＋ butonundan “Kapalı ürün” seç."}</div>`}`;
  },
  ayarlar() {
    const d = V.veri(), kb = kurBilgi(), m = K.meta();
    return `
    <details class="ayar-grup" data-ayar="Döviz kuru" ${ayarAcik.has("Döviz kuru") ? "open" : ""}><summary>Döviz kuru</summary><div>
    <div class="istat"><div class="baslik">USD / TRY</div><div class="deger">${guncelKur().toFixed(2)} ₺</div><div class="alt">${kb?.kaynak || ""} • ${kb ? new Date(kb.tarih).toLocaleString("tr-TR") : ""}</div></div>
    <label>Kuru elle sabitle (boş bırak = otomatik)</label><input id="kur-elle" inputmode="decimal" placeholder="örn. 42,50" value="${d.ayar.kurElle ?? ""}"><button class="btn ana tam" data-ayar-kaydet>Kaydet</button></div></details>
    <details class="ayar-grup" data-ayar="Portföyler" ${ayarAcik.has("Portföyler") ? "open" : ""}><summary>Portföyler</summary><div>
    <label>Binder / dosya / portföy adları (virgülle ayır)</label><textarea id="portfoyler" rows="2">${esc(portfoyler().join(", "))}</textarea>
    <p class="ipucu">Üstteki “Portföy” şeridinden tek tek ya da “Tümü” seçerek bakabilirsin. Bir portföyü silersen içindeki kayıtlar ilk portföye geçer.</p><button class="btn ana tam" data-ayar-kaydet>Kaydet</button></div></details>
    <details class="ayar-grup" data-ayar="Konumlar" ${ayarAcik.has("Konumlar") ? "open" : ""}><summary>Konumlar</summary><div>
    <label>Kartların durduğu yerler (virgülle ayır)</label><textarea id="konumlar" rows="2">${esc(d.ayar.konumlar.join(", "))}</textarea>
    <button class="btn ana tam" data-ayar-kaydet>Kaydet</button></div></details>
    <details class="ayar-grup" data-ayar="Fiyat verisi" ${ayarAcik.has("Fiyat verisi") ? "open" : ""}><summary>Fiyat verisi</summary><div>
    <div class="istat"><div class="baslik">Kaynak</div><div class="alt" style="font-size:14px;color:#ddd;margin-top:6px">TCGplayer piyasa fiyatları (TCGCSV) • ${m ? m.urun.toLocaleString("tr-TR") + " ürün" : ""}<br>Son güncelleme: ${m ? new Date(m.guncelleme).toLocaleString("tr-TR") : "—"}<br>PriceCharting: her kartta “PriceCharting'de aç” butonu var. Abonelik anahtarı eklenince fiyatlar oradan da çekilecek.</div></div></div></details>
    <details class="ayar-grup" data-ayar="Vitrin" ${ayarAcik.has("Vitrin") ? "open" : ""}><summary>Vitrin</summary><div>
    <div class="istat"><div class="baslik">Dükkan modu</div><div class="alt" style="font-size:14px;color:#ddd;margin-top:6px">${(d.vitrin || []).filter(x => x.durum !== "satildi").length} ürün satışta • şifre ${d.ayar.vitrinPin ? "belirlendi ✓" : "henüz belirlenmedi"}</div></div>
    <div class="btn-sira"><button class="btn" data-v-yonet>⌂ Vitrini düzenle</button><button class="btn" data-v-pin>🔑 ${d.ayar.vitrinPin ? "Şifreyi değiştir" : "Şifre belirle"}</button></div></div></details>
    <details class="ayar-grup" data-ayar="Slab fiyatları (otomatik)" ${ayarAcik.has("Slab fiyatları (otomatik)") ? "open" : ""}><summary>Slab fiyatları (otomatik)</summary><div>
    <div class="istat"><div class="baslik">Kaynak</div><div class="alt" style="font-size:14px;color:#ddd;margin-top:6px">PokemonPriceTracker • eBay satışlarından PSA, CGC, BGS, SGC, ACE, TAG… notlarına göre fiyat. Kendi Supabase fonksiyonun üzerinden çalışır, anahtarın uygulamada görünmez.</div></div>
    <button class="btn tam" id="graded-test">🔎 Servisi test et</button><div id="graded-test-sonuc" class="ipucu"></div></div></details>
    <details class="ayar-grup" data-ayar="Bulut senkronu" ${ayarAcik.has("Bulut senkronu") ? "open" : ""}><summary>Bulut senkronu</summary><div>
    <div class="istat"><div class="bulut-durum"><span class="nokta ${B.bulutDurum().bagli ? "acik" : B.bulutDurum().hata ? "hata" : ""}"></span><b>${esc(B.bulutDurum().yazi)}</b></div>${B.bulutDurum().hata ? `<div class="alt">${esc(B.bulutDurum().hata)}</div>` : ""}<div class="alt">Telefon ve bilgisayarda aynı verileri görmek için. Kurulum: Supabase hesabı → proje adresi ve “anon public” anahtarı.</div></div>
    ${!B.bulutAyar().url ? `<label>Supabase proje adresi</label><input id="sb-url" placeholder="https://xxxx.supabase.co"><label>Anon public anahtar</label><input id="sb-anahtar" placeholder="eyJhbGciOi…"><button class="btn ana tam" id="sb-bagla">Bağla</button>`
      : !B.bulutDurum().bagli ? `<label>E-posta</label><input id="sb-eposta" type="email" autocomplete="username"><label>Şifre</label><input id="sb-sifre" type="password" autocomplete="current-password"><div class="btn-sira"><button class="btn ana" id="sb-giris">Giriş yap</button><button class="btn" id="sb-kayit">Hesap oluştur</button></div><button class="btn tam" id="sb-sifirla" style="margin-top:8px">Bulut ayarlarını sıfırla</button>`
      : `<div class="btn-sira"><button class="btn" id="sb-simdi">Şimdi senkronla</button><button class="btn tehlike" id="sb-cikis">Çıkış yap</button></div>`}</div></details>
    <details class="ayar-grup" data-ayar="Yedek" ${ayarAcik.has("Yedek") ? "open" : ""}><summary>Yedek</summary><div>
    <div class="btn-sira"><button class="btn" id="yedek-indir">⬇ Yedek indir</button><label class="btn" style="margin:0;text-transform:none;letter-spacing:0;color:inherit;font-size:inherit">⬆ Yedek yükle<input type="file" id="yedek-yukle" accept="application/json" hidden></label></div>
    <p class="ipucu">Veriler bu cihazda da saklanır; bulut bağlıysa her değişiklik otomatik buluta yazılır.</p></div></details>
    <details class="ayar-grup" data-ayar="Uygulama" ${ayarAcik.has("Uygulama") ? "open" : ""}><summary>Uygulama</summary><div>
    <div class="istat"><div class="baslik">Sürüm</div><div class="deger" style="font-size:18px">${SURUM}</div><div class="alt">Yeni sürüm gelmiyorsa aşağıdaki butona bas (verilerin silinmez).</div></div>
    <button class="btn tam" id="guncelle-zorla">⟳ Güncellemeyi zorla</button></div></details>
`;
  },
};

// ---------- görsel dokunuşlar: değer sayacı + kart eğilme/ışık
const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;
let sonSayac = "";
function sayacOynat() {
  const el = document.querySelector("[data-sayac]"); if (!el) return;
  const hedef = Number(el.dataset.sayac) || 0, anahtar = `${aktifSayfa}|${filtre.kolTip}|${PF}|${MOD}`;
  if (azHareket || anahtar === sonSayac || !hedef) { sonSayac = anahtar; return; }
  sonSayac = anahtar; const t0 = performance.now(), sure = 900;
  const adim = t => { const o = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - o, 3); if (!el.isConnected) return; el.textContent = fP(hedef * e); if (o < 1) requestAnimationFrame(adim); };
  requestAnimationFrame(adim);
}
if (!azHareket) {
  const egil = e => {
    const k = e.target.closest?.(".kutu, .master-kart"); if (!k || e.pointerType === "touch" && e.type === "pointermove" && !k.dataset.basili) return;
    const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    k.style.setProperty("--rx", `${(0.5 - y) * 10}deg`); k.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    k.style.setProperty("--gx", `${x * 100}%`); k.style.setProperty("--gy", `${y * 100}%`); k.classList.add("egik");
  };
  const birak = e => { const k = e.target.closest?.(".kutu, .master-kart"); if (!k) return; delete k.dataset.basili; k.classList.remove("egik"); k.style.removeProperty("--rx"); k.style.removeProperty("--ry"); };
  $("#sayfa").addEventListener("pointerdown", e => { const k = e.target.closest(".kutu, .master-kart"); if (k) { k.dataset.basili = 1; egil(e); } });
  $("#sayfa").addEventListener("pointermove", egil);
  ["pointerup", "pointercancel", "pointerout"].forEach(t => $("#sayfa").addEventListener(t, e => { if (t !== "pointerout" || !e.target.closest(".kutu, .master-kart")?.contains(e.relatedTarget)) birak(e); }));
}
function ciz() {
  document.body.classList.toggle("vitrin-modu", vitrinKilit);
  if (vitrinKilit) { $("#sayfa").innerHTML = vitrinSayfa(); $("#kur-etiket").textContent = "Satıştaki ürünler"; $("#ust-kur").textContent = ""; return; }
  $("#sayfa").innerHTML = (!["ayarlar", "istek", "master", "vitrinYonet", "magazaListe"].includes(aktifSayfa) ? pfBar() : "") + SAYFALAR[aktifSayfa]();
  sayacOynat();
  if (aktifSayfa === "koleksiyon") kolDoldur();
  if (aktifSayfa === "istek") istekDoldur();
  document.querySelectorAll(".altnav button").forEach(b => b.classList.toggle("aktif", b.dataset.git === (["vitrinYonet", "magazaListe"].includes(aktifSayfa) ? "vitrin" : urunMu(aktifSayfa) ? "urunler" : aktifSayfa)));
  const kb = kurBilgi(); $("#ust-kur").textContent = `1 $ = ${guncelKur().toFixed(2)} ₺`; $("#kur-etiket").textContent = `1 $ = ${guncelKur().toFixed(2)} ₺${PF === "hepsi" ? "" : " • " + PF}`;
}
document.querySelectorAll(".altnav button").forEach(b => b.addEventListener("click", () => { suzAcik = false; if (b.dataset.git === "urunler") { if (!urunMu(aktifSayfa)) { const u = localStorage.getItem("hugolizm-urun"); aktifSayfa = urunMu(u) ? u : "kartlar"; } ciz(); return window.scrollTo(0, 0); } if (b.dataset.git === "vitrin") { aktifSayfa = "magazaListe"; ciz(); return window.scrollTo(0, 0); } aktifSayfa = b.dataset.git; ciz(); window.scrollTo(0, 0); }));

$("#sayfa").addEventListener("click", e => {
  if (vitrinTikla(e)) return;
  if (e.target.closest("[data-suz]")) { suzAcik = !suzAcik; const y = window.scrollY; ciz(); window.scrollTo(0, y); return; }
  const us = e.target.closest("[data-urun]"); if (us) { aktifSayfa = us.dataset.urun; localStorage.setItem("hugolizm-urun", aktifSayfa); suzAcik = false; ciz(); return; }
  const f = e.target.closest("[data-filtre]"); if (f) { filtre[f.dataset.filtre] = f.dataset.deger; if (KALICI.includes(f.dataset.filtre)) filtreKaydet(); ciz(); return; }
  if (e.target.closest("[data-slab-toplu]")) return slabTopluGuncelle();
  if (e.target.closest("[data-master-yeni]")) return masterYeni();
  if (e.target.closest("[data-istek-yeni]")) return ekleAc(istekTipi(), "", "istek");
  const ia = e.target.closest("[data-istek-al]"); if (ia) return istekAldim(ia.dataset.istekAl);
  const io = e.target.closest("[data-istek-ac]"); if (io) return istekForm(io.dataset.istekAc);
  const ms = e.target.closest("[data-master-sil]"); if (ms) { const mm_ = (V.veri().masterler || []).find(x => x.id === ms.dataset.masterSil); const ad = K.grup(mm_?.grupId)?.ad || "Bu master set"; if (confirm(`“${ad}” master seti ve işaretlerin silinsin mi?\n(Koleksiyonundaki kartlar silinmez.)`)) { V.masterSil(ms.dataset.masterSil); aktifMaster = null; ciz(); bildir("Master set silindi"); } return; }
  const ma = e.target.closest("[data-master-ac]"); if (ma) { aktifMaster = ma.dataset.masterAc; filtre.masterMod = "hepsi"; ciz(); window.scrollTo(0, 0); return; }
  if (e.target.closest("[data-master-geri]")) { aktifMaster = null; ciz(); return; }
  const mm = e.target.closest("[data-master-menu]"); if (mm) return masterMenu(mm.dataset.masterMenu);
  const mi = e.target.closest("[data-master-isaret]"); if (mi && !mi.disabled) { const m = V.veri().masterler.find(x => x.id === aktifMaster); const y = window.scrollY; { const an = mi.dataset.masterIsaret; V.masterIsaretle(m.id, an, !mi.classList.contains("var")); } ciz(); window.scrollTo(0, y); return; }
  const pf = e.target.closest("[data-pf]"); if (pf) { PF = pf.dataset.pf; localStorage.setItem("hugolizm-portfoy", PF); ciz(); return; }
  if (e.target.closest("[data-git-ayar]")) { aktifSayfa = "ayarlar"; ayarAcik.add("Portföyler"); ciz(); setTimeout(() => $("#portfoyler")?.focus(), 100); return; }
  if (e.target.id === "guncelle-zorla") { guncellemeyiZorla(); return; }
  const k = e.target.closest("[data-kart]"); if (k) return kartDetay(k.dataset.kart);
  const s = e.target.closest("[data-sealed]"); if (s) return sealedDetay(s.dataset.sealed);
  if (e.target.closest("[data-ayar-kaydet]")) {
    const kurElle = $("#kur-elle").value.trim().replace(",", ".");
    V.ayarGuncelle({ portfoyler: $("#portfoyler").value.split(",").map(x => x.trim()).filter(Boolean), kurElle: kurElle ? Number(kurElle) : null, konumlar: $("#konumlar").value.split(",").map(x => x.trim()).filter(Boolean) });
    kurYukle(V.veri().ayar.kurElle).then(() => { vitrinOtoFiyat(true); ciz(); bildir("Ayarlar kaydedildi"); });
  }
  if (e.target.id === "yedek-indir") V.yedekIndir();
  bulutTikla(e.target.id);
});
async function bulutTikla(id) {
  try {
    if (id === "sb-bagla") { B.bulutKaydetAyar($("#sb-url").value, $("#sb-anahtar").value); await B.bulutBaslat(); ciz(); }
    if (id === "sb-giris") { await B.girisYap($("#sb-eposta").value, $("#sb-sifre").value); await senkronBasla(); ciz(); bildir("Buluta bağlandı ✓"); }
    if (id === "sb-kayit") { await B.kayitOl($("#sb-eposta").value, $("#sb-sifre").value); alert("Hesap oluşturuldu. E-postana gelen onay bağlantısına tıkla, sonra giriş yap."); }
    if (id === "sb-cikis") { await B.cikisYap(); ciz(); }
    if (id === "sb-simdi") { await senkronBasla(); ciz(); bildir("Senkronlandı"); }
    if (id === "sb-sifirla") { localStorage.removeItem("hugolizm-bulut"); location.reload(); }
  } catch (er) { alert("Bulut: " + (er.message || er)); }
}
// açılışta, girişte ve düzenli aralıklarla: buluttakiyle kayıt kayıt birleştir
let senkronda = false;
async function senkronBasla() {
  if (senkronda || !B.bulutDurum().bagli) return; senkronda = true;
  try {
    const uzak = await B.bulutOku();
    const r = V.birlestir(uzak?.veri || null);
    if (r.yerelDegisti) ciz();
    if (r.yazGerek) B.bulutaYaz(V.veri(), true);
  } finally { senkronda = false; }
}
window.addEventListener("focus", () => senkronBasla());
document.addEventListener("visibilitychange", () => { if (!document.hidden) senkronBasla(); });
setInterval(() => { if (!document.hidden) senkronBasla(); }, 30000);
$("#sayfa").addEventListener("contextmenu", e => { const k = e.target.closest("[data-master-kart]"); if (k) { e.preventDefault(); masterMenu(k.dataset.masterKart); } });
let basiliZaman = null;
$("#sayfa").addEventListener("touchstart", e => { const k = e.target.closest("[data-master-kart]"); if (!k || e.target.closest("button")) return; basiliZaman = setTimeout(() => { basiliZaman = null; masterMenu(k.dataset.masterKart); }, 550); }, { passive: true });
["touchend", "touchmove", "touchcancel"].forEach(ev => $("#sayfa").addEventListener(ev, () => { clearTimeout(basiliZaman); basiliZaman = null; }, { passive: true }));
$("#sayfa").addEventListener("input", e => { if (e.target.id === "kart-ara") { filtre.kartArama = e.target.value; const pos = e.target.selectionStart; ciz(); const i = $("#kart-ara"); i.focus(); i.setSelectionRange(pos, pos); } });
$("#sayfa").addEventListener("change", e => { const s = e.target.closest("[data-sira]"); if (s) { filtre[s.dataset.sira] = s.value; filtreKaydet(); const y = window.scrollY; ciz(); window.scrollTo(0, y); } });
$("#sayfa").addEventListener("change", async e => { if (e.target.id === "yedek-yukle" && e.target.files[0]) { try { await V.yedekYukle(e.target.files[0]); bildir("Yedek yüklendi"); } catch (er) { alert(er.message); } } });

async function guncellemeyiZorla() {
  try { const r = await navigator.serviceWorker?.getRegistrations(); for (const x of r || []) await x.unregister(); for (const k of await caches.keys()) if (k !== "hugolizm-resim") await caches.delete(k); } catch {}
  location.reload();
}
const SURUM = "v48 • 26 Aralık 2026";

// ---------- ekleme akışı
$("#fab").addEventListener("click", () => ekleAc());
function ekleAc(tip = "kart", onSorgu = "", mod = "kayit") {
  sheetAc(`
    <h3>${mod === "istek" ? "♡ Wishlist'e ekle" : mod === "vitrin" ? "⌂ Vitrine ekle (katalogdan)" : "Yeni ekle"}</h3>
    <div class="para-sec" id="tip-sec"><button data-tip="kart" class="${tip === "kart" ? "aktif" : ""}">🃏 Tekli kart</button>${mod === "istek" ? "" : `<button data-tip="slab" class="${tip === "slab" ? "aktif" : ""}">🏆 Slab</button>`}<button data-tip="sealed" class="${tip === "sealed" ? "aktif" : ""}">📦 Kapalı ürün</button></div>
    <div class="chip-sira" id="dil-sec" style="margin-top:10px"><button class="chip aktif" data-dil="hepsi">Tüm diller</button><button class="chip" data-dil="EN">İngilizce</button>${K.oyun() === "pk" ? `<button class="chip" data-dil="JP">Japonca</button>` : ""}<button class="chip" data-dil="DIGER">🌏 Diğer diller</button></div>
    <div class="arama" style="margin-top:12px"><input id="katalog-ara" placeholder="${K.oyun() === "op" ? (tip !== "sealed" ? "örn. OP01 luffy 024" : "örn. OP-09 booster box") : tip !== "sealed" ? "örn. 151 charizard ex 199" : "örn. prismatic elite trainer box"}" value="${esc(onSorgu)}" autocomplete="off"><button class="mik" id="mik" title="Sesle söyle">🎤</button></div>
    ${mod === "kayit" ? `<button class="btn tam set-coklu-btn" id="set-coklu">📚 Setten çoklu seç (bir seriden birden fazla kart)</button>` : ""}
    <label class="btn tam tara-btn" id="tara-lbl" style="margin-top:10px;text-transform:none;letter-spacing:0;color:inherit;font-size:15px">📷 Kartı kamerayla tara (beta)<input type="file" id="tara-dosya" accept="image/*" capture="environment" hidden></label>
    <p class="ipucu" id="ses-ipucu">${sesVar() ? "🎤 Mikrofona bas ve söyle: “151 Charizard ex 199, 85 dolara aldım”" : "İpucu: klavyedeki mikrofonla da yazdırabilirsin."}</p>
    <div id="sonuclar" class="sonuc-grid"></div>
    <button class="btn tam ozel-ekle-btn" id="ozel-ekle">＋ Listede yok mu? Kartı elle ekle (Endonezya, Korece, Çince…)</button>`, kok => {
    let aktifTip = tip, sesVerisi = null, aktifDil = "hepsi", tumSonuc = [], gosterilen = 60;
    const ara = () => {
      const q = $("#katalog-ara", kok).value;
      // tüm eşleşmeler bulunur; 60 tane gösterilir, "Daha fazla" ile devamı yüklenir
      gosterilen = 60; tumSonuc = q.trim() ? K.ara(q, aktifTip === "slab" ? "kart" : aktifTip, gosterilen, aktifDil) : [];
      sonucCiz();
    };
    const sonucKutu = u => `<button class="sonuc ${u.tip === "sealed" ? "sealed" : ""}" data-sec="${u.id}"><img ${RS(u.id)} loading="lazy" alt=""><div><b>${esc(u.ad)}</b>${u.dil === "JP" ? "🇯🇵 " : ""}${u.ozel ? "🌏 " + esc(u.dil) + " • " : ""}${esc(u.setKisa || u.set)}<br><em>${u.piyasa != null ? fUSD(u.piyasa) : "fiyat yok"}</em></div></button>`;
    const sonucCiz = () => {
      const q = $("#katalog-ara", kok).value, toplam = tumSonuc.toplam ?? tumSonuc.length, kalan = toplam - gosterilen;
      $("#sonuclar", kok).innerHTML = !q.trim() ? "" : tumSonuc.length ? `<div class="sonuc-sayi">${toplam.toLocaleString("tr-TR")} sonuç${toplam > 60 ? " • aradığını göremiyorsan set adı ya da numara ekle (örn. “151 199”)" : ""}</div>` + tumSonuc.slice(0, gosterilen).map(sonucKutu).join("")
        + (kalan > 0 ? `<button class="btn tam daha-fazla" id="daha-fazla">Daha fazla göster (${kalan.toLocaleString("tr-TR")} sonuç daha)</button>` : "")
        : `<div class="yukleniyor" style="grid-column:1/-1">Sonuç yok. Daha kısa yaz ya da set adını ekle.</div>`;
    };
    $("#katalog-ara", kok).addEventListener("input", ara);
    kok.querySelectorAll("[data-dil]").forEach(b => b.addEventListener("click", () => { aktifDil = b.dataset.dil; kok.querySelectorAll("[data-dil]").forEach(x => x.classList.toggle("aktif", x === b)); ara(); }));
    kok.querySelectorAll("[data-tip]").forEach(b => b.addEventListener("click", () => { aktifTip = b.dataset.tip; kok.querySelectorAll("[data-tip]").forEach(x => x.classList.toggle("aktif", x === b)); ara(); }));
    $("#mik", kok).addEventListener("click", () => {
      const m = $("#mik", kok); m.classList.add("dinliyor"); $("#ses-ipucu", kok).textContent = "Dinliyorum…";
      dinle(metin => { sesVerisi = cozumle(metin); $("#katalog-ara", kok).value = sesVerisi.sorgu; $("#ses-ipucu", kok).textContent = `Duyduğum: “${metin}”${sesVerisi.fiyat ? ` • fiyat ${sesVerisi.fiyat} ${sesVerisi.para === "TRY" ? "TL" : "$"}` : ""}`; ara(); }, () => m.classList.remove("dinliyor"));
    });
    $("#tara-dosya", kok).addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      const ip = $("#ses-ipucu", kok); const sn = $("#sonuclar", kok);
      sn.innerHTML = `<div class="yukleniyor" style="grid-column:1/-1">📷 Kart okunuyor… (ilk seferde birkaç saniye sürebilir)</div>`;
      try {
        const r = await kartiOku(f, (d, o) => { ip.textContent = `Okunuyor: ${d}${o ? " %" + Math.round(o * 100) : ""}`; });
        let bulunan = K.taramadanBul(r.harfler, r.numaralar, 12);
        if (!bulunan.length && r.kelimeler.length) bulunan = K.ara(r.kelimeler.slice(0, 3).join(" "), "kart", 12);
        const tekil = [...new Map(bulunan.sort((a, b) => (b.puan || 0) - (a.puan || 0)).map(u => [u.id, u])).values()].slice(0, 12);
        if (aktifTip === "sealed") { aktifTip = "kart"; kok.querySelectorAll("[data-tip]").forEach(x => x.classList.toggle("aktif", x.dataset.tip === "kart")); }
        if (tekil.length) $("#katalog-ara", kok).value = tekil[0].ad.replace(/ - .*$/, "").replace(/\s*\(.*?\)/g, "");
        ip.textContent = tekil.length ? `📷 Tanınan kart: ${tekil[0].ad.replace(/ - .*$/, "")}. Doğru olanı seç ya da aramaya set adı/numara ekleyip daralt (örn. "151 199").` : "Kart tanınamadı. Kartı yakından, düz ve ışıkta çek ya da adını yaz.";
        sn.innerHTML = tekil.length ? tekil.map(u => `<button class="sonuc" data-sec="${u.id}"><img ${RS(u.id)} loading="lazy" alt=""><div><b>${esc(u.ad)}</b>${u.dil === "JP" ? "🇯🇵 " : ""}${esc(u.setKisa || u.set)}<br><em>${u.piyasa != null ? fUSD(u.piyasa) : "fiyat yok"}</em></div></button>`).join("") : `<div class="yukleniyor" style="grid-column:1/-1">Eşleşen kart bulunamadı.</div>`;
      } catch (er) { sn.innerHTML = `<div class="yukleniyor" style="grid-column:1/-1">Okuma başarısız: ${esc(er.message || er)}</div>`; }
      e.target.value = "";
    });
    $("#sonuclar", kok).addEventListener("click", e => {
      if (e.target.closest("#daha-fazla")) { gosterilen += 60; tumSonuc = K.ara($("#katalog-ara", kok).value, aktifTip === "slab" ? "kart" : aktifTip, gosterilen, aktifDil); sonucCiz(); return; }
      const b = e.target.closest("[data-sec]"); if (!b) return;
      secIsle(K.urun(b.dataset.sec));
    });
    $("#set-coklu", kok)?.addEventListener("click", () => setCokluSec());
    $("#ozel-ekle", kok).addEventListener("click", () => ozelUrunForm(aktifTip === "sealed" ? "sealed" : "kart", $("#katalog-ara", kok).value.trim(), u => secIsle(u)));
    function secIsle(u) {
      if (mod === "istek") return istekForm(null, u);
      if (mod === "vitrin") return vitrinForm(null, { urunId: u.id, tip: u.tip !== "kart" ? "sealed" : aktifTip === "slab" ? "slab" : "kart", ad: u.ad, set: u.set, slab: aktifTip === "slab" && u.tip === "kart" ? { sirket: "PSA", not: "10", sertNo: "" } : null, oneriUSD: aktifTip === "slab" ? null : u.piyasa });
      if (u.tip !== "kart") return sealedForm(null, u, sesVerisi);
      if (aktifTip === "slab") return kartForm(null, u, sesVerisi, null, null, true);
      const elimde = V.veri().kartlar.filter(k => k.urunId === u.id && k.durum !== "satildi" && !slabMi(k));
      if (!elimde.length) return kartForm(null, u, sesVerisi);
      const toplam = elimde.reduce((t, k) => t + Number(k.adet || 1), 0);
      sheetAc(`<div class="detay-ust"><img ${RS(u.id, true)} alt=""><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}</span><span>Koleksiyonunda <b style="display:inline;font-size:15px">${toplam} adet</b> var.</span></div></div>
        ${elimde.map(k => `<button class="liste-satir" data-kart="${k.id}" style="margin-top:8px"><img ${RS(k.urunId, false, k.foto)} alt=""><div class="orta"><b>${esc(k.kondisyon || "")} • ${esc(k.konum || "")}</b><span>${esc(k.alisTarih || "")} • ${k.alisPara === "USD" ? fUSD(k.alisFiyat) : fP(k.alisFiyat)}${Number(k.adet) > 1 ? " ×" + k.adet : ""}</span></div><div class="sag">Aç ›</div></button>`).join("")}
        <button class="btn ana tam" id="v-yeni">＋ Yeni kopya ekle</button>`, k2 => {
        $("#v-yeni", k2).addEventListener("click", () => kartForm(null, u, sesVerisi));
        k2.querySelectorAll("[data-kart]").forEach(x => x.addEventListener("click", () => kartDetay(x.dataset.kart)));
      });
    }
    if (onSorgu) ara(); else setTimeout(() => $("#katalog-ara", kok).focus(), 250);
  });
}
// ---------- setten çoklu kart ekleme
function setCokluSec() {
  sheetAc(`<h3>📚 Setten çoklu ekle</h3>
    <div class="arama"><input id="sc-ara" placeholder="Set adı yaz: örn. 151, aura seeker, prismatic" autocomplete="off"></div>
    <div id="sc-sonuc" style="margin-top:10px"></div>`, kok => {
    const ara = () => {
      const q = $("#sc-ara", kok).value.trim(), r = q ? K.grupAra(q, 25) : [];
      $("#sc-sonuc", kok).innerHTML = r.map(g => `<button class="liste-satir" data-sc-set="${g.id}"><div class="orta"><b>${g.dil === "JP" ? "🇯🇵 " : ""}${esc(g.ad)}</b><span>${esc(g.kisa || "")} • ${esc(g.tarih || "")} • ${K.setGirisleri(g.id).length} kart (versiyonlarıyla)</span></div><span class="ok">›</span></button>`).join("") || (q ? `<p class="ipucu">Set bulunamadı.</p>` : "");
    };
    $("#sc-ara", kok).addEventListener("input", ara); setTimeout(() => $("#sc-ara", kok).focus(), 250);
    $("#sc-sonuc", kok).addEventListener("click", e => { const b = e.target.closest("[data-sc-set]"); if (b) setCokluKartlar(Number(b.dataset.scSet)); });
  });
}
function setCokluKartlar(gid, secili = new Map()) {
  const g = K.grup(gid), tum = K.setGirisleri(gid);
  sheetAc(`<h3>${g?.dil === "JP" ? "🇯🇵 " : ""}${esc(g?.ad || "Set")}</h3>
    <p class="ipucu" style="margin-top:0">Eklemek istediğin kartlara dokun. Aynı karttan birden fazla varsa seçili karttaki + ile adedi artır.</p>
    <div class="arama"><input id="sc-filtre" placeholder="Bu sette ara: isim ya da numara" autocomplete="off"></div>
    <div class="sonuc-grid sc-grid" id="sc-kartlar"></div>
    <div class="sc-alt"><button class="btn" id="sc-temizle">Seçimi temizle</button><button class="btn ana" id="sc-devam" disabled>Devam</button></div>`, kok => {
    const ciz_ = () => {
      const f = $("#sc-filtre", kok).value.trim().toLocaleLowerCase("tr");
      const l = f ? tum.filter(x => `${x.u.ad} ${x.u.numara} ${x.ad}`.toLocaleLowerCase("tr").includes(f)) : tum;
      $("#sc-kartlar", kok).innerHTML = l.map(x => { const n = secili.get(x.anahtar) || 0; return `<button class="sonuc ${n ? "sc-secili" : ""}" data-sc="${esc(x.anahtar)}"><img ${RS(x.u.id)} loading="lazy" alt="">${n ? `<span class="sc-rozet">${n > 1 ? "×" + n : "✓"}</span><span class="sc-arti" data-sc-arti="${esc(x.anahtar)}">+</span>` : ""}<div><b>${esc(kartAdKisa(x.u.ad))}</b>${esc(x.u.numara || "")}${x.ad ? " • " + esc(x.ad) : ""}<br><em>${x.fiyat != null ? fUSD(x.fiyat) : "fiyat yok"}</em></div></button>`; }).join("");
      const adet = [...secili.values()].reduce((t, n) => t + n, 0);
      $("#sc-devam", kok).disabled = !adet; $("#sc-devam", kok).textContent = adet ? `Devam (${adet} kart)` : "Devam";
    };
    ciz_();
    $("#sc-filtre", kok).addEventListener("input", ciz_);
    $("#sc-kartlar", kok).addEventListener("click", e => {
      const a = e.target.closest("[data-sc-arti]"); if (a) { e.stopPropagation(); secili.set(a.dataset.scArti, (secili.get(a.dataset.scArti) || 0) + 1); return ciz_(); }
      const b = e.target.closest("[data-sc]"); if (!b) return;
      if (secili.has(b.dataset.sc)) secili.delete(b.dataset.sc); else secili.set(b.dataset.sc, 1); ciz_();
    });
    $("#sc-temizle", kok).addEventListener("click", () => { secili.clear(); ciz_(); });
    $("#sc-devam", kok).addEventListener("click", () => setCokluForm(gid, secili));
  });
}
function setCokluForm(gid, secili) {
  const tum = new Map(K.setGirisleri(gid).map(x => [x.anahtar, x])), d = V.veri();
  const l = [...secili.entries()].map(([a, n]) => ({ ...tum.get(a), adet: n })).filter(x => x.u);
  const adet = l.reduce((t, x) => t + x.adet, 0), piyasa = l.reduce((t, x) => t + (x.fiyat || 0) * x.adet, 0);
  sheetAc(`<h3>${adet} kartı ekle</h3>
    <div class="sc-ozet">${l.slice(0, 12).map(x => `<img ${RS(x.u.id)} alt="">`).join("")}${l.length > 12 ? `<span>+${l.length - 12}</span>` : ""}</div>
    <p class="ipucu">Toplam piyasa değeri: <b>${fUSD(piyasa)}</b> ≈ ${fTL(piyasa * guncelKur())}</p>
    <label>Portföy</label><select id="sc-pf">${portfoyler().map(x => `<option ${(PF !== "hepsi" ? PF : portfoyler()[0]) === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
    <label>Toplam ne ödedin? (isteğe bağlı)</label><input id="sc-fiyat" inputmode="decimal" placeholder="Boş bırakırsan maliyeti bilinmiyor olarak eklenir">
    ${paraSecHtml("sc", "TRY")}
    <p class="ipucu">Toplam tutar, kartların piyasa değerine göre orantılı bölünür. Sonradan her kartı tek tek düzenleyebilirsin.</p>
    <div class="iki"><div><label>Alış tarihi</label><input id="sc-tarih" type="date" value="${bugun()}"></div><div><label>Konum</label><select id="sc-konum">${d.ayar.konumlar.map(x => `<option>${esc(x)}</option>`).join("")}</select></div></div>
    <div class="iki"><div><label>Kondisyon</label><select id="sc-kond">${["Raw (NM)", "Raw (LP)", "Raw (MP)", "Raw (HP)", "Raw (DMG)", "Diğer"].map(x => `<option>${x}</option>`).join("")}</select></div><div><label>Nereden alındı</label><input id="sc-yer" placeholder="örn. booster, takas, mağaza"></div></div>
    <button class="btn ana tam" id="sc-kaydet">${adet} kartı ekle</button>
    <button class="btn tam" id="sc-geri" style="margin-top:8px">‹ Seçime dön</button>`, kok => {
    paraBagla(kok);
    $("#sc-geri", kok).addEventListener("click", () => setCokluKartlar(gid, secili));
    $("#sc-kaydet", kok).addEventListener("click", () => {
      const toplam = sayi($("#sc-fiyat", kok).value), bilinmiyor = toplam == null || isNaN(toplam), para = paraOku(kok, "sc");
      const agirlik = piyasa > 0 ? x => (x.fiyat || 0) / piyasa : () => 1 / adet;
      for (const x of l) {
        const birim = bilinmiyor ? null : Math.round(toplam * agirlik(x) * 100) / 100;
        V.kartEkle({ urunId: x.u.id, ad: x.u.ad, set: x.u.set, varyant: x.kod, slab: null, degerGecmis: [], foto: null, maliyetYok: bilinmiyor, portfoy: $("#sc-pf", kok).value,
          alisFiyat: bilinmiyor ? null : birim, alisPara: para, alisKur: guncelKur(), adet: x.adet, alisTarih: $("#sc-tarih", kok).value, konum: $("#sc-konum", kok).value,
          kondisyon: $("#sc-kond", kok).value, alisYeri: $("#sc-yer", kok).value.trim(), elleDeger: null, not: "" });
      }
      sheetKapat(); aktifSayfa = "kartlar"; ciz(); window.scrollTo(0, 0); bildir(`${adet} kart eklendi ✓`);
    });
  });
}
const OZEL_DILLER = ["Endonezya", "Korece", "Çince (Geleneksel)", "Çince (Basitleştirilmiş)", "Tayca", "Almanca", "Fransızca", "İtalyanca", "İspanyolca", "Portekizce", "İngilizce", "Japonca", "Diğer"];
function ozelUrunForm(tip = "kart", onAd = "", sonra = null, id = null) {
  const o = id ? (V.veri().ozelUrunler || []).find(x => x.id === id) : { ad: onAd, set: "", numara: "", dil: "Endonezya", collectr: "", deger: "", foto: null, tip };
  if (!o) return;
  sheetAc(`<h3>${id ? "Kart bilgisini düzenle" : tip === "sealed" ? "＋ Listede olmayan kapalı ürün" : "＋ Listede olmayan kart"}</h3>
    <p class="ipucu" style="margin-top:0">TCGplayer listesinde olmayan baskılar için (Endonezya, Korece, Çince…). Bir kere eklersin, sonra aramada çıkar; koleksiyon, slab ve vitrinde normal kart gibi kullanılır. Fiyatı otomatik gelmez, değerini sen girersin.</p>
    <div class="foto-sira"><img id="oz-foto-on" src="${o.foto || K.resim("oz-yok")}" alt=""><label class="btn" style="margin:0;text-transform:none;letter-spacing:0;color:inherit;font-size:14px;flex:1">📷 Fotoğraf ekle<input type="file" id="oz-foto" accept="image/*" hidden></label></div>
    <label>${tip === "sealed" ? "Ürün adı" : "Kart adı"}</label><input id="oz-ad" value="${esc(o.ad)}" placeholder="örn. Pikachu Berkemeja Batik" maxlength="80">
    <div class="iki-kolon"><div><label>Set / seri</label><input id="oz-set" value="${esc(o.set || "")}" placeholder="örn. SV-P Promo" maxlength="60"></div><div><label>Numara</label><input id="oz-no" value="${esc(o.numara || "")}" placeholder="örn. 190/SV-P" maxlength="20"></div></div>
    <label>Dil / baskı</label><select id="oz-dil">${OZEL_DILLER.map(d => `<option ${d === o.dil ? "selected" : ""}>${d}</option>`).join("")}</select>
    <label>Tahmini değer ($, isteğe bağlı)</label><input id="oz-deger" inputmode="decimal" value="${esc(o.deger ?? "")}" placeholder="örn. 25 — Collectr'a bakıp yaz">
    <label>Collectr linki (isteğe bağlı)</label><input id="oz-collectr" value="${esc(o.collectr || "")}" placeholder="https://app.getcollectr.com/…" autocapitalize="off">
    <button class="btn ana tam" id="oz-kaydet">${id ? "Kaydet" : "Ekle ve devam et"}</button>`, kok => {
    let foto = o.foto || null;
    $("#oz-foto", kok).addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; foto = await fotoKucult(f); $("#oz-foto-on", kok).src = foto; });
    $("#oz-kaydet", kok).addEventListener("click", () => {
      const ad = $("#oz-ad", kok).value.trim(); if (!ad) return bildir("Adını yaz");
      const cl = $("#oz-collectr", kok).value.trim();
      if (cl && !/^https:\/\/(app\.|www\.)?getcollectr\.com\//i.test(cl)) return bildir("Collectr linki https://app.getcollectr.com/… ile başlamalı");
      const dg = sayi($("#oz-deger", kok).value);
      const d = { ad, set: $("#oz-set", kok).value.trim(), numara: $("#oz-no", kok).value.trim(), dil: $("#oz-dil", kok).value, collectr: cl, deger: dg != null && !isNaN(dg) ? dg : "", foto, tip: o.tip || tip, oyun: o.oyun || K.oyun() };
      let yeniId = id;
      if (id) V.ozelUrunGuncelle(id, d); else yeniId = V.ozelUrunEkle(d).id;
      K.ozelYukle(V.veri().ozelUrunler);
      bildir(id ? "Kart bilgisi güncellendi" : "Eklendi ✓ Şimdi kendi bilgilerini gir");
      if (sonra) sonra(K.urun(yeniId)); else { sheetKapat(); ciz(); }
    });
  });
}
const paraSecHtml = (ad, p) => `<div class="para-sec" data-para="${ad}"><button type="button" data-p="USD" class="${p === "USD" ? "aktif" : ""}">$ Dolar</button><button type="button" data-p="TRY" class="${p === "TRY" ? "aktif" : ""}">₺ TL</button></div>`;
function paraBagla(kok) { kok.querySelectorAll(".para-sec[data-para]").forEach(g => g.addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; g.dataset.secili = b.dataset.p; g.querySelectorAll("[data-p]").forEach(x => x.classList.toggle("aktif", x === b)); })); }
const paraOku = (kok, ad) => { const g = kok.querySelector(`.para-sec[data-para="${ad}"]`); return g.dataset.secili || g.querySelector(".aktif")?.dataset.p || "USD"; };
const sayi = v => (v === "" || v == null ? null : Number(String(v).replace(",", ".")));

function kartForm(id, u, ses, sonra, onVaryant, slabMod = false) {
  const k = id ? V.veri().kartlar.find(x => x.id === id) : null;
  u ||= K.urun(k.urunId);
  const d = V.veri();
  const sl = k ? slabMi(k) : slabMod, ks = k?.slab || { sirket: "PSA", not: "10", sertNo: "" };
  const rawListe = ["Raw (NM)", "Raw (LP)", "Raw (MP)", "Raw (HP)", "Raw (DMG)", "Diğer"]; if (k?.kondisyon && !sl && !rawListe.includes(k.kondisyon)) rawListe.push(k.kondisyon);
  sheetAc(`
    <h3>${k ? (sl ? "Slabı düzenle" : "Kartı düzenle") : sl ? "🏆 Slab ekle" : "Kart ekle"}</h3>
    <div class="detay-ust"><div class="detay-slab" id="f-slab-on" ${sl ? "" : "hidden"}></div><img id="f-raw-on" ${sl ? "hidden" : ""} ${RS(u.id, true)} alt=""><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}${u.nadirlik ? " • " + esc(u.nadirlik) : ""}</span><span>Piyasa: <b style="display:inline;font-size:14px">${fUSD(u.piyasa)}</b> ≈ ${fTL(u.piyasa * guncelKur())}</span></div></div>
    <div class="uc"><div><label>Alış fiyatı</label><input id="f-fiyat" inputmode="decimal" value="${k?.alisFiyat ?? ses?.fiyat ?? ""}" placeholder="0"></div><div><label>Adet</label><input id="f-adet" inputmode="numeric" value="${k?.adet ?? ses?.adet ?? 1}"></div></div>
    <label>Para birimi</label>${paraSecHtml("alis", k?.alisPara || ses?.para || "USD")}
    <div class="iki"><div><label>Alış tarihi</label><input id="f-tarih" type="date" value="${k?.alisTarih || bugun()}"></div><div><label>Konum</label><select id="f-konum">${d.ayar.konumlar.map(x => `<option ${k?.konum === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></div></div>
    <label class="onay"><input type="checkbox" id="f-slab" ${sl ? "checked" : ""}> 🏆 Graded kart (slab)</label>
    <div id="f-slab-alan" ${sl ? "" : "hidden"}>
      <div class="iki"><div><label>Grading şirketi</label><select id="f-sirket">${SIRKETLER.map(([v, ad]) => `<option value="${v}" ${ks.sirket === v ? "selected" : ""}>${ad}</option>`).join("")}</select></div><div><label>Not (grade)</label><select id="f-not-g">${NOTLAR.map(x => `<option ${String(ks.not) === x ? "selected" : ""}>${x}</option>`).join("")}</select></div></div>
      <label>Sertifika numarası (isteğe bağlı)</label><input id="f-sert" value="${esc(ks.sertNo || "")}" placeholder="örn. 81234567" inputmode="numeric">
    </div>
    <div class="iki"><div id="f-kond-kutu" ${sl ? "hidden" : ""}><label>Kondisyon</label><select id="f-kond">${rawListe.map(x => `<option ${k?.kondisyon === x ? "selected" : ""}>${x}</option>`).join("")}</select></div><div><label>Nereden alındı</label><input id="f-yer" value="${esc(k?.alisYeri || "")}" placeholder="Cardmarket, takas…"></div></div>
    <div class="foto-sira"><img id="f-foto-on" ${RS(u.id, false, k?.foto)} alt=""><label class="btn" style="margin:0;text-transform:none;letter-spacing:0;color:inherit;font-size:14px;flex:1">📷 Kendi fotoğrafını ekle<input type="file" id="f-foto" accept="image/*" hidden></label>${k?.foto ? `<button class="btn" type="button" id="f-foto-sil">Kaldır</button>` : ""}</div>
    ${u.varyantlar?.length > 1 ? `<label>Versiyon</label><div class="para-sec" id="f-var">${u.varyantlar.map(v => `<button type="button" data-v="${esc(v.kod)}" class="${(k?.varyant ?? onVaryant ?? u.varyantlar[0].kod) === v.kod ? "aktif" : ""}">${esc(v.ad)}<br><small>${v.fiyat != null ? fUSD(v.fiyat) : "—"}</small></button>`).join("")}</div>` : ""}
    <label class="onay"><input type="checkbox" id="f-fiyatsiz" ${k?.maliyetYok ? "checked" : ""}> Alış fiyatını bilmiyorum (uzun vade takip — kâra dahil edilmez)</label>
    <label>Portföy</label><select id="f-pf">${portfoyler().map(x => `<option ${(k ? pfAd(k) : PF !== "hepsi" ? PF : portfoyler()[0]) === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
    <label id="f-elle-lbl">${sl ? "Slabın güncel değeri ($)" : "Değeri elle gir ($, boş = otomatik)"}</label><input id="f-elle" inputmode="decimal" value="${k?.elleDeger ?? ""}" placeholder="${sl ? "örn. 450 — eBay satılanlara bakıp yaz" : "Boş bırakırsan TCGplayer fiyatı kullanılır"}">
    <div id="f-graded-kutu" ${sl ? "" : "hidden"}>${gradedButon(u.id, null, "f")}</div><div class="btn-sira" id="f-bak" ${sl ? "" : "hidden"}><a class="btn mini" id="f-ebay" target="_blank" rel="noopener">eBay satılanlar ↗</a><a class="btn mini" href="${K.pcLink(u)}" target="_blank" rel="noopener">PriceCharting ↗</a><a class="btn mini" href="${K.collectrLink(u)}" target="_blank" rel="noopener">Collectr ↗</a></div>
    <label>Not</label><input id="f-not" value="${esc(k?.not || "")}">
    <button class="btn ana tam" id="f-kaydet">${k ? "Kaydet" : "Ekle"}</button>`, kok => {
    paraBagla(kok);
    let foto = k?.foto || null;
    const slabOku = () => ({ sirket: $("#f-sirket", kok).value, not: $("#f-not-g", kok).value, sertNo: $("#f-sert", kok).value.trim() });
    const slabCiz = () => {
      const acik = $("#f-slab", kok).checked;
      $("#f-slab-alan", kok).hidden = !acik; $("#f-kond-kutu", kok).hidden = acik; $("#f-bak", kok).hidden = !acik; $("#f-graded-kutu", kok).hidden = !acik;
      $("#f-slab-on", kok).hidden = !acik; $("#f-raw-on", kok).hidden = acik;
      $("#f-elle-lbl", kok).textContent = acik ? "Slabın güncel değeri ($)" : "Değeri elle gir ($, boş = otomatik)";
      if (acik) { const gecici = { urunId: u.id, ad: u.ad, set: u.set, slab: slabOku() }; $("#f-slab-on", kok).innerHTML = slabGorsel(gecici, true); $("#f-ebay", kok).href = ebayLink(u, gecici); }
    };
    ["#f-slab", "#f-sirket", "#f-not-g", "#f-sert"].forEach(x => $(x, kok).addEventListener(x === "#f-sert" ? "input" : "change", slabCiz)); slabCiz();
    $("#f-var", kok)?.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; kok.querySelectorAll("#f-var [data-v]").forEach(x => x.classList.toggle("aktif", x === b)); });
    $("#f-foto", kok).addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; foto = await fotoKucult(f); $("#f-foto-on", kok).src = foto; });
    $("#f-foto-sil", kok)?.addEventListener("click", () => { foto = null; $("#f-foto-on", kok).src = K.resim(u.id); });
    $("#f-kaydet", kok).addEventListener("click", () => {
      const para = paraOku(kok, "alis");
      const fz = $("#f-fiyatsiz", kok).checked;
      const vSec = $("#f-var .aktif", kok)?.dataset.v ?? (u.varyantlar?.[0]?.kod ?? null);
      const slabAcik = $("#f-slab", kok).checked, elle = sayi($("#f-elle", kok).value);
      const sb = slabAcik ? slabOku() : null;
      let degerGecmis = k?.degerGecmis || [];
      if (slabAcik && elle != null) { const son = degerGecmis[degerGecmis.length - 1]; if (son?.d === bugun()) degerGecmis = [...degerGecmis.slice(0, -1), { d: bugun(), v: elle }]; else if (son?.v !== elle) degerGecmis = [...degerGecmis, { d: bugun(), v: elle }]; }
      const veri = { slab: sb, degerGecmis, urunId: u.id, ad: u.ad, set: u.set, foto, varyant: vSec, maliyetYok: fz, portfoy: $("#f-pf", kok).value, alisFiyat: fz ? null : sayi($("#f-fiyat", kok).value) || 0, alisPara: para, alisKur: k?.alisKur && k.alisPara === para ? k.alisKur : guncelKur(), adet: Math.max(1, sayi($("#f-adet", kok).value) || 1), alisTarih: $("#f-tarih", kok).value, konum: $("#f-konum", kok).value, kondisyon: sb ? `${sb.sirket} ${sb.not}` : $("#f-kond", kok).value, alisYeri: $("#f-yer", kok).value, elleDeger: elle, not: $("#f-not", kok).value };
      k ? V.kartGuncelle(k.id, veri) : V.kartEkle(veri);
      sonra?.();
      sheetKapat(); if (sb) { aktifSayfa = "slab"; filtre.slabDurum = "elimde"; } else { aktifSayfa = "kartlar"; filtre.kartDurum = "elimde"; } ciz(); bildir(k ? "Güncellendi" : sb ? "Slab eklendi 🏆" : "Kart eklendi ✓");
    });
  });
}
function kartDetay(id) {
  const k = V.veri().kartlar.find(x => x.id === id); const h = kartHesap(k); const u = h.u || { id: k.urunId, ad: k.ad, set: k.set, numara: "" };
  const s = k.satis;
  sheetAc(`
    <div class="detay-ust">${slabMi(k) ? `<div class="detay-slab">${slabGorsel(k, true)}</div>` : `<img ${RS(k.urunId, true, k.foto)} alt="">`}<div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}${u.nadirlik ? " • " + esc(u.nadirlik) : ""}</span><span>${k.varyant ? esc(K.varyantAdi(k.varyant)) + " • " : ""}${esc(k.kondisyon || "")} • ${esc(k.konum || "")}</span></div></div>
    <div class="satir-bilgi"><span>Alış</span><b>${k.maliyetYok ? "Bilinmiyor (uzun vade)" : `${k.alisPara === "USD" ? fUSD(k.alisFiyat) + " ≈ " : ""}${fP(cv(k.alisFiyat, k.alisPara, k.alisKur))}`}${h.adet > 1 ? ` ×${h.adet}` : ""}</b></div>
    <div class="satir-bilgi"><span>Portföy</span><b>${esc(pfAd(k))}</b></div>
    <div class="satir-bilgi"><span>Alış tarihi</span><b>${esc(k.alisTarih || "—")}</b></div>
    ${slabMi(k) ? `<div class="satir-bilgi"><span>Slab değeri ${k.otoDeger && !k.otoDeger.yok && k.otoDeger.d === k.degerGecmis?.[k.degerGecmis.length - 1]?.d ? `(otomatik • eBay satışları${k.otoDeger.adet ? ", " + k.otoDeger.adet + " satış" : ""})` : "(senin girdiğin)"}</span><b>${h.piyasaUSD != null ? `${fUSD(h.piyasaUSD)} ≈ ${fTL(h.piyasaUSD * guncelKur())}` : "Girilmedi"}</b></div>
    ${k.degerGecmis?.length ? `<div class="satir-bilgi"><span>Son güncelleme</span><b>${esc(k.degerGecmis[k.degerGecmis.length - 1].d)}${k.degerGecmis.length > 1 ? ` • önceki ${fUSD(k.degerGecmis[k.degerGecmis.length - 2].v)}` : ""}</b></div>` : ""}
    <div class="satir-bilgi"><span>Raw kart fiyatı (TCGplayer)</span><b>${fUSD(u.piyasa)}</b></div>
    ${k.durum !== "satildi" ? gradedButon(k.urunId, k.slab, "d") : ""}
    ${k.durum !== "satildi" ? `<div class="deger-guncelle"><input id="d-deger" inputmode="decimal" placeholder="Yeni değer ($)"><button class="btn ana" id="d-deger-kaydet">Değeri güncelle</button></div>` : ""}`
    : `<div class="satir-bilgi"><span>${u?.ozel ? "Değer (senin girdiğin)" : "Güncel piyasa (TCGplayer)"}</span><b>${fUSD(h.piyasaUSD)} ≈ ${fTL(h.piyasaUSD * guncelKur())}</b></div>`}
    ${s ? `<div class="satir-bilgi"><span>Satış</span><b>${s.para === "USD" ? fUSD(s.fiyat) + " ≈ " : ""}${fP(h.satisTL)} • ${esc(s.tarih)}</b></div><div class="satir-bilgi"><span>Nereye</span><b>${esc(s.yer || "—")}</b></div>` : ""}
    <div class="satir-bilgi"><span>${k.durum === "satildi" ? "Kâr / zarar" : "Kâğıt üzerinde kâr"}</span><b>${karHtml(h.karTL)}</b></div>
    ${k.not ? `<div class="satir-bilgi"><span>Not</span><b>${esc(k.not)}</b></div>` : ""}
    <div class="btn-sira">${slabMi(k) ? `<a class="btn" href="${ebayLink(u, k)}" target="_blank" rel="noopener">eBay satılanlar ↗</a>` : ""}<a class="btn" href="${K.pcLink(u)}" target="_blank" rel="noopener">PriceCharting ↗</a><a class="btn" href="${K.collectrLink(u)}" target="_blank" rel="noopener">Collectr ↗</a>${K.ozelMi(k.urunId) ? `<button class="btn" type="button" data-ozel-duz="${esc(k.urunId)}">✎ Kart bilgisi</button>` : `<a class="btn" href="${K.tcgLink(k.urunId)}" target="_blank" rel="noopener">TCGplayer ↗</a>`}</div>
    <div class="btn-sira">${k.durum === "satildi" ? `<button class="btn" id="d-geri">Satışı geri al</button>` : `<button class="btn ana" id="d-sat">💸 Sattım</button>`}<button class="btn" id="d-duzenle">Düzenle</button></div>
    <button class="btn tam" id="d-vitrin">⌂ Vitrine koy</button><button class="btn tehlike tam" id="d-sil">Sil</button>`, kok => {
    $("#d-duzenle", kok).addEventListener("click", () => kartForm(k.id));
    $("#d-vitrin", kok).addEventListener("click", () => vitrineKoy("kart", k.id));
    $("#d-deger-kaydet", kok)?.addEventListener("click", () => {
      const v = sayi($("#d-deger", kok).value); if (v == null || isNaN(v)) return bildir("Değeri dolar olarak yaz");
      let g = k.degerGecmis || []; const son = g[g.length - 1]; g = son?.d === bugun() ? [...g.slice(0, -1), { d: bugun(), v }] : [...g, { d: bugun(), v }];
      V.kartGuncelle(k.id, { elleDeger: v, degerGecmis: g }); kartDetay(k.id); ciz(); bildir("Slab değeri güncellendi");
    });
    $("#d-sil", kok).addEventListener("click", () => { if (confirm("Bu kart kaydı silinsin mi?")) { V.kartSil(k.id); sheetKapat(); ciz(); bildir("Silindi"); } });
    $("#d-geri", kok)?.addEventListener("click", () => { V.kartGuncelle(k.id, { durum: "elimde", satis: null }); sheetKapat(); ciz(); });
    $("#d-sat", kok)?.addEventListener("click", () => satisFormu(`${u.ad} sattım`, h.piyasaUSD, (fiyat, para, tarih, yer) => { V.kartGuncelle(k.id, { durum: "satildi", satis: { fiyat, para, kur: guncelKur(), tarih, yer } }); sheetKapat(); ciz(); bildir("Satış kaydedildi ✓"); }));
  });
}
function satisFormu(baslik, oneriUSD, tamam, adetli = 0) {
  sheetAc(`
    <h3>${esc(baslik)}</h3>
    <div class="uc"><div><label>Satış fiyatı</label><input id="s-fiyat" inputmode="decimal" placeholder="${oneriUSD ? oneriUSD : 0}"></div>${adetli ? `<div><label>Adet</label><input id="s-adet" inputmode="numeric" value="1"></div>` : "<div></div>"}</div>
    <label>Para birimi</label>${paraSecHtml("satis", "TRY")}
    <div class="iki"><div><label>Tarih</label><input id="s-tarih" type="date" value="${bugun()}"></div><div><label>Nereye / kime</label><input id="s-yer" placeholder="Instagram, Cardmarket…"></div></div>
    <button class="btn ana tam" id="s-kaydet">Kaydet</button>`, kok => {
    paraBagla(kok);
    $("#s-kaydet", kok).addEventListener("click", () => { const f = sayi($("#s-fiyat", kok).value); if (f == null) return alert("Satış fiyatını yaz"); tamam(f, paraOku(kok, "satis"), $("#s-tarih", kok).value, $("#s-yer", kok).value, adetli ? Math.max(1, sayi($("#s-adet", kok).value) || 1) : 1); });
  });
}
function sealedForm(id, u, ses, sonra) {
  const s = id ? V.veri().sealed.find(x => x.id === id) : null;
  u ||= K.urun(s.urunId);
  sheetAc(`
    <h3>${s ? "Kapalı ürünü düzenle" : "Kapalı ürün ekle"}</h3>
    <div class="detay-ust"><img class="sealed-img" ${RS(u.id, true)} alt=""><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}</span><span>Piyasa: ${fUSD(u.piyasa)} ≈ ${fTL(u.piyasa * guncelKur())}</span></div></div>
    <div class="uc"><div><label>Birim alış fiyatı</label><input id="f-fiyat" inputmode="decimal" value="${s?.birimFiyat ?? ses?.fiyat ?? ""}" placeholder="0"></div><div><label>Adet</label><input id="f-adet" inputmode="numeric" value="${s?.adet ?? ses?.adet ?? 1}"></div></div>
    <label>Para birimi</label>${paraSecHtml("alis", s?.alisPara || ses?.para || "TRY")}
    <div class="iki"><div><label>Alış tarihi</label><input id="f-tarih" type="date" value="${s?.alisTarih || bugun()}"></div><div><label>Nereden</label><input id="f-yer" value="${esc(s?.alisYeri || "")}" placeholder="Mağaza, site…"></div></div>
    <div class="foto-sira"><img id="f-foto-on" ${RS(u.id, false, s?.foto)} alt=""><label class="btn" style="margin:0;text-transform:none;letter-spacing:0;color:inherit;font-size:14px;flex:1">📷 Kendi fotoğrafını ekle<input type="file" id="f-foto" accept="image/*" hidden></label>${s?.foto ? `<button class="btn" type="button" id="f-foto-sil">Kaldır</button>` : ""}</div>
    <label class="onay"><input type="checkbox" id="f-fiyatsiz" ${s?.maliyetYok ? "checked" : ""}> Alış fiyatını bilmiyorum (uzun vade takip — kâra dahil edilmez)</label>
    <label>Portföy</label><select id="f-pf">${portfoyler().map(x => `<option ${(s ? pfAd(s) : PF !== "hepsi" ? PF : portfoyler()[0]) === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
    <label>Not</label><input id="f-not" value="${esc(s?.not || "")}">
    <button class="btn ana tam" id="f-kaydet">${s ? "Kaydet" : "Ekle"}</button>`, kok => {
    paraBagla(kok);
    let foto = s?.foto || null;
    $("#f-foto", kok).addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; foto = await fotoKucult(f); $("#f-foto-on", kok).src = foto; });
    $("#f-foto-sil", kok)?.addEventListener("click", () => { foto = null; $("#f-foto-on", kok).src = K.resim(u.id); });
    $("#f-kaydet", kok).addEventListener("click", () => {
      const para = paraOku(kok, "alis");
      const fz = $("#f-fiyatsiz", kok).checked;
      const veri = { urunId: u.id, ad: u.ad, set: u.set, foto, maliyetYok: fz, portfoy: $("#f-pf", kok).value, birimFiyat: fz ? null : sayi($("#f-fiyat", kok).value) || 0, alisPara: para, alisKur: s?.alisKur && s.alisPara === para ? s.alisKur : guncelKur(), adet: Math.max(1, sayi($("#f-adet", kok).value) || 1), alisTarih: $("#f-tarih", kok).value, alisYeri: $("#f-yer", kok).value, not: $("#f-not", kok).value };
      s ? V.sealedGuncelle(s.id, veri) : V.sealedEkle(veri);
      sonra?.();
      sheetKapat(); aktifSayfa = "sealed"; ciz(); bildir(s ? "Güncellendi" : "Kapalı ürün eklendi ✓");
    });
  });
}
function sealedDetay(id) {
  const s = V.veri().sealed.find(x => x.id === id); const h = sealedHesap(s); const u = h.u || { id: s.urunId, ad: s.ad, set: s.set };
  sheetAc(`
    <div class="detay-ust"><img class="sealed-img" ${RS(s.urunId, true, s.foto)} alt=""><div class="bilgi"><b>${esc(u.ad)}</b><span>${esc(u.set)}</span><span>${h.adet} adet alındı • ${esc(s.alisTarih || "")}</span></div></div>
    <div class="istat-grid" style="margin-top:12px"><div class="istat"><div class="baslik">Açılan</div><div class="deger">${h.acilan}</div></div><div class="istat"><div class="baslik">Duran</div><div class="deger">${h.kalan}</div></div><div class="istat"><div class="baslik">Satılan</div><div class="deger">${h.satilan}</div></div><div class="istat"><div class="baslik">Duranların değeri</div><div class="deger" style="font-size:18px">${fP(h.kalanDegerTL)}</div></div></div>
    <div class="satir-bilgi"><span>Portföy</span><b>${esc(pfAd(s))}</b></div>
    ${s.maliyetYok ? `<div class="satir-bilgi"><span>Alış</span><b>Bilinmiyor (uzun vade)</b></div>` : `<div class="satir-bilgi"><span>Toplam harcama</span><b>${fP(h.maliyetTL)}</b></div>
    <div class="satir-bilgi"><span>Birim alış</span><b>${s.alisPara === "USD" ? fUSD(s.birimFiyat) + " ≈ " : ""}${fP(cv(s.birimFiyat, s.alisPara, s.alisKur))}</b></div>`}
    <div class="satir-bilgi"><span>Güncel piyasa (birim)</span><b>${fUSD(h.piyasaUSD)} ≈ ${fTL(h.piyasaUSD * guncelKur())}</b></div>
    <div class="satir-bilgi"><span>Satıştan dönen</span><b>${fP(h.satisTL)}</b></div>
    ${(s.satislar || []).map(x => `<div class="satir-bilgi"><span>• ${esc(x.tarih)} ${esc(x.yer || "")}</span><b>${x.adet} adet • ${x.para === "USD" ? fUSD(x.fiyat) : fTL(x.fiyat)}</b></div>`).join("")}
    <div class="btn-sira"><button class="btn ana" id="d-ac" ${h.kalan ? "" : "disabled"}>✂ 1 tane açtım</button><button class="btn" id="d-sat" ${h.kalan ? "" : "disabled"}>💸 Sattım</button></div>
    <div class="btn-sira"><button class="btn" id="d-geri" ${h.acilan ? "" : "disabled"}>Açmayı geri al</button><button class="btn" id="d-duzenle">Düzenle</button>${K.ozelMi(s.urunId) ? `<button class="btn" type="button" data-ozel-duz="${esc(s.urunId)}">✎ Ürün bilgisi</button>` : `<a class="btn" href="${K.tcgLink(s.urunId)}" target="_blank" rel="noopener">TCGplayer ↗</a>`}</div>
    <button class="btn tam" id="d-vitrin">⌂ Vitrine koy</button><button class="btn tehlike tam" id="d-sil">Sil</button>`, kok => {
    $("#d-ac", kok).addEventListener("click", () => { V.sealedGuncelle(s.id, { acilan: h.acilan + 1 }); sealedDetay(s.id); ciz(); bildir("Hayırlı olsun, bol şans! 🍀"); });
    $("#d-geri", kok).addEventListener("click", () => { V.sealedGuncelle(s.id, { acilan: Math.max(0, h.acilan - 1) }); sealedDetay(s.id); ciz(); });
    $("#d-duzenle", kok).addEventListener("click", () => sealedForm(s.id));
    $("#d-vitrin", kok).addEventListener("click", () => vitrineKoy("sealed", s.id));
    $("#d-sil", kok).addEventListener("click", () => { if (confirm("Bu kapalı ürün kaydı silinsin mi?")) { V.sealedSil(s.id); sheetKapat(); ciz(); } });
    $("#d-sat", kok).addEventListener("click", () => satisFormu(`${u.ad} sattım (toplam tutar)`, null, (fiyat, para, tarih, yer, adet) => { if (adet > h.kalan) return alert(`Elinde ${h.kalan} tane var`); V.sealedGuncelle(s.id, { satislar: [...(s.satislar || []), { adet, fiyat, para, kur: guncelKur(), tarih, yer }] }); sealedDetay(s.id); ciz(); bildir("Satış kaydedildi ✓"); }, 1));
  });
}

$("#btn-para").textContent = MOD === "TRY" ? "₺" : "$";
$("#btn-para").addEventListener("click", () => { MOD = MOD === "TRY" ? "USD" : "TRY"; localStorage.setItem("hugolizm-para", MOD); $("#btn-para").textContent = MOD === "TRY" ? "₺" : "$"; ciz(); bildir(MOD === "TRY" ? "Tutarlar TL gösteriliyor" : "Tutarlar dolar gösteriliyor"); });
$("#btn-ayar").addEventListener("click", () => { aktifSayfa = "ayarlar"; ciz(); window.scrollTo(0, 0); });
$("#btn-yenile").addEventListener("click", async () => { localStorage.removeItem("hugolizm-kur"); await kurYukle(V.veri().ayar.kurElle); vitrinOtoFiyat(true); ciz(); bildir("Kur güncellendi"); });

// ---------- VİTRİN (dükkan modu): basınca uygulamanın geri kalanı kilitlenir, şifreyle açılır
const VKILIT = "hugolizm-vitrin-kilit";
let vitrinKilit = localStorage.getItem(VKILIT) === "1";
const vFiltre = { tip: "hepsi", sira: "yeni" };
const tl0 = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const pinHash = async p => { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hugolizm-vitrin:" + p)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join(""); };
const vitrinler = () => V.veri().vitrin || [];
// mağazalar: "ana" = hugolizm.tcg; diğerlerini Emre ekler. Her ürün x.magaza ile bir mağazaya bağlı (yoksa ana)
const ANA_MAGAZA = { id: "ana", ad: "hugolizm.tcg", aciklama: "Pokémon TCG • kart, slab ve kapalı ürün", iletisim: "Instagram & TikTok @hugolizm.tcg" };
let vMagaza = localStorage.getItem("hugolizm-vitrin-magaza") || "ana";
const magazalar = () => V.veri().magazalar || [];
const tumMagazalar = () => [{ ...ANA_MAGAZA, siparis: V.veri().ayar.anaSiparis || { ig: "hugolizm.tcg" } }, ...magazalar()];
// Sepet siparişi kanalları (müşteri sepetteki ürünleri bunlardan biriyle gönderir)
function siparisAlanlari(s = {}) {
  return `<div class="m-siparis"><label>🛒 Sepet siparişleri nereye gelsin?</label>
    <p class="ipucu" style="margin-top:2px">Müşteri vitrinde ürünleri sepete ekleyip "Sipariş ver" deyince, ürün listesi buradan seçtiği kanalla gelir. Boş bıraktığın kanal müşteriye görünmez.</p>
    <label>WhatsApp numarası</label><input id="m-wa" value="${esc(s.wa ? "+" + s.wa : "")}" placeholder="örn. 0532 123 45 67" inputmode="tel" maxlength="20">
    <label>Instagram kullanıcı adı</label><input id="m-ig" value="${esc(s.ig || "")}" placeholder="örn. hugolizm.tcg" autocapitalize="off" spellcheck="false" maxlength="40">
    <label>E-posta</label><input id="m-eposta" type="email" value="${esc(s.eposta || "")}" placeholder="örn. magaza@gmail.com" autocapitalize="off" maxlength="80"></div>`;
}
function siparisOku(kok) {
  let wa = $("#m-wa", kok).value.replace(/\D/g, ""); if (/^0\d{10}$/.test(wa)) wa = "90" + wa.slice(1); else if (/^5\d{9}$/.test(wa)) wa = "90" + wa;
  const ig = $("#m-ig", kok).value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
  const eposta = $("#m-eposta", kok).value.trim();
  if (wa && !/^\d{10,15}$/.test(wa)) throw new Error("WhatsApp numarası hatalı görünüyor");
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) throw new Error("Instagram kullanıcı adı hatalı görünüyor");
  if (eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new Error("E-posta hatalı görünüyor");
  return { ...(wa ? { wa } : {}), ...(ig ? { ig } : {}), ...(eposta ? { eposta } : {}) };
}
function anaSiparisForm() {
  sheetAc(`<h3>hugolizm.tcg • sipariş ayarları</h3>${siparisAlanlari(tumMagazalar()[0].siparis)}<button class="btn ana tam" id="m-kaydet">Kaydet</button>`, kok => {
    $("#m-kaydet", kok).addEventListener("click", () => {
      let s; try { s = siparisOku(kok); } catch (e) { return bildir(e.message); }
      V.ayarGuncelle({ anaSiparis: s }); sheetKapat(); ciz(); bildir("Sipariş ayarları kaydedildi");
    });
  });
}
const mAktif = () => { const m = tumMagazalar().find(x => x.id === vMagaza); if (!m) vMagaza = "ana"; return m || ANA_MAGAZA; };
const mSec = id => { vMagaza = id; localStorage.setItem("hugolizm-vitrin-magaza", id); };
const mUrunler = (id = vMagaza) => vitrinler().filter(x => (x.magaza || "ana") === id);
const mLogo = m => logoGecerli(m.logo) ? `<img src="${m.logo}" alt="">` : m.id === "ana" ? `<img src="icons/logo.png" alt="">` : `<div class="v-harf">${esc((m.ad || "?").trim().charAt(0).toLocaleUpperCase("tr"))}</div>`;
function magazaSerit(yonet) {
  if (!magazalar().length && !yonet) return "";
  return `<div class="v-magazalar"><span>${yonet ? "Mağazalarım" : "Mağazalar"}</span><div class="chip-sira">${tumMagazalar().map(m => `<button class="chip ${m.id === vMagaza ? "aktif" : ""}" data-vm="${esc(m.id)}">${esc(m.ad)}${yonet ? ` <small>${mUrunler(m.id).filter(x => x.durum !== "satildi").length}</small>` : ""}</button>`).join("")}${yonet ? `<button class="chip v-m-ekle" data-v-mekle>＋ Mağaza ekle</button>` : ""}</div></div>`;
}
const vTL = x => (x.para === "USD" ? x.fiyat * guncelKur() : Number(x.fiyat) || 0);
// toplam: üstteki ₺/$ seçimine göre
const vToplam = l => { const tl = l.reduce((t, x) => t + vTL(x), 0); return MOD === "USD" ? fUSD(tl / guncelKur()) : tl0.format(tl); };
// vitrinde önce büyük dolar, yanında TL; çevrilen taraf "≈" ile
const usdKisa = n => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);
const vFiyat = x => { const usd = x.para === "USD" ? Number(x.fiyat) : (Number(x.fiyat) || 0) / guncelKur(), tl = vTL(x);
  return `<span class="v-usd">${x.para === "USD" ? "" : "≈ "}${usdKisa(usd)}</span><span class="v-tl">${x.para === "USD" ? "≈ " : ""}${tl0.format(tl)}</span>`; };
const V_TIP = { kart: "Kart", slab: "Slab", sealed: "Kapalı ürün" };
const V_DURUM = { satista: "Satışta", rezerve: "Rezerve", satildi: "Satıldı" };
function vGorsel(x, buyuk = false) {
  if (x.tip === "slab" && x.slab) return `<div class="v-slab">${slabGorsel({ urunId: x.urunId, slab: x.slab, foto: x.foto, ad: x.ad, set: x.set }, buyuk)}</div>`;
  if (!x.urunId && !x.foto) return `<div class="v-bos-gorsel">🃏</div>`;
  return `<img class="${x.tip === "sealed" ? "sealed-img" : ""}" ${RS(x.urunId, buyuk, x.foto)} alt="">`;
}

// müşterinin gördüğü sayfa
function vitrinSayfa() {
  const mg = mAktif(), tum = mUrunler(), tipler = ["kart", "slab", "sealed"].filter(t => tum.some(x => x.tip === t && x.durum !== "satildi"));
  if (vFiltre.tip !== "hepsi" && !tipler.includes(vFiltre.tip)) vFiltre.tip = "hepsi";
  const sr = { yeni: (a, b) => (b.olusturma || "").localeCompare(a.olusturma || ""), pahali: (a, b) => vTL(b) - vTL(a), ucuz: (a, b) => vTL(a) - vTL(b) }[vFiltre.sira];
  const l = tum.filter(x => vFiltre.tip === "hepsi" || x.tip === vFiltre.tip).sort((a, b) => (a.durum === "satildi") - (b.durum === "satildi") || sr(a, b));
  return `${magazaSerit(false)}<div class="v-bas">${mLogo(mg)}<div><b>${esc(mg.ad)}</b><span>${esc(mg.aciklama || "")}</span></div></div>
    ${tipler.length > 1 ? `<div class="chip-sira v-chipler"><button class="chip ${vFiltre.tip === "hepsi" ? "aktif" : ""}" data-vf="hepsi">Hepsi</button>${tipler.map(t => `<button class="chip ${vFiltre.tip === t ? "aktif" : ""}" data-vf="${t}">${{ kart: "🃏 Kartlar", slab: "🏆 Slablar", sealed: "📦 Kapalı ürünler" }[t]}</button>`).join("")}</div>` : ""}
    ${l.length ? `<label class="sira-kutu v-sira"><span>↕ Sırala</span><select data-v-sira><option value="yeni" ${vFiltre.sira === "yeni" ? "selected" : ""}>Yeni eklenenler</option><option value="pahali" ${vFiltre.sira === "pahali" ? "selected" : ""}>Fiyat: yüksekten düşüğe</option><option value="ucuz" ${vFiltre.sira === "ucuz" ? "selected" : ""}>Fiyat: düşükten yükseğe</option></select></label>` : ""}
    <div class="v-grid">${l.map(x => `<button class="v-urun ${x.tip} ${x.durum}" data-v-ac="${x.id}"><div class="v-gorsel">${vGorsel(x)}${x.durum !== "satista" ? `<span class="v-serit">${V_DURUM[x.durum]}</span>` : ""}</div>
      <div class="v-bilgi"><b>${esc(kartAdKisa(x.ad || ""))}</b><span>${esc(x.set || "")}</span>${x.not ? `<em>${esc(x.not)}</em>` : ""}<div class="v-fiyat">${x.durum === "satildi" ? "Satıldı" : vFiyat(x)}</div></div></button>`).join("")
      || `<div class="v-bos">Vitrin şu an boş.<br>Yakında yeni ürünler!</div>`}</div>
    <p class="v-alt">Fiyat ve bilgi için sorabilirsin${mg.iletisim ? ` • <b>${esc(mg.iletisim)}</b>` : ""}</p>
    <button class="v-kilit" data-v-kilit aria-label="Kilidi aç">🔒</button>`;
}
function vitrinUrunAc(id) {
  const x = vitrinler().find(y => y.id === id); if (!x) return;
  sheetAc(`<div class="v-detay"><div class="v-detay-gorsel">${vGorsel(x, true)}</div>
    <b class="v-detay-ad">${esc(x.ad || "")}</b><span class="v-detay-set">${esc(x.set || "")}${x.tip === "slab" && x.slab ? ` • ${esc(slabAd(x))}` : ""}</span>
    ${x.not ? `<p class="v-detay-not">${esc(x.not)}</p>` : ""}
    <div class="v-detay-fiyat ${x.durum}">${x.durum === "satildi" ? "Satıldı" : vFiyat(x)}${x.durum === "rezerve" ? `<small>Rezerve</small>` : ""}</div></div>`);
}

// sahibin düzenlediği sayfa
function vitrinYonetSayfa() {
  const mg = mAktif(), l = [...mUrunler()].sort((a, b) => (a.durum === "satildi") - (b.durum === "satildi") || (b.olusturma || "").localeCompare(a.olusturma || ""));
  const sat = l.filter(x => x.durum !== "satildi"), rez = l.filter(x => x.durum === "rezerve").length, satildi = l.length - sat.length;
  return `<button class="v-geri" data-v-liste>‹ Mağazalar</button><div class="v-bas v-yonet-bas">${mLogo(mg)}<div><b>${mg.id === "ana" ? "Vitrinim" : esc(mg.ad)}</b><span>${mg.id === "ana" ? "Müşteriler bu ürünleri ve senin fiyatlarını görür" : "Eklediğin mağaza • ürünleri ve fiyatları sen girersin"}</span></div><button class="v-m-duz" data-v-mduz="${esc(mg.id)}" aria-label="${mg.id === "ana" ? "Sipariş ayarları" : "Mağazayı düzenle"}">✎</button></div>
    <div class="v-ozet"><div><span>Satışta</span><b>${sat.length - rez}</b></div><div><span>Rezerve</span><b>${rez}</b></div><div><span>Satıldı</span><b>${satildi}</b></div><div class="genis"><span>Vitrin toplamı</span><b class="yesil">${vToplam(sat)}</b></div></div>
    <button class="btn ana tam v-ac-btn" data-v-kilitle>🔒 Vitrini aç • müşteri görünümü</button>
    <div class="btn-sira"><button class="btn" data-v-koleksiyon>＋ Koleksiyonumdan</button><button class="btn" data-v-katalog>＋ Katalogdan</button></div>
    <button class="btn tam" data-v-paylas style="margin-top:8px">🔗 ${mg.id === "ana" ? "Vitrin linkini paylaş" : esc(mg.ad) + " linkini paylaş"}${V.veri().ayar.vitrinYayin ? " • yayında" : ""}</button>
    ${l.length ? `<p class="ipucu" style="margin:14px 2px 10px">Ürüne dokun → fiyatı, notu ya da durumu değiştir. ⟳ işaretli fiyatlar piyasayla otomatik değişir.</p>${vitrinBagsiz().length ? `<button class="chip" data-v-bagla style="margin:0 2px 10px">⟳ Sabit fiyatlı ${vitrinBagsiz().length} ürünü otomatiğe bağla</button>` : ""}
    <div class="v-grid">${l.map(x => `<button class="v-urun v-yonet ${x.tip} ${x.durum}" data-v-duzenle="${x.id}"><div class="v-gorsel">${vGorsel(x)}<span class="v-durum-rozet ${x.durum}">${V_DURUM[x.durum]}</span><span class="v-kalem">✎</span></div>
      <div class="v-bilgi"><b>${esc(kartAdKisa(x.ad || ""))}</b><span>${V_TIP[x.tip]}${x.tip === "slab" && x.slab ? " • " + esc(slabAd(x)) : ""}</span>${x.not ? `<em>${esc(x.not)}</em>` : ""}<div class="v-fiyat">${vFiyat(x)}</div>${x.carpan > 0 && x.durum !== "satildi" ? `<small class="v-oto">⟳ Piyasa ${carpanYaz(x.carpan)}</small>` : ""}</div></button>`).join("")}</div>`
      : `<div class="bos" style="margin-top:14px">Vitrin boş. Koleksiyonundan ya da katalogdan ürün ekle, fiyatını sen belirle.</div>`}
    <p class="ipucu" style="margin-top:14px">Vitrini açınca uygulamanın geri kalanı kilitlenir. Geri dönmek için sağ alttaki 🔒 ve şifren.</p>`;
}
function vitrinAc() {
  if (!vitrinler().length) { aktifSayfa = "vitrinYonet"; ciz(); window.scrollTo(0, 0); return bildir("Önce vitrine ürün ekle"); }
  if (!V.veri().ayar.vitrinPin) return pinBelirle(kilitle);
  kilitle();
}
function kilitle() { vitrinKilit = true; localStorage.setItem(VKILIT, "1"); sheetKapat(); ciz(); window.scrollTo(0, 0); }
function kilidiAc() { vitrinKilit = false; localStorage.removeItem(VKILIT); aktifSayfa = "vitrinYonet"; sheetKapat(); ciz(); window.scrollTo(0, 0); bildir("Kilit açıldı"); }
function pinBelirle(sonra) {
  const var_ = !!V.veri().ayar.vitrinPin;
  sheetAc(`<h3>🔑 Vitrin şifresi ${var_ ? "değiştir" : "belirle"}</h3>
    <p class="ipucu" style="margin-top:0">Vitrin açıkken uygulamaya geri dönmek için bu şifre sorulacak. En az 4 rakam. Unutursan bulut hesabının şifresiyle de açabilirsin.</p>
    ${var_ ? `<label>Şu anki şifre</label><input id="p-eski" type="password" inputmode="numeric" autocomplete="off">` : ""}
    <label>Yeni şifre</label><input id="p-1" type="password" inputmode="numeric" autocomplete="new-password">
    <label>Yeni şifre (tekrar)</label><input id="p-2" type="password" inputmode="numeric" autocomplete="new-password">
    <button class="btn ana tam" id="p-kaydet">Kaydet${sonra ? " ve vitrini aç" : ""}</button>`, kok => {
    setTimeout(() => $(var_ ? "#p-eski" : "#p-1", kok)?.focus(), 200);
    $("#p-kaydet", kok).addEventListener("click", async () => {
      if (var_ && await pinHash($("#p-eski", kok).value) !== V.veri().ayar.vitrinPin) return bildir("Şu anki şifre yanlış");
      const a = $("#p-1", kok).value.trim(), b2 = $("#p-2", kok).value.trim();
      if (!/^\d{4,8}$/.test(a)) return bildir("4-8 rakamlı bir şifre yaz");
      if (a !== b2) return bildir("Şifreler aynı değil");
      V.ayarGuncelle({ vitrinPin: await pinHash(a) }); sheetKapat(); bildir("Vitrin şifresi kaydedildi ✓");
      if (sonra) sonra(); else ciz();
    });
  });
}
let pinHata = 0, pinBekle = 0;
function kilitEkrani() {
  sheetAc(`<h3>🔒 Vitrin kilidi</h3><label>Şifre</label><input id="k-pin" type="password" inputmode="numeric" autocomplete="off" class="pin-giris">
    <button class="btn ana tam" id="k-ac">Kilidi aç</button><button class="btn tam" id="k-unuttum" style="margin-top:8px">Şifremi unuttum</button>`, kok => {
    setTimeout(() => $("#k-pin", kok)?.focus(), 200);
    const dene = async () => {
      if (Date.now() < pinBekle) return bildir(`Çok fazla deneme, ${Math.ceil((pinBekle - Date.now()) / 1000)} sn bekle`);
      if (await pinHash($("#k-pin", kok).value.trim()) === V.veri().ayar.vitrinPin) { pinHata = 0; return kilidiAc(); }
      if (++pinHata >= 5) { pinBekle = Date.now() + 30000; pinHata = 0; }
      $("#k-pin", kok).value = ""; bildir("Şifre yanlış");
    };
    $("#k-ac", kok).addEventListener("click", dene);
    $("#k-pin", kok).addEventListener("keydown", e => { if (e.key === "Enter") dene(); });
    $("#k-unuttum", kok).addEventListener("click", () => {
      const bd = B.bulutDurum();
      if (!bd.bagli) return bildir("Bulut hesabı bağlı değil; şifre sadece vitrin şifresiyle açılır");
      sheetAc(`<h3>Bulut hesabınla aç</h3><p class="ipucu" style="margin-top:0">${esc(bd.kullanici?.email || "")} hesabının şifresini yaz.</p><label>Hesap şifresi</label><input id="k-hesap" type="password" autocomplete="current-password"><button class="btn ana tam" id="k-hesap-ac">Kilidi aç</button>`, k2 => {
        $("#k-hesap-ac", k2).addEventListener("click", async () => {
          try { await B.girisYap(bd.kullanici.email, $("#k-hesap", k2).value); kilidiAc(); pinBelirle(); } catch { bildir("Hesap şifresi yanlış"); }
        });
      });
    });
  });
}
// vitrine ekle / düzenle formu
// koleksiyon kaydından vitrin taslağı (oneriUSD = piyasa önerisi)
function vitrinTaslak(tip, id) {
  if (tip === "kart") {
    const k = V.veri().kartlar.find(x => x.id === id); if (!k) return null; const u = K.urun(k.urunId), sl = slabMi(k);
    return { kayitId: k.id, urunId: k.urunId, tip: sl ? "slab" : "kart", ad: u?.ad || k.ad, set: u?.set || k.set, foto: k.foto || null, slab: sl ? { ...k.slab } : null,
      oneriUSD: vitrinPiyasa({ kayitId: k.id, tip: sl ? "slab" : "kart" }) };
  }
  const s = V.veri().sealed.find(x => x.id === id); if (!s) return null; const u = K.urun(s.urunId);
  return { kayitId: s.id, urunId: s.urunId, tip: "sealed", ad: u?.ad || s.ad, set: u?.set || s.set, foto: s.foto || null, oneriUSD: vitrinPiyasa({ kayitId: s.id, tip: "sealed" }) };
}
function vitrineKoy(tip, id) {
  const var_ = mUrunler().find(x => x.kayitId === id && x.durum !== "satildi");
  if (var_) return vitrinForm(var_.id);
  const t = vitrinTaslak(tip, id); if (t) vitrinForm(null, t);
}
// fiyatı piyasa × çarpan olarak yuvarla (TL 50'lik, USD tam ya da 0,5)
const carpanFiyat = (usd, tlMi) => tlMi ? Math.max(50, Math.round(usd * guncelKur() / 50) * 50) : usd >= 20 ? Math.round(usd) : Math.max(0.5, Math.round(usd * 2) / 2);
// ---------- otomatik vitrin fiyatı: x.carpan kayıtlıysa fiyat = güncel değer × çarpan
// güncel değer: koleksiyon kaydı varsa oradaki değer (elle girilen önce), yoksa katalog piyasası; koleksiyonda olmayan slabda x.baz (eBay)
function vitrinPiyasa(x) {
  const art = v => (v != null && v !== "" && Number(v) > 0 ? Number(v) : null);
  if (x.kayitId) {
    const sd = x.tip === "sealed", k = (sd ? V.veri().sealed : V.veri().kartlar).find(y => y.id === x.kayitId);
    return k ? art((sd ? sealedHesap(k) : kartHesap(k)).piyasaUSD) : null;
  }
  return art(x.tip === "slab" ? x.baz : K.urun(x.urunId)?.piyasa);
}
const carpanYaz = c => "×" + String(Math.round(c * 100) / 100).replace(".", ",");
const otoBaz = new Map(); // ürün → son hesapta kullanılan değer (senkronda cihazlar birbirinin fiyatını ezmesin diye)
let otoHazir = false; // katalog ve kur yüklenince true
// tam=true: hepsini baştan hesapla (açılış, kur değişimi). Yoksa sadece değeri değişenler. Rezerve ve satılanlara dokunmaz.
function vitrinOtoFiyat(tam = false) {
  if (!otoHazir || !navigator.onLine || /varsayılan/.test(kurBilgi()?.kaynak || "")) return 0;
  const l = [];
  for (const x of vitrinler()) {
    if (!(x.carpan > 0) || x.durum !== "satista") continue;
    const p = vitrinPiyasa(x); if (!p) continue;
    const imza = p + "|" + x.carpan + "|" + x.para, ayni = (otoBaz.get(x.id) ?? imza) === imza;
    otoBaz.set(x.id, imza);
    if (ayni && !tam) continue;
    const f = carpanFiyat(p * x.carpan, x.para !== "USD");
    if (f !== Number(x.fiyat)) l.push([x.id, { fiyat: f }]);
  }
  if (l.length) V.vitrinToplu(l);
  return l.length;
}
// çarpanı kayıtlı olmayan (eski) ürünleri otomatik fiyata bağla
const vitrinBagsiz = () => mUrunler().filter(x => x.durum === "satista" && !(x.carpan > 0) && Number(x.fiyat) > 0 && vitrinPiyasa(x));
function carpanBaglaForm() {
  const l = vitrinBagsiz().map(x => { const p = vitrinPiyasa(x), usd = x.para === "USD" ? Number(x.fiyat) : x.fiyat / guncelKur(); const c = Math.max(0.01, Math.round(usd / p * 100) / 100); return { x, p, kendi: c, c, sec: true }; });
  if (!l.length) return bildir("Bağlanacak ürün yok");
  sheetAc(`<div class="ks-ust"><h3>⟳ Otomatik fiyata bağla</h3>
    <p class="ipucu" style="margin-top:0">Seçtiğin ürünlerin fiyatı bundan sonra piyasayla birlikte değişir. Yazan çarpan, bugünkü fiyatından hesaplandı; istersen değiştir.</p>
    <div class="carpan-sira tek"><span>Hepsine</span><button type="button" class="chip carpan aktif" data-cb="kendi">Kendi oranı</button>${[1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2].map(m => `<button type="button" class="chip carpan" data-cb="${m}">${carpanYaz(m)}</button>`).join("")}</div></div>
    <div class="tv-liste" id="cb-liste"></div>
    <div class="sc-alt"><button class="btn ana" id="cb-kaydet"></button></div>`, kok => {
    const yeniF = o => carpanFiyat(o.p * o.c, o.x.para !== "USD"), fy = (x, f) => x.para === "USD" ? fUSD(f) : tl0.format(f);
    const alt = o => `${fy(o.x, o.x.fiyat)} → ${o.c > 0 ? fy(o.x, yeniF(o)) : "?"}`;
    const say = () => { const n = l.filter(o => o.sec).length; $("#cb-kaydet", kok).disabled = !n; $("#cb-kaydet", kok).textContent = n ? `${n} ürünü bağla` : "Ürün seç"; };
    const yaz = () => { $("#cb-liste", kok).innerHTML = l.map((o, n) => `<div class="tv-satir"><input type="checkbox" class="cb-kutu" data-cs="${n}" ${o.sec ? "checked" : ""} aria-label="Seç"><div class="v-mini">${vGorsel(o.x)}</div><div class="orta"><b>${esc(o.x.ad || "")}</b><span>Piyasa ${fUSD(o.p)}</span><span data-ca="${n}">${alt(o)}</span></div><input data-cc="${n}" inputmode="decimal" value="${String(o.c).replace(".", ",")}" aria-label="Çarpan"></div>`).join(""); say(); };
    yaz();
    kok.querySelectorAll("[data-cb]").forEach(b => b.addEventListener("click", () => { kok.querySelectorAll("[data-cb]").forEach(y => y.classList.toggle("aktif", y === b)); l.forEach(o => o.c = b.dataset.cb === "kendi" ? o.kendi : Number(b.dataset.cb)); yaz(); }));
    $("#cb-liste", kok).addEventListener("input", e => { const d = e.target.dataset;
      if (d.cs) { l[d.cs].sec = e.target.checked; say(); }
      else if (d.cc) { const o = l[d.cc]; o.c = Number(String(e.target.value).replace(",", ".").replace(/^[x×]/i, "")) || 0; $(`[data-ca="${d.cc}"]`, kok).textContent = alt(o); } });
    $("#cb-kaydet", kok).addEventListener("click", () => {
      const s = l.filter(o => o.sec); if (s.some(o => !(o.c > 0))) return bildir("Çarpanı eksik ürün var");
      V.vitrinToplu(s.map(o => [o.x.id, { carpan: o.c, fiyat: yeniF(o) }])); sheetKapat(); ciz(); bildir(`${s.length} ürün otomatik fiyata bağlandı ✓`);
    });
  });
}
// koleksiyondan çoklu seçilenleri tek seferde vitrine koy
function topluVitrinForm(anahtarlar) {
  const l = anahtarlar.map(a => { const [t, i] = a.split(":"); return { a, x: vitrinTaslak(t, i) }; }).filter(o => o.x);
  if (!l.length) return koleksiyondanSec();
  let carpan = 1.5;
  sheetAc(`<div class="ks-ust">
    <h3>⌂ ${l.length} ürünü vitrine koy</h3>
    <div class="carpan-sira tek"><span>Piyasanın</span>${[1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2].map(m => `<button type="button" class="chip carpan ${m === carpan ? "aktif" : ""}" data-carpan="${m}">×${m}</button>`).join("")}<input id="tv-carpan" inputmode="decimal" placeholder="×?" aria-label="Kendi çarpanın"></div>
    <div class="tv-para">${paraSecHtml("tv", "TRY")}</div>
    <div id="tv-ozet" class="ipucu"></div>
    </div>
    <div id="tv-liste" class="tv-liste"></div>
    <label>Not (hepsine, müşteri görür)</label><input id="tv-not" placeholder="boş bırakabilirsin">
    ${magazalar().length ? `<label>Mağaza</label><select id="tv-magaza">${tumMagazalar().map(m => `<option value="${esc(m.id)}" ${vMagaza === m.id ? "selected" : ""}>${esc(m.ad)}</option>`).join("")}</select>` : ""}
    <div class="sc-alt"><button class="btn" id="tv-geri">‹ Seçime dön</button><button class="btn ana" id="tv-kaydet">Hepsini vitrine koy</button></div>`, kok => {
    paraBagla(kok);
    const tlMi = () => paraOku(kok, "tv") === "TRY";
    const yaz = () => {
      const tl = tlMi();
      $("#tv-liste", kok).innerHTML = l.map((o, n) => { const p = o.x.oneriUSD; const v = p ? carpanFiyat(p * carpan, tl) : "";
        return `<div class="tv-satir"><div class="v-mini">${vGorsel(o.x)}</div><div class="orta"><b>${esc(o.x.ad || "")}</b><span>${o.x.tip === "slab" && o.x.slab ? "🏆 " + esc(slabAd(o.x)) + " • " : ""}${esc(o.x.set || "")}</span><span>${p ? "Piyasa " + fUSD(p) : "⚠️ piyasa yok, elle yaz"}</span></div><input data-tv="${n}" inputmode="decimal" value="${String(v).replace(".", ",")}" placeholder="fiyat"></div>`; }).join("");
      const eksik = l.filter(o => !o.x.oneriUSD).length;
      $("#tv-ozet", kok).textContent = `Piyasa × ${carpan}${tl ? ", 50 TL'ye yuvarlı" : ""}. Fiyatlar piyasayla otomatik değişir; elle yazdığın fiyat sabit kalır.${eksik ? ` ⚠️ ${eksik} üründe piyasa yok, elle yaz.` : ""}`;
    };
    yaz();
    const sec = m => { if (!(m > 0)) return; carpan = m; kok.querySelectorAll("[data-carpan]").forEach(b => b.classList.toggle("aktif", Number(b.dataset.carpan) === m)); yaz(); };
    kok.querySelectorAll("[data-carpan]").forEach(b => b.addEventListener("click", () => { $("#tv-carpan", kok).value = ""; sec(Number(b.dataset.carpan)); }));
    $("#tv-carpan", kok).addEventListener("input", e => sec(Number(String(e.target.value).replace(",", ".").replace(/^[x×]/i, ""))));
    kok.querySelectorAll('.para-sec[data-para="tv"] [data-p]').forEach(b => b.addEventListener("click", () => setTimeout(yaz, 0)));
    $("#tv-geri", kok).addEventListener("click", () => koleksiyondanSec());
    $("#tv-kaydet", kok).addEventListener("click", () => {
      const girdiler = [...kok.querySelectorAll("[data-tv]")], fiyatlar = girdiler.map(i => sayi(i.value));
      const bos = fiyatlar.filter(f => f == null || isNaN(f) || f <= 0).length;
      if (bos) return bildir(`${bos} üründe fiyat eksik`);
      const para = paraOku(kok, "tv"), not = $("#tv-not", kok).value.trim(), magaza = $("#tv-magaza", kok)?.value || vMagaza;
      const vit = new Set(vitrinler().filter(x => x.durum !== "satildi" && (x.magaza || "ana") === magaza).map(x => x.kayitId));
      let n = 0;
      l.forEach((o, i) => { if (vit.has(o.x.kayitId)) return; const { oneriUSD, ...temiz } = o.x, oto = oneriUSD && girdiler[i].value === girdiler[i].defaultValue; V.vitrinEkle({ ...temiz, fiyat: fiyatlar[i], para, not, durum: "satista", magaza, carpan: oto ? carpan : null }); n++; });
      ksSecili.clear(); ksF.coklu = false; mSec(magaza);
      sheetKapat(); aktifSayfa = "vitrinYonet"; ciz(); window.scrollTo(0, 0); bildir(`${n} ürün vitrine kondu ✓`);
    });
  });
}
function vitrinForm(id, yeni) {
  const x = id ? vitrinler().find(y => y.id === id) : { para: "TRY", durum: "satista", not: "", fiyat: "", magaza: vMagaza, ...yeni };
  let oneri = x.oneriUSD ?? vitrinPiyasa(x) ?? (x.tip !== "slab" ? K.urun(x.urunId)?.piyasa : null);
  const oneriTLf = () => Math.round(oneri * guncelKur() / 50) * 50;
  const slabSec = x.tip === "slab" && !x.kayitId;
  sheetAc(`<h3>${id ? "Vitrin ürününü düzenle" : "⌂ Vitrine koy"}</h3>
    <div class="detay-ust"><div class="v-mini buyuk">${vGorsel(x)}</div><div class="bilgi"><b>${esc(x.ad || "")}</b><span>${esc(x.set || "")}</span><span>${V_TIP[x.tip]}${x.tip === "slab" && x.slab && !slabSec ? " • " + esc(slabAd(x)) : ""}</span></div></div>
    ${slabSec ? `<div class="iki"><div><label>Grading şirketi</label><select id="v-sirket">${SIRKETLER.map(([v, ad]) => `<option value="${v}" ${x.slab?.sirket === v ? "selected" : ""}>${ad}</option>`).join("")}</select></div><div><label>Not</label><select id="v-not-g">${NOTLAR.map(n => `<option ${String(x.slab?.not) === n ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>` : ""}
    <label>Satış fiyatın</label><div class="iki"><input id="v-fiyat" inputmode="decimal" value="${x.fiyat ?? ""}" placeholder="0">${paraSecHtml("vitrin", x.para === "USD" ? "USD" : "TRY")}</div>
    <div id="v-carpan-blok" ${oneri ? "" : "hidden"}><button type="button" class="chip" id="v-oneri" style="margin-top:8px"></button>
    <div class="carpan-sira"><span>Piyasanın</span>${[1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2].map(m => `<button type="button" class="chip carpan" data-carpan="${m}">×${m}</button>`).join("")}<input id="v-carpan" inputmode="decimal" placeholder="×?" aria-label="Kendi çarpanın"></div>
    <div class="ipucu" id="v-carpan-not"></div></div>
    ${x.tip === "slab" && x.urunId ? gradedButon(x.urunId, x.slab, "v") : ""}
    <label>Not (müşteri görür)</label><input id="v-not" value="${esc(x.not || "")}" placeholder="örn. NM, pazarlık payı var, kutusu açılmamış">
    ${magazalar().length ? `<label>Mağaza</label><select id="v-magaza">${tumMagazalar().map(m => `<option value="${esc(m.id)}" ${(x.magaza || "ana") === m.id ? "selected" : ""}>${esc(m.ad)}</option>`).join("")}</select>` : ""}
    <label>Durum</label><div class="para-sec" id="v-durum">${Object.entries(V_DURUM).map(([k, a]) => `<button type="button" data-d="${k}" class="${x.durum === k ? "aktif" : ""}">${a}</button>`).join("")}</div>
    <button class="btn ana tam" id="v-kaydet">${id ? "Kaydet" : "Vitrine koy"}</button>
    ${id ? `<button class="btn tehlike tam" id="v-sil">Vitrinden kaldır</button>` : ""}`, kok => {
    paraBagla(kok);
    let durum = x.durum;
    kok.querySelectorAll("#v-durum [data-d]").forEach(b => b.addEventListener("click", () => { durum = b.dataset.d; kok.querySelectorAll("#v-durum [data-d]").forEach(y => y.classList.toggle("aktif", y === b)); }));
    // çarpan seçilince fiyat otomatik olur; fiyat elle yazılınca sabitlenir
    let oto = x.carpan > 0 ? Number(x.carpan) : null, baz = x.baz ?? null;
    const goster = () => {
      $("#v-carpan-blok", kok).hidden = !oneri;
      if (oneri) $("#v-oneri", kok).textContent = `Piyasa ≈ ${tl0.format(oneriTLf())} (${fUSD(oneri)}) • kullan`;
      kok.querySelectorAll("[data-carpan]").forEach(b => b.classList.toggle("aktif", Number(b.dataset.carpan) === oto));
      $("#v-carpan-not", kok).textContent = oto && oneri ? `⟳ Otomatik: piyasa ${fUSD(oneri)} ${carpanYaz(oto)}. Piyasa ya da koleksiyondaki değer değişince bu fiyat da değişir.` : "Fiyat sabit. Çarpan seçersen piyasayla birlikte otomatik değişir.";
    };
    const carpanUygula = m => {
      if (!(m > 0)) { oto = null; return goster(); }
      oto = m;
      if (oneri) $("#v-fiyat", kok).value = String(carpanFiyat(oneri * m, paraOku(kok, "vitrin") === "TRY")).replace(".", ",");
      goster();
    };
    const elle = () => { oto = null; $("#v-carpan", kok).value = ""; goster(); };
    if (oto && ![1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2].includes(oto)) $("#v-carpan", kok).value = String(oto).replace(".", ",");
    goster();
    kok.querySelectorAll("[data-carpan]").forEach(b => b.addEventListener("click", () => { $("#v-carpan", kok).value = ""; carpanUygula(Number(b.dataset.carpan)); }));
    $("#v-carpan", kok).addEventListener("input", e => carpanUygula(Number(String(e.target.value).replace(",", ".").replace(/^[x×]/i, ""))));
    $("#v-fiyat", kok).addEventListener("input", elle);
    // graded listesinden fiyat seçildi: koleksiyonda olmayan slabda bu değer çarpanın temeli olur
    $("#v-fiyat", kok).addEventListener("graded", e => { if (x.kayitId) return elle(); baz = oneri = e.detail; if (oto) carpanUygula(oto); else goster(); });
    kok.querySelectorAll("#v-sirket, #v-not-g").forEach(s => s.addEventListener("change", () => { baz = oneri = null; elle(); }));
    kok.querySelectorAll('.para-sec[data-para="vitrin"] [data-p]').forEach(b => b.addEventListener("click", () => setTimeout(() => { if (oto) carpanUygula(oto); }, 0)));
    $("#v-oneri", kok).addEventListener("click", () => { elle(); $("#v-fiyat", kok).value = oneriTLf(); kok.querySelector('.para-sec[data-para="vitrin"] [data-p="TRY"]')?.click(); });
    $("#v-kaydet", kok).addEventListener("click", () => {
      const f = sayi($("#v-fiyat", kok).value); if (f == null || isNaN(f) || f <= 0) return bildir("Satış fiyatını yaz");
      const d = { fiyat: f, para: paraOku(kok, "vitrin"), not: $("#v-not", kok).value.trim(), durum, magaza: $("#v-magaza", kok)?.value || x.magaza || "ana", carpan: oto, baz };
      if (slabSec) d.slab = { sirket: $("#v-sirket", kok).value, not: $("#v-not-g", kok).value, sertNo: "" };
      if (id) { otoBaz.set(id, ""); V.vitrinGuncelle(id, d); } else { const { oneriUSD, ...temiz } = x; V.vitrinEkle({ ...temiz, ...d }); }
      sheetKapat(); if (aktifSayfa !== "vitrinYonet") aktifSayfa = "vitrinYonet"; ciz(); bildir(id ? "Güncellendi" : "Vitrine kondu ✓");
    });
    $("#v-sil", kok)?.addEventListener("click", () => { if (confirm("Bu ürün vitrinden kaldırılsın mı? (Koleksiyonundaki kayıt silinmez.)")) { V.vitrinSil(id); sheetKapat(); ciz(); } });
  });
}
// vitrine koleksiyondan ekleme: tür, portföy (dosya/binder), konum, dil, sıralama ve arama ile daralt
const ksF = { tip: "kart", pf: "hepsi", konum: "hepsi", dil: "hepsi", sira: "deger", gizle: false, q: "", coklu: false, acik: false };
const ksSecili = new Set(); // çoklu seçim: "kart:id" / "sealed:id"
function koleksiyondanSec() {
  const vit = new Set(mUrunler().filter(x => x.durum !== "satildi").map(x => x.kayitId));
  const hepsi = [...V.veri().kartlar.filter(k => k.durum !== "satildi").map(k => ({ tip: slabMi(k) ? "slab" : "kart", k, deger: kartHesap(k).piyasaUSD })),
    ...V.veri().sealed.filter(s => sealedHesap(s).kalan > 0).map(s => ({ tip: "sealed", k: s, deger: sealedHesap(s).piyasaUSD }))];
  const say = t => hepsi.filter(o => o.tip === t).length;
  if (!say(ksF.tip)) ksF.tip = ["kart", "slab", "sealed"].find(say) || "kart";
  const satir = o => { const u = K.urun(o.k.urunId), a = `${o.tip === "sealed" ? "sealed" : "kart"}:${o.k.id}`, sc = ksF.coklu && ksSecili.has(a);
    return `<button class="liste-satir ${ksF.coklu ? "ks-coklu" : ""} ${sc ? "sc-secili" : ""}" data-ks="${a}">${ksF.coklu ? `<span class="ks-kutu">${sc ? "✓" : ""}</span>` : ""}<img ${RS(o.k.urunId, false, o.k.foto)} alt=""><div class="orta"><b>${esc(u?.ad || o.k.ad || "")}</b><span>${o.tip === "slab" ? "🏆 " + esc(slabAd(o.k)) + " • " : ""}${u?.dil === "JP" ? "🇯🇵 " : ""}${esc(u?.set || o.k.set || "")}</span><span>${esc(pfAd(o.k))}${o.k.konum ? " • " + esc(o.k.konum) : ""}${Number(o.k.adet || 1) > 1 ? " • ×" + o.k.adet : ""}</span></div><div class="sag">${o.deger != null ? fUSD(o.deger) : "—"}${vit.has(o.k.id) ? `<small class="ks-vitrinde">Vitrinde</small>` : ""}</div></button>`; };
  let gorunen = [];
  const liste = () => {
    const q = ksF.q.toLocaleLowerCase("tr").trim().split(/\s+/).filter(Boolean);
    const l = hepsi.filter(o => o.tip === ksF.tip && (ksF.pf === "hepsi" || pfAd(o.k) === ksF.pf) && (ksF.konum === "hepsi" || (o.k.konum || "") === ksF.konum)
      && (ksF.dil === "hepsi" || dilOf(o.k.urunId) === ksF.dil) && !(ksF.gizle && vit.has(o.k.id))
      && (!q.length || (() => { const u = K.urun(o.k.urunId), m = `${u?.ad || o.k.ad || ""} ${u?.set || ""} ${u?.numara || ""} ${o.k.not || ""}`.toLocaleLowerCase("tr"); return q.every(w => m.includes(w)); })()));
    const sr = { deger: (a, b) => (b.deger ?? -1) - (a.deger ?? -1), ucuz: (a, b) => (a.deger ?? 1e9) - (b.deger ?? 1e9), ad: (a, b) => (K.urun(a.k.urunId)?.ad || a.k.ad || "").localeCompare(K.urun(b.k.urunId)?.ad || b.k.ad || "", "tr"), yeni: (a, b) => (b.k.olusturma || "").localeCompare(a.k.olusturma || "") }[ksF.sira];
    l.sort(sr); gorunen = l.slice(0, 80);
    return (l.length > 80 ? `<div class="sonuc-sayi">${l.length} ürün • ilk 80'i gösteriliyor, aramayla daralt</div>` : "") + (gorunen.map(satir).join("") || `<div class="bos">Bu filtrelerde ürün yok.</div>`);
  };
  const konumlar = [...new Set(hepsi.filter(o => o.tip === ksF.tip).map(o => o.k.konum).filter(Boolean))];
  if (ksF.konum !== "hepsi" && !konumlar.includes(ksF.konum)) ksF.konum = "hepsi";
  const sec = (ad, deger, ops) => `<select data-ksf="${ad}">${ops.map(([v, a]) => `<option value="${esc(v)}" ${deger === v ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>`;
  const aktifFiltre = ["pf", "konum", "dil"].filter(k => ksF[k] !== "hepsi").length + (ksF.sira !== "deger" ? 1 : 0) + (ksF.gizle ? 1 : 0);
  sheetAc(`<div class="ks-ust">
    <h3>Koleksiyonumdan vitrine</h3>
    <div class="para-sec ks-tip" id="ks-tip">${[["kart", "🃏 Kartlar"], ["slab", "🏆 Slablar"], ["sealed", "📦 Kapalı"]].map(([t, a]) => `<button type="button" data-kst="${t}" class="${ksF.tip === t ? "aktif" : ""}" ${say(t) ? "" : "disabled"}>${a} <small>${say(t)}</small></button>`).join("")}</div>
    <div class="ks-arama"><input id="ks-ara" placeholder="Ara: charizard, 151, 199…" autocomplete="off" value="${esc(ksF.q)}"><button type="button" class="chip ${ksF.acik || aktifFiltre ? "aktif" : ""}" id="ks-filtre-ac">⚙ Filtre${aktifFiltre ? " (" + aktifFiltre + ")" : ""}</button></div>
    <div class="ks-filtre" ${ksF.acik ? "" : "hidden"}>
      <label>Portföy / dosya${sec("pf", ksF.pf, [["hepsi", "Tüm portföyler"], ...portfoyler().map(p => [p, p])])}</label>
      ${konumlar.length ? `<label>Konum${sec("konum", ksF.konum, [["hepsi", "Tüm konumlar"], ...konumlar.map(p => [p, p])])}</label>` : ""}
      <label>Dil${sec("dil", ksF.dil, [["hepsi", "Tüm diller"], ["EN", "İngilizce"], ["JP", "Japonca"]])}</label>
      <label>Sırala${sec("sira", ksF.sira, [["deger", "Değer: yüksekten"], ["ucuz", "Değer: düşükten"], ["ad", "İsim (A→Z)"], ["yeni", "En son eklenen"]])}</label>
      <label class="onay ks-gizle"><input type="checkbox" id="ks-gizle" ${ksF.gizle ? "checked" : ""}> Vitrinde olanları gizle</label>
    </div>
    <div class="ks-mod"><span id="ks-sayi"></span>${ksF.coklu ? `<button type="button" class="chip" id="ks-hepsi">Görünenleri seç</button>` : ""}<button type="button" class="chip ${ksF.coklu ? "aktif" : ""}" id="ks-coklu">${ksF.coklu ? "✕ Çoklu seçimi kapat" : "☑ Çoklu seç"}</button></div>
    </div>
    <div id="ks-liste" class="ks-liste">${liste()}</div>
    ${ksF.coklu ? `<div class="sc-alt"><button class="btn" id="ks-temizle">Temizle</button><button class="btn ana" id="ks-devam" disabled>Devam</button></div>` : ""}`, kok => {
    const sayac = () => { const b = $("#ks-devam", kok); if (b) { b.disabled = !ksSecili.size; b.textContent = ksSecili.size ? `Devam (${ksSecili.size} seçili)` : "Ürünlere dokunarak seç"; }
      $("#ks-sayi", kok).textContent = `${gorunen.length} ürün${ksF.coklu && ksSecili.size ? " • " + ksSecili.size + " seçili" : ""}`; };
    const yenile = () => { $("#ks-liste", kok).innerHTML = liste(); sayac(); };
    sayac();
    $("#ks-coklu", kok).addEventListener("click", () => { ksF.coklu = !ksF.coklu; if (!ksF.coklu) ksSecili.clear(); koleksiyondanSec(); });
    $("#ks-filtre-ac", kok).addEventListener("click", () => { ksF.acik = !ksF.acik; $(".ks-filtre", kok).hidden = !ksF.acik; });
    $("#ks-hepsi", kok)?.addEventListener("click", () => { gorunen.forEach(o => { if (!vit.has(o.k.id)) ksSecili.add(`${o.tip === "sealed" ? "sealed" : "kart"}:${o.k.id}`); }); yenile(); });
    $("#ks-temizle", kok)?.addEventListener("click", () => { ksSecili.clear(); yenile(); });
    $("#ks-devam", kok)?.addEventListener("click", () => topluVitrinForm([...ksSecili]));
    kok.querySelectorAll("[data-kst]").forEach(b => b.addEventListener("click", () => { ksF.tip = b.dataset.kst; koleksiyondanSec(); }));
    kok.querySelectorAll("[data-ksf]").forEach(s => s.addEventListener("change", () => { ksF[s.dataset.ksf] = s.value; koleksiyondanSec(); }));
    $("#ks-ara", kok).addEventListener("input", e => { ksF.q = e.target.value; yenile(); });
    $("#ks-gizle", kok).addEventListener("change", e => { ksF.gizle = e.target.checked; koleksiyondanSec(); });
    $("#ks-liste", kok).addEventListener("click", e => { const b = e.target.closest("[data-ks]"); if (!b) return;
      if (ksF.coklu) { const a = b.dataset.ks, id = a.split(":")[1]; if (vit.has(id)) return bildir("Bu ürün zaten vitrinde");
        if (ksSecili.has(a)) ksSecili.delete(a); else ksSecili.add(a); return yenile(); }
      const [t, i] = b.dataset.ks.split(":"); vitrineKoy(t, i); });
  });
}
// vitrin sayfalarındaki tıklamalar; işlendiyse true
function vitrinTikla(e) {
  const t = e.target.closest("[data-vf],[data-vm],[data-v-ac],[data-v-kilit],[data-v-kilitle],[data-v-koleksiyon],[data-v-katalog],[data-v-duzenle],[data-v-yonet],[data-v-pin],[data-v-paylas],[data-v-mekle],[data-v-mduz],[data-v-liste],[data-v-mgir],[data-v-bagla]");
  if (!t) return false;
  const d = t.dataset;
  if (d.vf) { vFiltre.tip = d.vf; ciz(); }
  else if (d.vm) { mSec(d.vm); vFiltre.tip = "hepsi"; ciz(); window.scrollTo(0, 0); }
  else if (d.vAc) vitrinUrunAc(d.vAc);
  else if ("vKilit" in d) kilitEkrani();
  else if (vitrinKilit) return true; // kilitliyken başka hiçbir şey çalışmaz
  else if ("vKilitle" in d) vitrinAc();
  else if ("vKoleksiyon" in d) koleksiyondanSec();
  else if ("vKatalog" in d) ekleAc("kart", "", "vitrin");
  else if (d.vDuzenle) vitrinForm(d.vDuzenle);
  else if ("vYonet" in d) { aktifSayfa = "magazaListe"; ciz(); window.scrollTo(0, 0); }
  else if ("vBagla" in d) carpanBaglaForm();
  else if ("vPin" in d) pinBelirle();
  else if ("vPaylas" in d) vitrinPaylas();
  else if ("vMekle" in d) magazaForm();
  else if (d.vMduz) magazaForm(d.vMduz);
  else if ("vListe" in d) { aktifSayfa = "magazaListe"; ciz(); window.scrollTo(0, 0); }
  else if (d.vMgir) { mSec(d.vMgir); vFiltre.tip = "hepsi"; aktifSayfa = "vitrinYonet"; ciz(); window.scrollTo(0, 0); }
  return true;
}
document.addEventListener("change", e => { if (e.target.matches("[data-v-sira]")) { vFiltre.sira = e.target.value; ciz(); } });
// kilitliyken dışarıdan gelen çağrılara karşı: fab ve üst butonlar
["#fab", "#btn-ayar", "#btn-para", "#btn-yenile"].forEach(s => $(s)?.addEventListener("click", e => { if (vitrinKilit) { e.stopImmediatePropagation(); } }, true));

// ---------- VİTRİN LİNKİ: vitrin ürünleri buluta herkese açık anlık görüntü olarak yazılır
function vitrinAnlik() {
  return { kur: guncelKur(), zaman: new Date().toISOString(), magazalar: tumMagazalar().map(m => ({ id: m.id, kisa: mKisa(m) || "", ad: m.ad || "", aciklama: m.aciklama || "", iletisim: m.iletisim || "", ...(logoGecerli(m.logo) ? { logo: m.logo } : {}), ...(m.siparis && Object.keys(m.siparis).length ? { siparis: m.siparis } : {}) })),
    urunler: vitrinler().map(x => ({ id: x.id, magaza: x.magaza || "ana", tip: x.tip, ad: x.ad || "", set: x.set || "", not: x.not || "", fiyat: Number(x.fiyat) || 0, para: x.para, durum: x.durum,
    olusturma: x.olusturma || "", slabAd: x.tip === "slab" && x.slab ? slabAd(x) : "", gorsel: vGorsel(x), gorselBuyuk: vGorsel(x, true) })) };
}
let yayinZaman = null, sonYayin = "";
function vitrinYayinla(hemen = false) {
  if (!V.veri()?.ayar?.vitrinYayin || !B.bulutDurum().bagli) return Promise.resolve(false);
  clearTimeout(yayinZaman);
  return new Promise((ok, hata) => { yayinZaman = setTimeout(async () => {
    const a = vitrinAnlik(), imza = JSON.stringify([a.urunler, a.magazalar]) + Math.round(a.kur);
    if (!hemen && imza === sonYayin) return ok(false);
    try { await B.vitrinYaz(a); sonYayin = imza; ok(true); } catch (e) { hata(e); }
  }, hemen ? 0 : 2000); });
}
const ANA_KISA = "hugolizm-tcg";
const slugYap = s => String(s || "").toLocaleLowerCase("tr").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
const mKisa = m => m.id === "ana" ? ANA_KISA : m.kisa;
function bosKisa(ad, haric) {
  const kul = new Set([ANA_KISA, ...magazalar().filter(m => m.id !== haric).map(m => m.kisa).filter(Boolean)]);
  let k = slugYap(ad) || "magaza"; if (k.length < 2) k += "-magaza"; let s = k, i = 2;
  while (kul.has(s)) s = `${k}-${i++}`; return s;
}
function kisaAta() { for (const m of magazalar()) if (!m.kisa) V.magazaGuncelle(m.id, { kisa: bosKisa(m.ad, m.id) }); }
let kisaAyar = null; // vitrin-ayar.json: kısa linklerin bağlı olduğu bulut (yalnızca herkese açık anon anahtar)
const kisaYukle = () => fetch("vitrin-ayar.json?t=" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j) kisaAyar = j; }).catch(() => { });
kisaYukle();
const kisaVar = () => !!(kisaAyar && kisaAyar.u && kisaAyar.u === B.kullaniciId());
function vitrinLinki(mid = "ana") {
  const a = B.bulutAyar(), u = B.kullaniciId(); if (!a.url || !u) return null;
  if (kisaVar()) { const m = tumMagazalar().find(x => x.id === mid); const k = m && mKisa(m); if (k) { const t = /^https:\/\/[a-z0-9.-]+\/$/.test(kisaAyar.taban || "") ? kisaAyar.taban : null; // kendi alan adı (hugolizmtcg.com)
    if (t) return mid === "ana" ? t.replace(/\/$/, "") : `${t}m/${k}`;
    return `${location.origin}${location.pathname.replace(/[^/]*$/, "")}m/${k}/`; } }
  let h; try { h = new URL(a.url).hostname; } catch { return null; }
  const p = /\.supabase\.co$/.test(h) ? `p=${h.split(".")[0]}` : `s=${encodeURIComponent(a.url)}`;
  return `${location.origin}${location.pathname.replace(/[^/]*$/, "")}v.html#${p}&k=${encodeURIComponent(a.anahtar)}&u=${u}${mid !== "ana" ? `&m=${encodeURIComponent(mid)}` : ""}`;
}
async function vitrinPaylas() {
  if (!B.bulutDurum().bagli) return sheetAc(`<h3>🔗 Vitrin linki</h3><p class="ipucu" style="margin-top:0">Link için uygulamada buluta giriş yapmış olman gerekiyor (Ayarlar > Bulut senkronu).</p>`);
  sheetAc(`<h3>🔗 Vitrin linki</h3><div class="yukleniyor">Vitrin yayına hazırlanıyor…</div>`);
  kisaAta();
  if (!kisaVar()) await kisaYukle(); // ayar sonradan eklendiyse uygulamayı yenilemeden kısa linke geç
  const ilk = !V.veri().ayar.vitrinYayin;
  if (ilk) V.ayarGuncelle({ vitrinYayin: true });
  try { await vitrinYayinla(true); }
  catch (e) {
    if (ilk) V.ayarGuncelle({ vitrinYayin: false });
    return sheetAc(`<h3>🔗 Vitrin linki</h3>${e.message === "TABLO_YOK" ? `<p class="ipucu" style="margin-top:0">Bir kerelik kurulum gerekiyor: Supabase'de SQL Editor'ü aç, masaüstündeki <b>hugolizm-vitrin-link.sql</b> dosyasının içini yapıştırıp Run de. Sonra buraya geri gel.</p>` : `<p class="ipucu" style="margin-top:0;color:#ff8a80">${esc(e.message)}</p>`}`);
  }
  const mg = mAktif(), link = vitrinLinki(mg.id);
  sheetAc(`<h3>🔗 ${mg.id === "ana" ? "Vitrin linkin hazır" : esc(mg.ad) + " linki hazır"}</h3>
    <p class="ipucu" style="margin-top:0">${mg.id === "ana" ? `Bu linki açan herkes sadece vitrindeki ürünleri ve senin fiyatlarını görür; koleksiyonun, alış fiyatların ve diğer her şey gizli kalır.${magazalar().length ? " Eklediğin diğer mağazalar da üstte liste olarak görünür, dokununca o mağazanın vitrini açılır." : ""}` : `Bu link sadece <b>${esc(mg.ad)}</b> vitrinini gösterir (diğer mağazalar görünmez). Bu mağazaya verebilirsin, kendi müşterileriyle paylaşsın.`} Vitrine eklediğin, fiyatını değiştirdiğin ya da sattığın her şey linke birkaç saniyede yansır.</p>
    <textarea id="vl-link" rows="${kisaVar() ? 2 : 3}" readonly style="font-size:${kisaVar() ? 14 : 12}px">${esc(link)}</textarea>
    ${kisaVar() ? `<p class="ipucu">WhatsApp / Instagram'da paylaşınca logo, ad ve açıklamalı önizleme çıkar. Yeni mağaza ya da logo değişikliği önizlemeye ~15 dakikada yansır; link ise hemen çalışır.</p>` : ""}
    <div class="btn-sira"><button class="btn ana" id="vl-kopya">📋 Kopyala</button>${navigator.share ? `<button class="btn" id="vl-paylas">↗ Paylaş</button>` : ""}<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">👁 Aç</a></div>
    <button class="btn tehlike tam" id="vl-kapat" style="margin-top:14px">Linki yayından kaldır</button>`, kok => {
    $("#vl-kopya", kok).addEventListener("click", async () => { try { await navigator.clipboard.writeText(link); } catch { $("#vl-link", kok).select(); document.execCommand("copy"); } bildir("Link kopyalandı ✓"); });
    $("#vl-paylas", kok)?.addEventListener("click", () => navigator.share({ title: mg.ad + " vitrin", text: mg.ad + " satıştaki ürünler", url: link }).catch(() => { }));
    $("#vl-kapat", kok).addEventListener("click", async () => {
      if (!confirm("Vitrin linki kapatılsın mı? Linki açanlar boş vitrin görür.")) return;
      V.ayarGuncelle({ vitrinYayin: false });
      try { await B.vitrinYaz({ kur: guncelKur(), zaman: new Date().toISOString(), kapali: true, urunler: [] }); } catch { }
      sheetKapat(); bildir("Vitrin linki kapatıldı");
    });
  });
}

// Vitrin sekmesinin ilk sayfası: mağaza listesi
function magazaListeSayfa() {
  const satir = m => { const l = mUrunler(m.id), sat = l.filter(x => x.durum !== "satildi");
    return `<button class="m-satir" data-v-mgir="${esc(m.id)}">${mLogo(m)}<div class="orta"><b>${esc(m.ad)}${m.id === "ana" ? ` <small class="m-benim">Benim</small>` : ""}</b><span>${esc(m.aciklama || "")}</span><span>${sat.length} ürün satışta${sat.length ? " • " + vToplam(sat) : ""}</span></div><span class="ok">›</span></button>`; };
  return `<h2>Vitrin</h2><p class="ipucu" style="margin:-4px 2px 12px">Bir mağazaya dokun → ürünlerini düzenle, müşteri görünümünü aç ya da linkini paylaş.</p>
    <div class="m-liste">${tumMagazalar().map(satir).join("")}</div>
    <button class="btn tam m-ekle" data-v-mekle>＋ Yeni mağaza ekle</button>`;
}

// mağaza ekle / düzenle
function magazaForm(id) {
  if (id === "ana") return anaSiparisForm();
  const m = id ? magazalar().find(x => x.id === id) : { ad: "", aciklama: "", iletisim: "" }; if (!m) return;
  const n = id ? mUrunler(id).length : 0;
  sheetAc(`<h3>${id ? "Mağazayı düzenle" : "＋ Yeni mağaza"}</h3>
    <p class="ipucu" style="margin-top:0">Her mağazanın kendi vitrini ve kendi paylaşılabilir linki olur. Ürünlerini ve fiyatlarını sen girersin; senin ana vitrin linkinde de mağazalar listesinde görünür.</p>
    <label>Logo</label><div class="foto-sira m-logo-sira"><div id="m-logo-on">${mLogo(m.id ? m : { id: "yeni", ad: m.ad || "?" })}</div><label class="btn" style="margin:0;text-transform:none;letter-spacing:0;color:inherit;font-size:14px;flex:1">🖼 ${logoGecerli(m.logo) ? "Logoyu değiştir" : "Logo ekle"}<input type="file" id="m-logo" accept="image/*" hidden></label><button class="btn" type="button" id="m-logo-sil" style="${logoGecerli(m.logo) ? "" : "display:none"}">Kaldır</button></div>
    <label>Mağaza adı</label><input id="m-ad" value="${esc(m.ad)}" placeholder="örn. Kanto Kart Dükkanı" maxlength="40">
    <label>Link adı</label><div class="m-kisa-sira"><span>…/m/</span><input id="m-kisa" value="${esc(m.kisa || "")}" placeholder="${esc(m.ad ? slugYap(m.ad) : "kanto-kart")}" maxlength="30" autocapitalize="off" autocomplete="off" spellcheck="false"></div>
    <p class="ipucu" style="margin-top:4px">Boş bırakırsan mağaza adından otomatik oluşur. Sadece küçük harf, rakam ve tire. Link paylaştıktan sonra değiştirirsen eski link çalışmaz.</p>
    <label>Kısa açıklama</label><input id="m-aciklama" value="${esc(m.aciklama || "")}" placeholder="örn. Japon kartlar ve slablar" maxlength="80">
    <label>İletişim (müşteri görür)</label><input id="m-iletisim" value="${esc(m.iletisim || "")}" placeholder="örn. Instagram @magaza • 05xx..." maxlength="80">
    ${siparisAlanlari(m.siparis)}
    <button class="btn ana tam" id="m-kaydet">${id ? "Kaydet" : "Mağazayı ekle"}</button>
    ${id ? `<button class="btn tehlike tam" id="m-sil">Mağazayı sil${n ? ` (${n} ürünüyle)` : ""}</button>` : ""}`, kok => {
    $("#m-ad", kok).focus();
    let logo = logoGecerli(m.logo) ? m.logo : "";
    const logoCiz = () => { $("#m-logo-on", kok).innerHTML = mLogo({ id: "yeni", ad: $("#m-ad", kok).value || "?", logo }); $("#m-logo-sil", kok).style.display = logo ? "" : "none"; };
    $("#m-ad", kok).addEventListener("input", () => { if (!logo) logoCiz(); });
    $("#m-logo", kok).addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; try { logo = await logoKucult(f); logoCiz(); } catch { bildir("Bu görsel açılamadı"); } });
    $("#m-logo-sil", kok).addEventListener("click", () => { logo = ""; logoCiz(); });
    $("#m-kaydet", kok).addEventListener("click", () => {
      const d = { ad: $("#m-ad", kok).value.trim(), aciklama: $("#m-aciklama", kok).value.trim(), iletisim: $("#m-iletisim", kok).value.trim(), logo };
      if (!d.ad) return bildir("Mağaza adını yaz");
      try { d.siparis = siparisOku(kok); } catch (e) { return bildir(e.message); }
      const kg = slugYap($("#m-kisa", kok).value);
      if ($("#m-kisa", kok).value.trim() && kg.length < 2) return bildir("Link adı en az 2 harf olmalı");
      if (kg && (kg === ANA_KISA || magazalar().some(x => x.id !== id && x.kisa === kg))) return bildir("Bu link adı başka bir mağazada kullanılıyor");
      d.kisa = kg || (id && m.kisa) || bosKisa(d.ad, id);
      if (tumMagazalar().some(x => x.id !== id && x.ad.toLocaleLowerCase("tr") === d.ad.toLocaleLowerCase("tr"))) return bildir("Bu isimde bir mağaza zaten var");
      if (id) V.magazaGuncelle(id, d); else mSec(V.magazaEkle(d).id);
      sheetKapat(); aktifSayfa = "vitrinYonet"; ciz(); window.scrollTo(0, 0); bildir(id ? "Mağaza güncellendi" : "Mağaza eklendi ✓ Şimdi ürünlerini ekle");
    });
    $("#m-sil", kok)?.addEventListener("click", () => {
      if (!confirm(`"${m.ad}" mağazası${n ? ` ve vitrinindeki ${n} ürün` : ""} silinsin mi? Bu mağazanın linki de çalışmaz olur.`)) return;
      V.magazaSil(id); mSec("ana"); sheetKapat(); aktifSayfa = "magazaListe"; ciz(); bildir("Mağaza silindi");
    });
  });
}

// ---------- SLAB FİYATLARI (otomatik, eBay satışları)
function gradedButon(urunId, slab, onek) {
  if (K.ozelMi(urunId) || oyunOf(urunId) !== "pk") return "";
  return `<button type="button" class="btn tam graded-btn" data-graded="${urunId}" data-dil="${dilOf(urunId)}" data-onek="${onek}" ${slab ? `data-sirket="${esc(slab.sirket)}" data-not="${esc(slab.not)}"` : ""}>💲 Graded fiyatları bul (PSA, CGC, BGS, ACE…)</button><div class="graded-sonuc" id="${onek}-graded-sonuc"></div>`;
}
const notEsit = (a, b) => parseFloat(a) === parseFloat(b) && /Black|Pristine/.test(a) === /Black|Pristine/.test(b);
// Slab değerlerini otomatik güncelle: günde bir kez, eBay satışları (PokemonPriceTracker). Ücretsiz plan ~50 sorgu/gün → en fazla 40 slab, en eski güncellenen önce.
const OTO_SINIR = 40;
let otoCalisiyor = false;
async function slabOtoGuncelle(zorla = false) {
  if (otoCalisiyor || !B.bulutDurum().bagli) return 0;
  const bugunK = "hugolizm-slab-oto";
  if (!zorla && localStorage.getItem(bugunK) === bugun()) return 0;
  otoCalisiyor = true; let n = 0, hata = 0;
  try {
    const vitrinSlab = vitrinler().filter(x => x.tip === "slab" && !x.kayitId && x.carpan > 0 && x.durum === "satista" && x.otoDeger?.d !== bugun()), vs = new Set(vitrinSlab);
    const l = [...V.veri().kartlar, ...vitrinSlab].filter(k => k.slab && k.durum !== "satildi" && oyunOf(k.urunId) === "pk" && /^\d+$/.test(String(k.urunId)) && k.slab.sirket && k.slab.sirket !== "Diğer" && k.degerGecmis?.[k.degerGecmis.length - 1]?.d !== bugun())
      .sort((a, b) => (a.otoDeger?.d || "").localeCompare(b.otoDeger?.d || "")).slice(0, OTO_SINIR);
    for (const k of l) {
      let r; try { r = await gradedFiyat(k.urunId, dilOf(k.urunId)); } catch (e) { if (++hata >= 3) break; continue; }
      const g = r.liste.find(x => x.sirket === k.slab.sirket && notEsit(x.not, k.slab.not));
      if (vs.has(k)) { // başka mağazanın slabı: temel değeri yenile, fiyat çarpanla kendiliğinden değişir
        if (vitrinler().some(x => x.id === k.id)) V.vitrinGuncelle(k.id, { otoDeger: { d: bugun(), ...(g?.fiyat > 0 ? {} : { yok: true }) }, ...(g?.fiyat > 0 ? { baz: Math.round(g.fiyat * 100) / 100 } : {}) });
        continue;
      }
      const guncel = V.veri().kartlar.find(x => x.id === k.id);
      if (!guncel) continue;
      if (!g || !(g.fiyat > 0)) { V.kartGuncelle(k.id, { otoDeger: { d: bugun(), yok: true } }); continue; }
      const v = Math.round(g.fiyat * 100) / 100;
      let gg = guncel.degerGecmis || []; const son = gg[gg.length - 1]; gg = son?.d === bugun() ? [...gg.slice(0, -1), { d: bugun(), v }] : [...gg, { d: bugun(), v }];
      V.kartGuncelle(k.id, { elleDeger: v, degerGecmis: gg, otoDeger: { d: bugun(), adet: g.adet ?? null } }); n++;
    }
    localStorage.setItem(bugunK, bugun());
  } finally { otoCalisiyor = false; }
  if (n) { ciz(); bildir(`${n} slabın değeri eBay satışlarına göre güncellendi ✓`); }
  return n;
}
async function gradedGoster(btn, zorla = false) {
  const kok = btn.closest("#sheet") || document, onek = btn.dataset.onek, kutu = $(`#${onek}-graded-sonuc`, kok);
  const secSirket = kok.querySelector("#f-sirket")?.value || kok.querySelector("#v-sirket")?.value || btn.dataset.sirket, secNot = kok.querySelector("#f-not-g")?.value || kok.querySelector("#v-not-g")?.value || btn.dataset.not;
  kutu.innerHTML = `<div class="yukleniyor">eBay satışları aranıyor…</div>`; btn.disabled = true;
  try {
    const r = await gradedFiyat(btn.dataset.graded, btn.dataset.dil, zorla);
    if (!r.liste.length) { kutu.innerHTML = `<p class="ipucu">Bu kart için graded satış bulunamadı. eBay satılanlara elle bakabilirsin.</p>`; return; }
    const ad = { PSA: "PSA", CGC: "CGC", BGS: "BGS", SGC: "SGC", ACE: "ACE", TAG: "TAG" };
    kutu.innerHTML = `<div class="graded-tablo">${r.liste.map(g => { const es = secSirket && ad[g.sirket] === (secSirket === "Diğer" ? "" : secSirket) && notEsit(g.not, secNot);
      return `<button type="button" class="graded-sat ${es ? "secili" : ""}" data-gf="${g.fiyat}" data-gs="${g.sirket}" data-gn="${g.not}"><span class="gs-ad">${esc(g.sirket)} ${esc(g.not)}</span><span class="gs-adet">${g.adet ? g.adet + " satış" : ""}${g.son ? " • " + new Date(g.son).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : ""}</span><b>${fUSD(g.fiyat)}</b><span class="gs-tl">≈ ${tl0.format(g.fiyat * guncelKur())}</span></button>`; }).join("")}</div>
      <p class="ipucu">Satıra dokun → fiyat ${onek === "v" ? "satış fiyatına (₺)" : "değer alanına ($)"} yazılır. Kaynak: eBay satışları (PokemonPriceTracker)${r.onbellek ? " • bugün çekildi" : ""}. <a href="#" data-graded-yenile>Yenile</a></p>`;
    kutu.querySelector("[data-graded-yenile]")?.addEventListener("click", ev => { ev.preventDefault(); gradedGoster(btn, true); });
    kutu.querySelector(".graded-sat.secili")?.scrollIntoView({ block: "nearest" });
  } catch (er) { kutu.innerHTML = `<p class="ipucu" style="color:#ff8a80">${esc(er.message)}</p>`; }
  finally { btn.disabled = false; }
}
document.getElementById("sheet").addEventListener("click", e => {
  const b = e.target.closest("[data-graded]"); if (b) return gradedGoster(b);
  const g = e.target.closest("[data-gf]"); if (!g) return;
  const kok = g.closest("#sheet"), f = Number(g.dataset.gf);
  kok.querySelectorAll(".graded-sat").forEach(x => x.classList.toggle("secili", x === g));
  if (kok.querySelector("#v-fiyat")) { kok.querySelector("#v-fiyat").value = Math.round(f * guncelKur() / 50) * 50; kok.querySelector('.para-sec[data-para="vitrin"] [data-p="TRY"]')?.click(); kok.querySelector("#v-fiyat").dispatchEvent(new CustomEvent("graded", { detail: f })); }
  const hedef = kok.querySelector("#f-elle") || kok.querySelector("#d-deger"); if (hedef) hedef.value = String(Math.round(f * 100) / 100);
  const sir = { PSA: "PSA", CGC: "CGC", BGS: "BGS", SGC: "SGC", ACE: "ACE", TAG: "TAG" }[g.dataset.gs];
  for (const [s1, s2] of [["#f-sirket", "#f-not-g"], ["#v-sirket", "#v-not-g"]]) {
    const sel = kok.querySelector(s1), nt = kok.querySelector(s2);
    if (sel && sir) sel.value = sir; if (nt) { const o = [...nt.options].find(o => notEsit(o.value, g.dataset.gn)); if (o) nt.value = o.value; }
  }
  bildir(`${g.dataset.gs} ${g.dataset.gn}: ${fUSD(f)} yazıldı`);
});
// Ayarlar: servis testi
document.addEventListener("click", async e => {
  if (e.target.id !== "graded-test") return;
  const o = $("#graded-test-sonuc"); o.textContent = "Test ediliyor… (Charizard ex 151 #199)";
  try { const r = await gradedFiyat("517045", "EN", true); o.textContent = r.liste.length ? `✓ Çalışıyor: ${r.liste.length} not bulundu (ör. ${r.liste[0].sirket} ${r.liste[0].not} ${fUSD(r.liste[0].fiyat)})` : "Servis yanıt verdi ama graded satış gelmedi."; }
  catch (er) { o.textContent = "✗ " + er.message; }
});

// ---------- paylaşım linkleri: master eksikleri ve portföyler (alış fiyatları, kâr, notlar ASLA gitmez)
const paylasimlar = () => V.veri().ayar.paylasimlar || [];
const rastgeleId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
function paylasimLinki(id) {
  const t = kisaVar() && /^https:\/\/[a-z0-9.-]+\/$/.test(kisaAyar?.taban || "") ? kisaAyar.taban : `${location.origin}${location.pathname.replace(/[^/]*$/, "")}`;
  return `${t}p.html#${id}`;
}
function paylasimAnlik(p) {
  const kur = guncelKur(), zaman = new Date().toISOString(), dg = p.tur !== "istek" && p.degerGoster !== false; // wishlist'te fiyat hiç gitmez
  if (p.tur === "master") {
    const m = (V.veri().masterler || []).find(x => x.id === p.hedef); if (!m) return null;
    const g = K.grup(m.grupId), d = masterDurum(m), eksik = d.kartlar.filter(x => !d.sahipMi(x));
    return { tur: "master", baslik: g?.ad || "Master set", oyun: g?.oyun || "pk", dil: g?.dil || "EN", kur, zaman, sahip: d.sahipSay, toplam: d.toplam, eksikDeger: dg ? d.eksikDeger : null,
      ogeler: eksik.map(x => ({ ad: kartAdKisa(x.u.ad), no: x.u.numara || "", v: x.ad || "", r: K.resim(x.u.id), f: dg ? x.fiyat ?? null : null })) };
  }
  if (p.tur === "istek") {
    const ogeler = (V.veri().istekler || []).filter(x => oyunOf(x.urunId) === p.oyun).map(x => {
      const u = K.urun(x.urunId) || { ad: x.ad, set: "", numara: "" }, f = istekFiyat(x);
      return { t: x.tip === "sealed" ? "sealed" : "kart", ad: x.tip === "sealed" ? u.ad || x.ad : kartAdKisa(u.ad || x.ad), set: u.setKisa || u.set || "", no: u.numara || "", v: x.varyant ? K.varyantAdi(x.varyant) : "", r: K.resim(x.urunId), a: 1, f: dg ? f ?? null : null };
    }).sort((a, b) => (b.f || 0) - (a.f || 0));
    return { tur: "istek", baslik: "Wishlist", oyun: p.oyun, kur, zaman, ogeler };
  }
  if (p.tur === "portfoy") {
    const pfUy = x => p.hedef === "hepsi" || pfAd(x) === p.hedef, oyunUy = x => oyunOf(x.urunId) === p.oyun, d = V.veri(), ogeler = [];
    for (const k of d.kartlar) {
      if (k.durum === "satildi" || !pfUy(k) || !oyunUy(k)) continue;
      const u = K.urun(k.urunId) || { ad: k.ad, set: k.set, numara: "" }, sl = slabMi(k);
      if (p.tip && p.tip !== (sl ? "slab" : "kart")) continue;
      const deger = sl ? (k.elleDeger != null && k.elleDeger !== "" ? Number(k.elleDeger) : null) : k.elleDeger != null && k.elleDeger !== "" ? Number(k.elleDeger) : k.varyant != null ? K.varyantFiyat(u, k.varyant) : u.piyasa ?? null;
      ogeler.push({ t: sl ? "slab" : "kart", ad: kartAdKisa(u.ad || k.ad), set: u.setKisa || u.set || k.set || "", no: u.numara || "", s: sl ? slabAd(k) : (k.varyant ? K.varyantAdi(k.varyant) : ""), r: k.foto || K.resim(k.urunId), a: Number(k.adet || 1), f: dg ? deger : null });
    }
    for (const s of d.sealed) {
      if (p.tip && p.tip !== "sealed") continue;
      if (!pfUy(s) || !oyunUy(s)) continue; const h = sealedHesap(s); if (!(h.kalan > 0)) continue;
      const u = K.urun(s.urunId) || { ad: s.ad, set: s.set };
      ogeler.push({ t: "sealed", ad: u.ad || s.ad, set: u.setKisa || u.set || "", no: "", s: "", r: s.foto || K.resim(s.urunId), a: h.kalan, f: dg ? (s.elleDeger != null && s.elleDeger !== "" ? Number(s.elleDeger) : u.piyasa ?? null) : null });
    }
    ogeler.sort((a, b) => (b.f || 0) - (a.f || 0));
    return { tur: "portfoy", baslik: p.tip === "slab" ? (p.hedef === "hepsi" ? "Slablar" : `${p.hedef} • slablar`) : p.hedef === "hepsi" ? "Koleksiyon" : p.hedef, tip: p.tip || null, oyun: p.oyun, kur, zaman, ogeler };
  }
  return null;
}
let paylasimZaman = null; const paylasimImza = {};
function paylasimYayinla(hemen = false, sadece = null) {
  if (!B.bulutDurum().bagli || !paylasimlar().length) return Promise.resolve();
  clearTimeout(paylasimZaman);
  return new Promise((ok, hata) => { paylasimZaman = setTimeout(async () => {
    try {
      for (const p of paylasimlar()) {
        if (sadece && p.id !== sadece) continue;
        const a = paylasimAnlik(p); if (!a) continue;
        const imza = JSON.stringify({ ...a, zaman: 0, kur: Math.round(a.kur) });
        if (!hemen && paylasimImza[p.id] === imza) continue;
        await B.paylasimYaz(p.id, a); paylasimImza[p.id] = imza;
      }
      ok();
    } catch (e) { console.warn("paylaşım", e); hata(e); }
  }, hemen ? 0 : 3000); });
}
async function paylasimAc(tur, hedef, tip = null) {
  if (!B.bulutDurum().bagli) return sheetAc(`<h3>🔗 Paylaşım linki</h3><p class="ipucu" style="margin-top:0">Link için uygulamada buluta giriş yapmış olman gerekiyor (Ayarlar > Bulut senkronu).</p>`);
  let p = paylasimlar().find(x => x.tur === tur && x.hedef === hedef && x.oyun === K.oyun() && (x.tip || null) === tip), yeni = false;
  if (!p) { p = { id: rastgeleId(), tur, hedef, oyun: K.oyun(), degerGoster: true, ...(tip ? { tip } : {}) }; yeni = true; }
  const baslik = tur === "istek" ? "Wishlist'im" : tur === "master" ? `${K.grup((V.veri().masterler || []).find(x => x.id === hedef)?.grupId)?.ad || "Master set"} • eksiklerim` : tip === "slab" ? (hedef === "hepsi" ? "Slablarım" : `${hedef} slabları`) : hedef === "hepsi" ? "Koleksiyonum" : `${hedef} portföyü`;
  sheetAc(`<h3>🔗 ${esc(baslik)}</h3><div class="yukleniyor">Link hazırlanıyor…</div>`);
  if (yeni) V.ayarGuncelle({ paylasimlar: [...paylasimlar(), p] });
  try { await paylasimYayinla(true, p.id); }
  catch (e) {
    if (yeni) V.ayarGuncelle({ paylasimlar: paylasimlar().filter(x => x.id !== p.id) });
    return sheetAc(`<h3>🔗 Paylaşım linki</h3>${String(e.message).includes("TABLO_YOK") ? `<p class="ipucu" style="margin-top:0">Bir kerelik kurulum gerekiyor: Supabase'de SQL Editor'ü aç, masaüstündeki <b>hugolizm-paylasim-link.sql</b> dosyasının içini yapıştırıp Run de. Sonra tekrar dene.</p>` : `<p class="ipucu" style="margin-top:0;color:#ff8a80">${esc(e.message)}</p>`}`);
  }
  const link = paylasimLinki(p.id);
  sheetAc(`<h3>🔗 ${esc(baslik)}</h3>
    <p class="ipucu" style="margin-top:0">${tur === "istek" ? "Linki açan istediğin kartları ve kapalı ürünleri görür; hediye etmek isteyenler için ideal. Fiyat gösterilmez; hedef fiyatların ve notların da gizli kalır." : tur === "master" ? "Linki açan bu setteki eksik kartlarını görür." : tip === "slab" ? "Linki açan slablarını (şirket ve notuyla) görür." : "Linki açan bu portföydeki kartları, slabları ve kapalı ürünleri görür."} Alış fiyatların, kârın, notların ve diğer her şey gizli kalır. Değişiklikler linke kendiliğinden yansır.</p>
    ${tur === "istek" ? "" : `<label class="kutu-sec"><input type="checkbox" id="pl-deger" ${p.degerGoster !== false ? "checked" : ""}> Piyasa değerlerini göster</label>`}
    <textarea id="pl-link" rows="2" readonly style="font-size:13px">${esc(link)}</textarea>
    <div class="btn-sira"><button class="btn ana" id="pl-kopya">📋 Kopyala</button>${navigator.share ? `<button class="btn" id="pl-paylas">↗ Paylaş</button>` : ""}<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">👁 Aç</a></div>
    <button class="btn tehlike tam" id="pl-kapat" style="margin-top:14px">Bu linki kapat</button>`, kok => {
    $("#pl-kopya", kok).addEventListener("click", async () => { try { await navigator.clipboard.writeText(link); } catch { $("#pl-link", kok).select(); document.execCommand("copy"); } bildir("Link kopyalandı ✓"); });
    $("#pl-paylas", kok)?.addEventListener("click", () => navigator.share({ title: baslik, url: link }).catch(() => { }));
    $("#pl-deger", kok)?.addEventListener("change", async e => {
      V.ayarGuncelle({ paylasimlar: paylasimlar().map(x => x.id === p.id ? { ...x, degerGoster: e.target.checked } : x) });
      try { await paylasimYayinla(true, p.id); bildir(e.target.checked ? "Değerler gösteriliyor" : "Değerler gizlendi"); } catch { bildir("Güncellenemedi"); }
    });
    $("#pl-kapat", kok).addEventListener("click", async () => {
      if (!confirm("Bu paylaşım linki kapatılsın mı? Linki açanlar artık göremez.")) return;
      V.ayarGuncelle({ paylasimlar: paylasimlar().filter(x => x.id !== p.id) });
      try { await B.paylasimSil(p.id); } catch { }
      sheetKapat(); bildir("Link kapatıldı");
    });
  });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-paylas-tur]"); if (b) paylasimAc(b.dataset.paylasTur, b.dataset.paylasHedef, b.dataset.paylasTip || null); });

// ---------- oyun alanı değiştirici (sol alt: Poké Ball / hasır şapka)
function oyunUygula(o, bildirimle = false) {
  K.oyunAyarla(o); localStorage.setItem("hugolizm-oyun", K.oyun());
  document.body.classList.toggle("oyun-op", K.oyun() === "op");
  document.querySelectorAll("#oyun-sec [data-oyun]").forEach(b => b.classList.toggle("aktif", b.dataset.oyun === K.oyun()));
  if (bildirimle) { if (["vitrinYonet", "magazaListe", "ayarlar"].includes(aktifSayfa)) aktifSayfa = "koleksiyon"; ciz(); window.scrollTo(0, 0); bildir(K.oyun() === "op" ? "🏴‍☠️ One Piece alanı" : "Pokémon alanı"); }
}
document.addEventListener("click", e => {
  const kutu = $("#oyun-sec"), b = e.target.closest("#oyun-sec [data-oyun]"), acik = kutu.classList.contains("acik");
  kutu.classList.toggle("acik", !!b && !acik);
  if (b && acik && b.dataset.oyun !== K.oyun()) oyunUygula(b.dataset.oyun, true);
});

// katalog dışı kart/ürün bilgisini düzenle
document.addEventListener("click", e => { const b = e.target.closest("[data-ozel-duz]"); if (b) ozelUrunForm("kart", "", null, b.dataset.ozelDuz); });

// ---------- başlat
(async function () {
  V.yukle(); K.ozelYukle(V.veri().ozelUrunler); oyunUygula(localStorage.getItem("hugolizm-oyun") || "pk"); V.degisince(() => { K.ozelYukle(V.veri().ozelUrunler); if (vitrinOtoFiyat()) return; /* fiyat değiştiyse kayıt bu dinleyiciyi yeniden çağırdı */ B.bulutaYaz(V.veri()); paylasimYayinla(); vitrinYayinla().catch(e => console.warn("vitrin yayını", e)); });
  document.body.classList.toggle("vitrin-modu", vitrinKilit);
  B.durumDegisince(() => { if (aktifSayfa === "ayarlar") ciz(); });
  try { if (await B.bulutBaslat()) await senkronBasla(); } catch (er) { console.warn("bulut", er); }
  $("#sayfa").innerHTML = `<div class="yukleniyor">Kart kataloğu yükleniyor…</div>`;
  await Promise.all([kurYukle(V.veri().ayar.kurElle), K.katalogYukle()]);
  for (const k of V.veri().kartlar) { const m = !k.slab && /^(PSA|CGC|BGS) (\d+(?:\.5)?)$/.exec(k.kondisyon || ""); if (m) V.kartGuncelle(k.id, { slab: { sirket: m[1], not: m[2], sertNo: "" }, degerGecmis: k.elleDeger != null && k.elleDeger !== "" ? [{ d: bugun(), v: Number(k.elleDeger) }] : [] }); }
  kisaAta();
  otoHazir = true;
  const otoN = vitrinOtoFiyat(true);
  ciz(); if (otoN && !vitrinKilit) bildir(`Vitrinde ${otoN} fiyat güncellendi ✓`);
  vitrinYayinla().catch(() => { });
  setTimeout(() => slabOtoGuncelle().catch(e => console.warn("slab oto", e)), 4000);
  setTimeout(() => paylasimYayinla(), 2500);
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
    let yenilendi = false; // yeni sürüm devreye girince bir kez yenile
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!yenilendi) { yenilendi = true; location.reload(); } });
  }
})();



