// Sesle giriş: "151 Charizard ex 199, 85 dolara aldım" -> { sorgu, fiyat, para, adet }
export const sesVar = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

export function dinle(sonuc, bitti) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert("Bu tarayıcı sesle girişi desteklemiyor. Klavyedeki mikrofonu kullanabilirsin."); bitti?.(); return null; }
  const r = new SR(); r.lang = "tr-TR"; r.interimResults = false; r.maxAlternatives = 1;
  r.onresult = e => sonuc(e.results[0][0].transcript);
  r.onerror = () => bitti?.(); r.onend = () => bitti?.();
  r.start(); return r;
}

const SAYI = { bir: 1, iki: 2, uc: 3, "üç": 3, dort: 4, "dört": 4, bes: 5, "beş": 5, alti: 6, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
export function cozumle(metin) {
  let m = " " + metin.toLocaleLowerCase("tr") + " ";
  const out = { fiyat: null, para: null, adet: null, sorgu: "" };
  const f = m.match(/(\d+(?:[.,]\d+)*)\s*(bin)?\s*(dolar|\$|usd|tl|lira|türk lirası)[a-zçğıöşü]*/);
  if (f) {
    let s = f[1];
    s = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s.replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
    out.fiyat = parseFloat(s) * (f[2] ? 1000 : 1);
    out.para = /tl|lira/.test(f[3]) ? "TRY" : "USD"; m = m.replace(f[0], " ");
  }
  const a = m.match(/(\d+|bir|iki|üç|uc|dört|dort|beş|bes|altı|alti|yedi|sekiz|dokuz|on)\s*(adet|tane|kutu|paket)/);
  if (a) { out.adet = Number(a[1]) || SAYI[a[1]] || 1; m = m.replace(a[0], " "); }
  m = m.replace(/(^|\s)(aldım|aldim|aldık|aldik|satın|satin|fiyatına|fiyatina|fiyatla|tanesi|tanesini|kartı|karti|numara|numaralı|numarali|nolu)(?=\s)/g, " ");
  out.sorgu = m.replace(/[^\p{L}\p{N}/ ]+/gu, " ").replace(/\s+/g, " ").trim();
  return out;
}
