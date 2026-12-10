// USD/TRY kuru: günlük otomatik (open.er-api.com), istenirse elle sabitlenir
const K = "hugolizm-kur";
let kur = null;
export async function kurYukle(elle) {
  if (elle) { kur = { deger: Number(elle), kaynak: "elle", tarih: new Date().toISOString() }; return kur; }
  try {
    const c = JSON.parse(localStorage.getItem(K));
    if (c && Date.now() - new Date(c.tarih).getTime() < 6 * 3600e3) { kur = c; return kur; }
  } catch {}
  try {
    const j = await (await fetch("https://open.er-api.com/v6/latest/USD")).json();
    kur = { deger: j.rates.TRY, kaynak: "otomatik", tarih: new Date().toISOString() };
    localStorage.setItem(K, JSON.stringify(kur));
  } catch {
    try { kur = JSON.parse(localStorage.getItem(K)); } catch {}
    kur ||= { deger: 42, kaynak: "varsayılan (internet yok)", tarih: new Date().toISOString() };
  }
  return kur;
}
export const guncelKur = () => kur?.deger || 42;
export const kurBilgi = () => kur;
const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
export const fTL = n => (n == null || isNaN(n) ? "—" : tl.format(n));
export const fUSD = n => (n == null || isNaN(n) ? "—" : usd.format(n));
// tutarı TL'ye çevir (alış anındaki kuru kullanır)
export const tlYap = (tutar, para, kurAn) => (tutar == null ? null : para === "USD" ? tutar * (kurAn || guncelKur()) : tutar);
