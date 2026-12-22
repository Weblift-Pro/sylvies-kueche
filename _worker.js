/* Cloudflare Pages: speichert den Speiseplan, damit Änderungen für alle Besucher sichtbar sind.
   Nötig im Cloudflare-Projekt unter Einstellungen:
   1. KV-Bindung mit dem Namen  SPEISEPLAN
   2. Geheime Variable          PFLEGE_PASSWORT  (lang und nur für die Inhaberin)
   Auf GitHub Pages wird diese Datei nicht benutzt. */
const TAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag"];
const kopf = { "x-speiseplan": "1", "cache-control": "no-store", "content-type": "application/json; charset=utf-8" };
const antwort = (status, daten) => new Response(JSON.stringify(daten), { status, headers: kopf });
const text = (v, n) => String(v ?? "").slice(0, n);

async function gleich(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
function sauber(p) {
  if (!p || !Array.isArray(p.gerichte) || p.gerichte.length > 40) return null;
  return {
    hinweis: text(p.hinweis, 300),
    geschlossen: (Array.isArray(p.geschlossen) ? p.geschlossen : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 200),
    gerichte: p.gerichte.filter(g => g && TAGE.includes(g.tag)).map(g => ({
      tag: g.tag, gericht: text(g.gericht, 90), beschreibung: text(g.beschreibung, 300), preis: text(g.preis, 20),
      bild: /^(https:\/\/|data:image\/(jpeg|png|webp);base64,|[\w-]+\.(jpe?g|png|webp)$)/i.test(g.bild || "") ? g.bild : "",
      vegetarisch: g.vegetarisch === true, empfehlung: ["tag", "saison"].includes(g.empfehlung) ? g.empfehlung : "", beispiel: g.beispiel === true
    }))
  };
}
export default {
  async fetch(anfrage, env) {
    if (new URL(anfrage.url).pathname !== "/api/speiseplan") return env.ASSETS.fetch(anfrage);
    if (!env.SPEISEPLAN || !env.PFLEGE_PASSWORT) return new Response("Nicht eingerichtet", { status: 404 });
    if (anfrage.method === "GET") {
      const p = await env.SPEISEPLAN.get("plan");
      return p ? new Response(p, { headers: kopf }) : antwort(404, { fehler: "Noch kein Speiseplan gespeichert" });
    }
    if (anfrage.method !== "PUT") return antwort(405, { fehler: "Nicht erlaubt" });
    let pw = ""; try { pw = decodeURIComponent((anfrage.headers.get("authorization") || "").replace(/^Bearer /, "")); } catch { }
    if (!(await gleich(pw, env.PFLEGE_PASSWORT))) { await new Promise(r => setTimeout(r, 700)); return antwort(401, { fehler: "Falsches Passwort" }); }
    const roh = await anfrage.text(); if (roh.length > 8e6) return antwort(413, { fehler: "Zu groß" });
    let p; try { p = sauber(JSON.parse(roh)); } catch { }
    if (!p) return antwort(400, { fehler: "Speiseplan unvollständig" });
    await env.SPEISEPLAN.put("plan", JSON.stringify(p));
    return antwort(200, { ok: true });
  }
};
