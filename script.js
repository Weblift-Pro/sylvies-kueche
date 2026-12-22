/* Sylvie's Küche: gesamte Seitenlogik, ohne fremde Bibliotheken */
"use strict";
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const RUHIG = matchMedia("(prefers-reduced-motion:reduce)").matches;
const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const stufe = (v, a, b) => { v = klemme((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

/* ---------- Uhrzeit in Biberach, egal wo der Besucher ist ---------- */
const AUF = 11 * 60 + 30, ZU = 14 * 60, OFFENE_TAGE = [1, 2, 3, 4];
function jetzt(d = new Date()) {
  const t = {};
  for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d)) t[p.type] = p.value;
  return { datum: `${t.year}-${t.month}-${t.day}`, min: +t.hour * 60 + +t.minute, tag: new Date(Date.UTC(+t.year, t.month - 1, +t.day)).getUTCDay(), monat: +t.month - 1 };
}
function naechsterTag(n, zu) {
  for (let i = 1; i < 60; i++) {
    const d = new Date(n.datum + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    if (OFFENE_TAGE.includes(d.getUTCDay()) && !zu.includes(iso))
      return i === 1 ? "morgen" : i < 7 ? "am " + TAGE[d.getUTCDay()] : "am " + iso.split("-").reverse().join(".");
  }
  return "bald";
}
function oeffnung(n = jetzt(), zu = (window.SPEISEPLAN || {}).geschlossen || []) {
  const offenerTag = OFFENE_TAGE.includes(n.tag) && !zu.includes(n.datum);
  if (offenerTag && n.min < AUF) return { auf: true, text: "Heute geöffnet, ab 11:30 Uhr" };
  if (offenerTag && n.min < ZU) return { auf: true, text: "Heute geöffnet, noch bis 14:00 Uhr" };
  return { auf: false, text: `Heute geschlossen, wieder ${naechsterTag(n, zu)} ab 11:30` };
}
function zeigeStatus() {
  const n = jetzt(), s = oeffnung(n);
  $$("[data-status]").forEach(e => { e.classList.toggle("auf", s.auf); e.innerHTML = "<i></i><span></span>"; e.lastChild.textContent = s.text; });
  $$(".zeiten tr[data-tag]").forEach(r => r.classList.toggle("heute", +r.dataset.tag === n.tag));
}

/* ---------- Speiseplan ---------- */
const RING = '<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="48.5" stroke="#c9b896" stroke-width=".5"/><path d="M37.45 3.15A48.5 48.5 0 0 1 92 25.75" stroke="#b08d4a" stroke-width="1.6" stroke-linecap="round"/></svg>';
async function ladePlan() {
  if (/^http/.test(location.protocol) && !/github\.io$|^localhost$/.test(location.hostname)) {
    try {
      const a = await fetch("/api/speiseplan", { cache: "no-store" });
      if (a.ok) { const j = await a.json(); if (Array.isArray(j.gerichte)) { window.SPEISEPLAN = j; return; } }
    } catch { /* kein Server vorhanden: es gilt speiseplan.js */ }
  }
  try { const v = JSON.parse(localStorage.getItem("sk-speiseplan")); if (v && Array.isArray(v.gerichte)) window.SPEISEPLAN = v; } catch { }
}
function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
function gerichtKarte(g, n) {
  const k = el("article", "tag"), t = el("div", "teller"), r = el("div", "rund");
  t.innerHTML = RING;
  if (/^(https:\/\/|data:image\/|[\w-]+\.(jpe?g|png|webp)$)/i.test(g.bild || "")) {
    const b = el("img"); b.alt = ""; b.loading = "lazy"; b.onerror = () => r.classList.add("fehlt"); b.src = g.bild; r.append(b);
  }
  t.append(r); k.append(t);
  const heute = g.tag === TAGE[n.tag];
  if (heute) k.classList.add("heute");
  k.append(el("p", "wt", heute ? g.tag + ", heute" : g.tag), el("h3", "", g.gericht));
  if (g.beschreibung) k.append(el("p", "leise", g.beschreibung));
  if (g.preis) k.append(el("p", "preis", g.preis));
  const m = el("div", "marker");
  if (g.vegetarisch) m.append(el("span", "veg", "vegetarisch"));
  if (g.empfehlung === "tag") m.append(el("span", "", "Tagesempfehlung"));
  if (g.empfehlung === "saison") m.append(el("span", "", "Saisonempfehlung"));
  if (g.beispiel) m.append(el("span", "bsp", "Beispiel"));
  if (m.children.length) k.append(m);
  return k;
}
function zeigePlan() {
  const p = window.SPEISEPLAN || { gerichte: [] }, n = jetzt();
  $$("[data-hinweis]").forEach(e => e.textContent = p.hinweis || "");
  $$("[data-woche]").forEach(w => {
    w.replaceChildren(...p.gerichte.map(g => gerichtKarte(g, n)));
    if (!p.gerichte.length) w.append(el("p", "gross", "Der neue Mittagstisch folgt in Kürze. Rufen Sie gerne an: 0172 7048048"));
    const h = $(".heute", w); if (h && w.scrollWidth > w.clientWidth) w.scrollLeft = h.offsetLeft - (w.clientWidth - h.offsetWidth) / 2;
  });
}

/* ---------- 3D: Tisch als Uhr, Teller mit echtem Relief (WebGL2) ---------- */
const TELLERBILD = window.TELLERBILD;
class Tisch {
  constructor(canvas, dunkel) {
    this.c = canvas; this.spin = .3; this.tilt = 0; this.S = 1; this.x = 0; this.y = 0; this.D = 3.4; this.dunkel = dunkel;
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw 0;
    const vs = `#version 300 es
      layout(location=0) in vec2 p; uniform highp int art; uniform float spin,tilt,S,D,asp; uniform vec2 off; uniform highp sampler2D bild; uniform float da;
      out vec2 uv; out float r,h; out vec3 w;
      void main(){ float a=p.y; r=p.x; vec3 q;
        if(art==0){ q=vec3(cos(a)*r,sin(a)*r,0.); uv=vec2(.5+.5*q.x,.5-.5*q.y); h=0.; }
        else{ vec2 e=vec2(cos(a),sin(a));
          if(art==1){ uv=vec2(.5+e.x*r*.4935,.5032-e.y*r*.4875);
            float rand=smoothstep(.70,1.,r); h=.012+.115*rand*rand;
            vec3 t=textureLod(bild,uv,4.6).rgb; float mx=max(t.r,max(t.g,t.b)),mn=min(t.r,min(t.g,t.b));
            float sat=(mx-mn)/max(mx,.05);
            h+=da*.15*smoothstep(.12,.62,sat)*(1.-smoothstep(.9,1.,r)); q=vec3(e*r,h); }
          else{ float k=r; float rr=mix(1.,.56,k); float rd=smoothstep(.70,1.,rr); h=.012+.115*rd*rd-.034*k; uv=vec2(k,a); q=vec3(e*rr,h); }
          float cs=cos(spin),sn=sin(spin); q.xy=mat2(cs,sn,-sn,cs)*q.xy; q*=.64; q.z+=.03; }
        w=q; float c=cos(tilt),s=sin(tilt); q=vec3(q.x,q.y*c+q.z*s,-q.y*s+q.z*c)*S;
        float W=D-q.z; gl_Position=vec4(q.x*D/asp+off.x*W,q.y*D+off.y*W,(8.5*W-8.)/7.5,W); }`;
    const fs = `#version 300 es
      precision highp float; in vec2 uv; in float r,h; in vec3 w; uniform highp int art; uniform highp sampler2D bild; uniform float da; out vec4 o;
      void main(){
        if(art==0){ o=texture(bild,uv); }
        else if(art==1){ vec3 c=mix(vec3(.80,.78,.73)*(.9+.1*smoothstep(.62,.95,r))*(1.-.10*smoothstep(.03,0.,abs(r-.72))),texture(bild,uv).rgb,da);
          c*=1.04; c+=.10*smoothstep(.985,1.,r); o=vec4(c,1.); }
        else{ float l=.76+.14*normalize(w.xy+1e-5).y-.26*uv.x; o=vec4(vec3(.80,.77,.71)*l,1.); } }`;
    const mk = (t, q) => { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
    const P = this.P = gl.createProgram(); gl.attachShader(P, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(P, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw gl.getProgramInfoLog(P); gl.useProgram(P);
    this.u = n => gl.getUniformLocation(P, n);
    this.U = Object.fromEntries(["art", "spin", "tilt", "S", "D", "asp", "off", "da", "bild"].map(n => [n, this.u(n)]));
    const netz = (nr, na) => {
      const v = [], ix = [];
      for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) v.push(i / nr, j / na * Math.PI * 2);
      for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
      return { vao, n: ix.length };
    };
    this.netze = [netz(1, 180), netz(90, 200), netz(10, 200)];
    this.tT = this.textur([30, 46, 33, 255]); this.tB = this.textur([200, 196, 186, 255]);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.da = 0; this.daZiel = 0;
    const b = new Image(); b.crossOrigin = "anonymous";
    b.onload = () => { this.lade(this.tB, b); this.daZiel = 1; if (RUHIG) this.da = 1; this.neu = true; };
    b.onerror = () => { if ($(".ersatz", canvas.parentElement)) { this.tot = true; canvas.parentElement.classList.add("ohne3d"); } };
    b.src = TELLERBILD;
    this.male(); document.fonts?.ready.then(() => document.fonts.load("60px Caslon")).then(() => this.male()).catch(() => { });
    setInterval(() => this.male(), 60000);
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.tot = true; canvas.parentElement.classList.add("ohne3d"); });
    this.neu = true;
  }
  textur(f) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(f)); return t; }
  lade(t, q) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  male() { /* Zifferblatt auf die Tischplatte malen */
    const N = innerWidth < 820 ? 1536 : 2048, k = this.blatt || (this.blatt = document.createElement("canvas")); k.width = k.height = N;
    const g = k.getContext("2d"), m = N / 2, w = min => (min / 720) * Math.PI * 2 - Math.PI / 2;
    const v = g.createRadialGradient(m * .7, m * .6, 0, m, m, m); v.addColorStop(0, "#3b5236"); v.addColorStop(1, "#1e2e21");
    g.fillStyle = v; g.beginPath(); g.arc(m, m, m - 2, 0, 7); g.fill();
    g.save(); g.translate(m, m);
    g.strokeStyle = "rgba(211,179,115,.35)"; g.lineWidth = N * .0012; g.beginPath(); g.arc(0, 0, m * .93, 0, 7); g.stroke();
    g.strokeStyle = "#d3b373"; g.lineCap = "round"; g.lineWidth = N * .0045; g.beginPath(); g.arc(0, 0, m * .93, w(AUF - 720), w(ZU - 720)); g.stroke();
    g.fillStyle = "#f5f0e3"; g.font = `${N * .027}px Caslon, Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle";
    for (const [t, min] of [["11:30", AUF], ["14:00", ZU]]) { const a = w(min % 720); g.fillText(t, Math.cos(a) * m * .845, Math.sin(a) * m * .845); }
    const s = g.createRadialGradient(m * .035, m * .06, m * .48, m * .035, m * .06, m * .76); s.addColorStop(0, "rgba(8,14,8,.72)"); s.addColorStop(.5, "rgba(8,14,8,.34)"); s.addColorStop(1, "rgba(8,14,8,0)");
    g.fillStyle = s; g.beginPath(); g.arc(0, 0, m * .8, 0, 7); g.fill();
    g.restore(); this.lade(this.tT, k); this.neu = true;
  }
  punkt(x, y, z, teller = true) { /* Punkt auf dem Teller in Bildschirm-Pixel umrechnen */
    if (teller) { const c = Math.cos(this.spin), s = Math.sin(this.spin);[x, y] = [(x * c - y * s) * .64, (x * s + y * c) * .64]; z = z * .64 + .03; }
    const c = Math.cos(this.tilt), s = Math.sin(this.tilt), Y = (y * c + z * s) * this.S, Z = (-y * s + z * c) * this.S, W = this.D - Z, a = this.b / this.h;
    return [((x * this.S * this.D / a / W + this.x) * .5 + .5) * this.b, (.5 - (Y * this.D / W + this.y) * .5) * this.h, Z];
  }
  zeichne() {
    if (this.tot) return;
    const gl = this.gl, d = Math.min(devicePixelRatio || 1, 2), b = this.b = this.c.clientWidth, h = this.h = this.c.clientHeight; if (!b || !h) return;
    if (this.c.width !== (b * d | 0) || this.c.height !== (h * d | 0)) { this.c.width = b * d | 0; this.c.height = h * d | 0; }
    if (this.da < this.daZiel) this.da = Math.min(1, this.da + .05);
    gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const U = this.U; gl.uniform1f(U.spin, this.spin); gl.uniform1f(U.tilt, this.tilt); gl.uniform1f(U.S, this.S); gl.uniform1f(U.D, this.D); gl.uniform1f(U.asp, b / h); gl.uniform2f(U.off, this.x, this.y); gl.uniform1f(U.da, this.da * this.da * (3 - 2 * this.da));
    for (const [i, t] of [[0, this.tT], [2, this.tB], [1, this.tB]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U.art, i); gl.bindVertexArray(this.netze[i].vao); gl.drawElements(gl.TRIANGLES, this.netze[i].n, gl.UNSIGNED_INT, 0); }
    this.neu = false;
  }
}
function schleife(ziel, bild) { /* läuft nur, solange der Bereich sichtbar ist */
  let an = false, t0 = 0;
  const tick = t => { if (!an) return; bild(Math.min(.05, (t - t0) / 1000)); t0 = t; requestAnimationFrame(tick); };
  new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !an) { an = true; t0 = performance.now(); requestAnimationFrame(tick); } an = v; }).observe(ziel);
}

function hero() {
  const H = $(".hero"); if (!H) return;
  const B = $(".buehne", H), ersatz = $(".ersatz", H), stand = $(".status", H);
  let T = null, glatt = 0; try { T = new Tisch($("canvas", B)); } catch { B.classList.add("ohne3d"); }
  schleife(H, dt => {
    const b = B.clientWidth, h = B.clientHeight, schmal = b <= 820;
    const p = klemme(-H.getBoundingClientRect().top / h); glatt += (p - glatt) * (RUHIG ? 1 : 1 - Math.exp(-dt * 7));
    const S = schmal ? b * .8 / h * 2 : .92;
    const x = schmal ? 0 : Math.min(.86, 2 * (.5 + .46 * h / b) - 1), y = schmal ? 1 - 2 * (stand.offsetTop + stand.offsetHeight + 34 + b * .8) / h : 0;
    if (!T || T.tot) { const g = S * h; Object.assign(ersatz.style, { width: g + "px", height: g + "px", left: (x * .5 + .5) * b - g / 2 + "px", top: (.5 - y * .5) * h - g / 2 + "px" }); return; }
    T.S = S; T.x = x; T.y = y; T.tilt = .06 + stufe(glatt, 0, 1) * .75; if (!RUHIG) T.spin += dt * .04;
    T.zeichne();
  });
}

/* ---------- Slider ---------- */
function slider() {
  $$("[data-slider]").forEach(W => {
    const s = $(".slider", W), lauf = $(".lauf i", W), [zur, vor] = $$(".steuer button", W), F = $$("figure", s);
    const pos = () => F.reduce((n, f, i) => Math.abs(f.offsetLeft - s.offsetLeft - s.scrollLeft - parseFloat(getComputedStyle(s).paddingLeft)) < Math.abs(F[n].offsetLeft - s.offsetLeft - s.scrollLeft - parseFloat(getComputedStyle(s).paddingLeft)) ? i : n, 0);
    const geh = d => { const am = d > 0 && s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; const i = am ? 0 : klemme(pos() + d, 0, F.length - 1); s.scrollTo({ left: F[i].offsetLeft - s.offsetLeft - parseFloat(getComputedStyle(s).paddingLeft), behavior: RUHIG ? "auto" : "smooth" }); };
    zur.onclick = () => geh(-1); vor.onclick = () => geh(1);
    s.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); geh(e.key === "ArrowRight" ? 1 : -1); } });
    const mal = () => {
      lauf.style.transform = `scaleX(${klemme((s.scrollLeft + s.clientWidth) / s.scrollWidth, .05, 1)})`;
      if (!RUHIG) F.forEach(f => f.style.setProperty("--sx", ((f.offsetLeft - s.offsetLeft - s.scrollLeft) / s.clientWidth * -5).toFixed(2) + "%"));
    };
    s.addEventListener("scroll", () => requestAnimationFrame(mal), { passive: true }); addEventListener("resize", mal); mal();
    let x0 = null, l0 = 0;
    s.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") { x0 = e.clientX; l0 = s.scrollLeft; e.preventDefault(); } });
    addEventListener("pointermove", e => { if (x0 != null) { s.classList.add("zieht"); s.scrollLeft = l0 - (e.clientX - x0); } });
    addEventListener("pointerup", () => { x0 = null; s.classList.remove("zieht"); });
  });
}

/* ---------- Auftauchen, Parallaxe, Zahlen ---------- */
function bewegung() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("auf"); io.unobserve(e.target); if (e.target.matches("[data-zahlen]")) zaehle(e.target); } }), { threshold: 0, rootMargin: "0px 0px -14% 0px" });
  $$(".reveal,[data-zahlen]").forEach(e => io.observe(e));
  function zaehle(z) {
    if (RUHIG) return;
    $$("b", z).forEach(b => { const ziel = +b.dataset.n, f = v => v.toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: ziel % 1 ? 1 : 0 }), t0 = performance.now(); (function s(t) { const p = klemme((t - t0) / 1300); b.textContent = f(ziel * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(s); })(t0); });
  }
  const P = $$("[data-tiefe]"); if (RUHIG || !P.length) return;
  let warte = false; const mal = () => { warte = false; P.forEach(e => { const r = e.parentElement.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return; e.style.transform = `translateY(${((r.top + r.height / 2 - innerHeight / 2) * +e.dataset.tiefe).toFixed(1)}px)`; }); };
  addEventListener("scroll", () => { if (!warte) { warte = true; requestAnimationFrame(mal); } }, { passive: true }); mal();
}

/* ---------- Catering ---------- */
function catering() {
  if (!$(".formular")) return;
  const F = $(".formular"), fertig = $(".fertig", F), datum = $("#datum"); datum.min = jetzt().datum;
  const TEXTE = { name: "Bitte tragen Sie Ihren Namen ein.", email: "Bitte prüfen Sie die E-Mail-Adresse, zum Beispiel name@beispiel.de.", anlass: "Bitte wählen Sie den Anlass.", datum: "Bitte wählen Sie ein Datum ab heute.", personen: "Bitte geben Sie an, für wie viele Personen es sein soll." };
  const pruefe = f => { const ok = f.checkValidity(), e = $("#" + f.id + "-f"); f.setAttribute("aria-invalid", !ok); if (e) e.textContent = ok ? "" : TEXTE[f.id] || "Bitte prüfen Sie diese Angabe."; return ok; };
  const felder = $$("input,select,textarea", F);
  felder.forEach(f => f.addEventListener("change", () => { if (f.hasAttribute("aria-invalid")) pruefe(f); }));
  F.addEventListener("submit", e => {
    e.preventDefault();
    const falsch = felder.filter(f => !pruefe(f)); if (falsch.length) { falsch[0].focus(); return; }
    const w = id => $("#" + id).value.trim(), d = w("datum").split("-").reverse().join(".");
    const text = `Guten Tag Frau Romer,\n\nich möchte gerne unverbindlich ein Catering anfragen.\n\nAnlass: ${w("anlass")}\nDatum: ${d}\nPersonen: ${w("personen")}\n\nName: ${w("name")}\nE-Mail: ${w("email")}\nTelefon: ${w("telefon") || "nicht angegeben"}${w("nachricht") ? "\n\nNachricht:\n" + w("nachricht") : ""}\n\nViele Grüße\n${w("name")}`;
    const link = `mailto:SylviesKueche@web.de?subject=${encodeURIComponent(`Catering-Anfrage: ${w("anlass")} am ${d}`)}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`;
    $("pre", fertig).textContent = text; $("a.mail", fertig).href = link; fertig.hidden = false; fertig.focus(); fertig.scrollIntoView({ block: "center" });
    location.href = link;
  });
  const kop = $(".kopieren", fertig); kop.onclick = async () => { try { await navigator.clipboard.writeText($("pre", fertig).textContent); kop.textContent = "Text kopiert"; } catch { const r = document.createRange(); r.selectNodeContents($("pre", fertig)); getSelection().removeAllRanges(); getSelection().addRange(r); kop.textContent = "Text ist markiert"; } };
}

/* ---------- Galerie ---------- */
function galerie() {
  const G = $(".galerie"); if (!G) return;
  const B = $$("button", G), D = $(".licht"), bild = $("img", D), txt = $("p", D); let i = 0;
  const sicht = () => B.filter(b => !b.hidden);
  const zeige = d => { const s = sicht(); i = (i + d + s.length) % s.length; const q = $("img", s[i]); bild.style.animation = "none"; bild.offsetWidth; bild.style.animation = ""; bild.src = s[i].dataset.gross; bild.alt = q.alt; txt.textContent = q.alt; };
  B.forEach(b => b.onclick = () => { i = sicht().indexOf(b); zeige(0); D.showModal(); });
  $(".zu", D).onclick = () => D.close(); $(".zur", D).onclick = () => zeige(-1); $(".vor", D).onclick = () => zeige(1);
  D.addEventListener("keydown", e => { if (e.key === "ArrowRight") zeige(1); if (e.key === "ArrowLeft") zeige(-1); });
  D.addEventListener("click", e => { if (e.target === D) D.close(); });
  let x = null; D.addEventListener("touchstart", e => x = e.touches[0].clientX, { passive: true }); D.addEventListener("touchend", e => { const d = e.changedTouches[0].clientX - x; if (Math.abs(d) > 50) zeige(d < 0 ? 1 : -1); });
  $$(".filter button").forEach(f => f.onclick = () => {
    const tu = () => { $$(".filter button").forEach(k => k.setAttribute("aria-pressed", k === f)); [...G.children].forEach(b => b.hidden = f.dataset.k !== "alle" && b.dataset.k !== f.dataset.k); G.scrollLeft = 0; };
    tu();
  });
}

/* ---------- Karte erst nach Klick laden ---------- */
function karte() {
  const k = $(".karte button"); if (!k) return;
  k.onclick = () => { const f = document.createElement("iframe"); f.title = "Karte: Radgasse 14, Biberach an der Riß"; f.src = "https://www.openstreetmap.org/export/embed.html?bbox=9.7826%2C48.0966%2C9.7927%2C48.1014&layer=mapnik&marker=48.09898%2C9.78768"; k.closest(".karte").append(f); };
}

/* ---------- Kopf, Leiste, Hinweis ---------- */
function rahmen() {
  const k = $(".menue-k"), R = document.documentElement, nav = $(".kopf nav");
  const setze = a => { R.classList.toggle("offen", a); k.setAttribute("aria-expanded", a); k.textContent = a ? "Schließen" : "Menü"; };
  k.onclick = () => setze(!R.classList.contains("offen"));
  addEventListener("keydown", e => { if (e.key === "Escape" && R.classList.contains("offen")) { setze(false); k.focus(); } });
  nav.addEventListener("click", e => { if (e.target.closest("a")) setze(false); });
  matchMedia("(min-width:1021px)").addEventListener("change", () => setze(false));
  const s = $(".schnell"), H = $(".hero"); if (s && H) { const f = () => s.classList.toggle("weg-da", scrollY < innerHeight * .6); addEventListener("scroll", f, { passive: true }); f(); }
  const e = $(".entwurf"); if (e) { try { if (sessionStorage.getItem("sk-entwurf")) e.hidden = true; } catch { } $("button", e).onclick = () => { e.hidden = true; try { sessionStorage.setItem("sk-entwurf", 1); } catch { } }; }
  $$("img").forEach(b => { const f = () => (b.closest(".foto,.rund,.trabant,.kreis") || b).classList.add("fehlt"); b.addEventListener("error", f); if (b.complete && !b.naturalWidth && b.currentSrc) f(); });
}

rahmen(); hero(); slider(); bewegung(); catering(); galerie(); karte();
zeigeStatus(); setInterval(zeigeStatus, 30000);
ladePlan().then(() => { zeigePlan(); zeigeStatus(); });
