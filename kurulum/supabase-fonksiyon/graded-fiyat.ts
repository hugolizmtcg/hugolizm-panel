// Supabase Edge Function: graded-fiyat
// Slab (PSA, CGC, BGS, SGC, ACE, TAG…) fiyatlarını PokemonPriceTracker'dan çeker.
// API anahtarı Supabase'de gizli değişken olarak durur (PPT_API_KEY); uygulamada ve GitHub'da görünmez.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { tcgPlayerId, language } = await req.json();
    if (!/^\d+$/.test(String(tcgPlayerId))) return new Response(JSON.stringify({ error: "tcgPlayerId gerekli" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
    const url = `https://www.pokemonpricetracker.com/api/v2/cards?tcgPlayerId=${tcgPlayerId}&includeEbay=true${language === "JP" ? "&language=japanese" : ""}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${Deno.env.get("PPT_API_KEY")}` } });
    return new Response(await r.text(), { status: r.status, headers: { ...CORS, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } });
  }
});
