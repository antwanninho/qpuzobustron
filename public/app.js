/* Questions pour un Zobustron — animateur + buzzers candidats */
(() => {
"use strict";

/* ================= utilitaires ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rid = n => Array.from({ length: n }, () => "abcdefghijkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 32)]).join("");
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const app = $("#app");
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2500); }
const cleanName = s => String(s || "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, "").trim().slice(0, 16) || "Candidat";

/* ================= données ================= */
/* Les fichiers de questions peuvent compléter un thème existant : même id = mêmes questions ajoutées à la suite. */
const THEMES = [];
for (const t of window.THEMES) {
  let T = THEMES.find(x => x.id === t.id);
  if (!T) { T = { id: t.id, nom: t.nom, qs: [] }; THEMES.push(T); }
  for (const l of t.q.trim().split("\n")) { const [q, a] = l.split("|").map(s => s.trim()); if (q && a) T.qs.push({ id: t.id + ":" + T.qs.length, theme: t.id, q, a }); }
}
const TH = Object.fromEntries(THEMES.map(t => [t.id, t]));
const NQ = THEMES.reduce((n, t) => n + t.qs.length, 0);
const SERIES = (window.SERIES || []).map((t, i) => ({
  id: "s" + i, nom: t.nom, m: !!t.m,
  qs: t.q.trim().split("\n").map((l, j) => { const [q, a] = l.split("|").map(s => s.trim()); return { id: "s" + i + ":" + j, theme: "s" + i, q, a }; })
}));
const SE = Object.fromEntries(SERIES.map(t => [t.id, t]));
const ENIG = window.ENIGMES.trim().split("\n").map((l, i) => { const p = l.split("|").map(s => s.trim()); return { id: "e" + i, a: p[0], clues: p.slice(1) }; });

/* ================= sons ================= */
let AC = null;
function sfx(kind) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
    const seq = {
      buzz: [[220, .09, "square"], [330, .09, "square"], [440, .22, "square"]],
      good: [[660, .1, "sine"], [880, .1, "sine"], [1320, .28, "sine"]],
      bad: [[200, .18, "sawtooth"], [140, .32, "sawtooth"]],
      tick: [[1250, .04, "sine"]],
      click: [[520, .05, "triangle"]],
      gong: [[392, .25, "triangle"], [523, .25, "triangle"], [784, .6, "triangle"]]
    }[kind] || [];
    let t = AC.currentTime;
    for (const [f, d, type] of seq) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .02); t += d * .85;
    }
  } catch {}
}

/* ================= avatars ================= */
/* Un avatar = tableau d'entiers. Les 5 premiers indices gardent leur sens d'origine (compatibilité). */
const AV = {
  bg: ["#f3b33d", "#ff6b5e", "#4cc9f0", "#7bd389", "#c792ea", "#ff9f6b", "#3fb8a8", "#f78fb3", "#2a1d5c", "#ffe7a6", "#ff2d95", "#9ad0ff"],
  skin: ["#f7d7bd", "#e8b08a", "#c08457", "#7d4b2e", "#a6e8c8", "#cbbcff", "#ffd35c", "#fbe3cf", "#5a3520"],
  hair: ["#1c1410", "#5a3a22", "#8a5a2b", "#e8c26a", "#c8562a", "#9a9a9a", "#eeeae0", "#ff6fb5", "#4c7dff", "#46d38a"],
  cloth: ["#ff2d95", "#2be4ff", "#ffcc33", "#46d38a", "#7a5cff", "#ff6b3d", "#1b0f3a", "#f6f0e3", "#c0392b", "#2e8b57", "#4a6fa5", "#8e5b3a"],
  parts: [
    { k: "Fond", g: "Style", c: "bg", names: ["Laiton", "Corail", "Ciel", "Menthe", "Lilas", "Abricot", "Lagon", "Bonbon", "Nuit", "Crème", "Néon", "Azur"] },
    { k: "Peau", g: "Visage", c: "skin", names: ["Pêche", "Miel", "Cannelle", "Cacao", "Martien", "Lavande", "Soleil", "Porcelaine", "Ébène"] },
    { k: "Yeux", g: "Visage", names: ["Points", "Grands", "Ravis", "Étoiles", "Clin d'œil", "Endormis", "Cils", "Surpris"] },
    { k: "Bouche", g: "Visage", names: ["Sourire", "Éclat de rire", "Oh !", "Neutre", "Langue", "Grimace", "Bisou"] },
    { k: "Couvre-chef", g: "Style", names: ["Aucun", "Casquette", "Couronne", "Béret", "Chapeau pointu", "Casque audio", "Antenne", "Haut-de-forme", "Nœud", "Bandeau", "Bonnet"] },
    { k: "Coiffure", g: "Cheveux", names: ["Rasé", "Court", "En brosse", "Raie", "Bouclé", "Afro", "Queue de cheval", "Long", "Chignon", "Iroquoise", "Carré", "Couettes"] },
    { k: "Couleur", g: "Cheveux", c: "hair", names: ["Noir", "Châtain", "Brun clair", "Blond", "Roux", "Gris", "Blanc", "Rose", "Bleu", "Vert"] },
    { k: "Sourcils", g: "Visage", names: ["Normaux", "Épais", "Froncés", "Étonnés", "Aucun"] },
    { k: "Pilosité", g: "Cheveux", names: ["Aucune", "Moustache", "Barbe de trois jours", "Grande barbe", "Bouc", "Guidon", "Favoris"] },
    { k: "Lunettes", g: "Style", names: ["Aucune", "Rondes", "Carrées", "Soleil", "Monocle", "Cœurs", "Masque"] },
    { k: "Tenue", g: "Tenue", names: ["T-shirt", "Chemise et cravate", "Costume", "Sweat à capuche", "Marinière", "Col roulé", "Maillot", "Col claudine", "Salopette", "Kimono"] },
    { k: "Couleur", g: "Tenue", c: "cloth", names: ["Rose néon", "Cyan", "Or", "Vert", "Violet", "Orange", "Nuit", "Crème", "Rouge", "Sapin", "Jean", "Caramel"] },
    { k: "Détail", g: "Visage", names: ["Aucun", "Boucles d'oreille", "Taches de rousseur", "Grain de beauté", "Pansement", "Joues roses", "Cicatrice", "Maquillage"] },
    { k: "Forme", g: "Visage", names: ["Ronde", "Ovale", "Large"] }
  ]
};
AV.parts.forEach(p => p.n = p.names.length);
const AV_DEF = [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const randAv = () => AV.parts.map((p, i) => [8, 9, 12, 4].includes(i) && Math.random() < .55 ? 0 : Math.floor(Math.random() * p.n));
const cleanAv = a => Array.isArray(a) && a.length >= 5 ? AV.parts.map((p, i) => Math.abs(Math.floor(+(a[i] ?? AV_DEF[i]) || 0)) % p.n) : randAv();
const avCloth = a => AV.cloth[cleanAv(a)[11]];

function avatarSVG(a) {
  a = cleanAv(a);
  const [bg, sk, ey, mo, ha, hs, hc, br, fh, gl, ou, oc, ac, fs] = a;
  const B = AV.bg[bg], S = AV.skin[sk], HC = AV.hair[hc], OC = AV.cloth[oc], ink = "#1b2a2f";
  const hatC = AV.cloth[(oc + 4) % AV.cloth.length], key = a.join("-");
  const st = (w = 3, c = ink) => `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const head = fs === 1 ? `<ellipse cx="50" cy="52" rx="24" ry="29" fill="${S}"/>` : fs === 2 ? `<ellipse cx="50" cy="54" rx="29.5" ry="26" fill="${S}"/>` : `<circle cx="50" cy="53" r="27" fill="${S}"/>`;
  const earX = fs === 1 ? 25.5 : fs === 2 ? 20.5 : 23;
  let s = `<svg viewBox="0 0 100 100" class="av" aria-hidden="true"><defs><clipPath id="c${key}"><circle cx="50" cy="50" r="50"/></clipPath><clipPath id="b${key}"><path d="M12 104 C16 84 31 78 50 78 C69 78 84 84 88 104Z"/></clipPath></defs><g clip-path="url(#c${key})"><rect width="100" height="100" fill="${B}"/>`;
  s += `<circle cx="50" cy="50" r="40" fill="#fff" opacity=".12"/>`;

  /* cheveux arrière */
  if (hs === 5) s += `<circle cx="50" cy="44" r="36" fill="${HC}"/>`;
  if (hs === 7) s += `<path d="M21 50 Q19 20 50 19 Q81 20 79 50 L82 88 Q74 93 66 86 L66 56 L34 56 L34 86 Q26 93 18 88Z" fill="${HC}"/>`;
  if (hs === 6) s += `<path d="M74 40 Q92 46 86 74 Q84 86 78 92 Q80 72 72 52Z" fill="${HC}"/>`;
  if (hs === 8) s += `<circle cx="50" cy="19" r="10" fill="${HC}"/>`;
  if (hs === 10) s += `<path d="M22 50 Q20 21 50 20 Q80 21 78 50 L80 70 Q70 74 66 68 L34 68 Q30 74 20 70Z" fill="${HC}"/>`;
  if (hs === 11) s += `<circle cx="18" cy="46" r="9" fill="${HC}"/><circle cx="82" cy="46" r="9" fill="${HC}"/><path d="M12 50 Q10 66 18 72 M88 50 Q90 66 82 72" ${st(6, HC)}/>`;
  if (ou === 3) s += `<path d="M24 104 Q20 74 50 70 Q80 74 76 104Z" fill="${OC}"/><path d="M24 104 Q20 74 50 70 Q80 74 76 104Z" fill="#000" opacity=".25"/>`;

  /* corps et tenue */
  const body = "M12 104 C16 84 31 78 50 78 C69 78 84 84 88 104Z";
  s += `<rect x="43.5" y="68" width="13" height="14" rx="4" fill="${S}"/><rect x="43.5" y="72" width="13" height="5" fill="#000" opacity=".12"/>`;
  s += `<path d="${body}" fill="${ou === 4 ? "#f6f0e3" : OC}"/>`;
  const dark = `fill="#000" opacity=".22"`;
  switch (ou) {
    case 0: s += `<path d="M41 79 Q50 88 59 79" fill="${S}"/><path d="M41 79 Q50 88 59 79" ${st(2, "#000")} opacity=".2"/>`; break;
    case 1: s += `<path d="M40 78 L50 88 L44 92Z M60 78 L50 88 L56 92Z" fill="#fff"/><path d="M48 86 L52 86 L54 104 L46 104Z" fill="${hatC}"/><path d="M47.5 84 h5 l-1 4 h-3z" fill="${hatC}"/>`; break;
    case 2: s += `<path d="M42 78 L50 96 L58 78Z" fill="#fff"/><path d="M38 78 L50 104 L44 104 L30 82Z M62 78 L50 104 L56 104 L70 82Z" ${dark}/><path d="M43 83 L50 86 L43 89Z M57 83 L50 86 L57 89Z" fill="${ink}"/><circle cx="50" cy="86" r="1.8" fill="${ink}"/>`; break;
    case 3: s += `<path d="M44 79 Q50 84 56 79" fill="${S}"/><path d="M45 84 L44 96 M55 84 L56 96" ${st(1.6, "#fff")}/><rect x="36" y="96" width="28" height="8" rx="3" ${dark}/>`; break;
    case 4: s += `<g clip-path="url(#b${key})">${[84, 90, 96, 102].map(y => `<rect x="0" y="${y}" width="100" height="3" fill="${OC}"/>`).join("")}</g><path d="M42 79 Q50 85 58 79" fill="${S}"/>`; break;
    case 5: s += `<path d="M40 76 Q50 72 60 76 L60 84 Q50 88 40 84Z" fill="${OC}"/><path d="M40 80 Q50 84 60 80" ${st(1.4, "#000")} opacity=".25"/><path d="M40 84 Q50 88 60 84" ${st(1.4, "#000")} opacity=".25"/>`; break;
    case 6: s += `<path d="M42 78 L50 87 L58 78" ${st(3, "#fff")}/><text x="50" y="100" text-anchor="middle" font-family="Bungee, sans-serif" font-size="11" fill="#fff">10</text><path d="M20 90 L28 84 M80 90 L72 84" ${st(3, "#fff")}/>`; break;
    case 7: s += `<path d="M41 79 Q50 86 59 79" fill="${S}"/><path d="M50 82 Q40 92 33 82 Q38 78 44 79Z M50 82 Q60 92 67 82 Q62 78 56 79Z" fill="#fff"/>`; break;
    case 8: s += `<path d="M41 79 Q50 86 59 79" fill="${S}"/><path d="${body}" fill="#f6f0e3" opacity="0"/><rect x="34" y="88" width="32" height="20" rx="3" fill="${hatC}"/><path d="M34 90 L28 80 M66 90 L72 80" ${st(4, hatC)}/><circle cx="37" cy="90" r="1.8" fill="#ffcc33"/><circle cx="63" cy="90" r="1.8" fill="#ffcc33"/>`; break;
    case 9: s += `<path d="M38 78 L56 104 L64 104 L44 78Z" fill="#fff" opacity=".85"/><path d="M62 78 L50 92" ${st(4, "#fff")} opacity=".85"/><rect x="14" y="96" width="72" height="5" fill="${hatC}"/>`; break;
  }
  /* oreilles, visage */
  s += `<circle cx="${earX}" cy="55" r="5.5" fill="${S}"/><circle cx="${100 - earX}" cy="55" r="5.5" fill="${S}"/>`;
  s += head;
  if (ac === 5) s += `<circle cx="36" cy="61" r="6" fill="#ff5a7a" opacity=".45"/><circle cx="64" cy="61" r="6" fill="#ff5a7a" opacity=".45"/>`;
  else s += `<circle cx="36.5" cy="61" r="4.2" fill="#ff7a8a" opacity=".3"/><circle cx="63.5" cy="61" r="4.2" fill="#ff7a8a" opacity=".3"/>`;
  if (ac === 2) s += [[33, 58], [37, 61], [35, 64], [40, 59], [67, 58], [63, 61], [65, 64], [60, 59]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#b0603a" opacity=".7"/>`).join("");
  if (ac === 7) s += `<path d="M34 46 Q41 41 47 46 M53 46 Q59 41 66 46" ${st(3.4, "#c792ea")} opacity=".8"/>`;

  /* barbe (sous la bouche) */
  if (fh === 2) s += `<path d="M26 56 Q28 80 50 81 Q72 80 74 56 Q70 70 50 72 Q30 70 26 56Z" fill="${HC}" opacity=".35"/>`;
  if (fh === 3) s += `<path d="M25 54 Q26 90 50 92 Q74 90 75 54 Q72 68 62 70 Q50 64 38 70 Q28 68 25 54Z" fill="${HC}"/>`;
  if (fh === 4) s += `<path d="M42 72 Q50 84 58 72 Q54 76 50 76 Q46 76 42 72Z" fill="${HC}"/>`;
  if (fh === 6) s += `<path d="M24 50 L24 66 Q28 70 31 64 L30 50Z M76 50 L76 66 Q72 70 69 64 L70 50Z" fill="${HC}"/>`;

  /* yeux */
  switch (ey) {
    case 0: s += `<circle cx="41" cy="50" r="3.3" fill="${ink}"/><circle cx="59" cy="50" r="3.3" fill="${ink}"/>`; break;
    case 1: s += `<circle cx="40.5" cy="49" r="6.6" fill="#fff"/><circle cx="59.5" cy="49" r="6.6" fill="#fff"/><circle cx="42" cy="50" r="3.2" fill="${ink}"/><circle cx="61" cy="50" r="3.2" fill="${ink}"/><circle cx="43" cy="48.6" r="1" fill="#fff"/><circle cx="62" cy="48.6" r="1" fill="#fff"/>`; break;
    case 2: s += `<path d="M36 51 q5 -6 10 0" ${st()}/><path d="M54 51 q5 -6 10 0" ${st()}/>`; break;
    case 3: { const star = (x, y) => `<path d="M${x} ${y - 5} L${x + 1.6} ${y - 1.6} L${x + 5} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 5} L${x - 1.6} ${y + 1.6} L${x - 5} ${y} L${x - 1.6} ${y - 1.6}Z" fill="#ffcc33" stroke="${ink}" stroke-width="1.2"/>`; s += star(41, 50) + star(59, 50); break; }
    case 4: s += `<circle cx="41" cy="50" r="3.3" fill="${ink}"/><path d="M55 50 q4 -4 9 0" ${st()}/>`; break;
    case 5: s += `<path d="M36 50 h9" ${st()}/><path d="M55 50 h9" ${st()}/>`; break;
    case 6: s += `<circle cx="41" cy="50" r="3.4" fill="${ink}"/><circle cx="59" cy="50" r="3.4" fill="${ink}"/><path d="M36 47 l-2 -2 M38.5 45.8 l-1 -2.6 M62 45.8 l1 -2.6 M64.5 47 l2 -2" ${st(1.6)}/>`; break;
    case 7: s += `<circle cx="41" cy="49" r="6" fill="#fff" stroke="${ink}" stroke-width="1.4"/><circle cx="59" cy="49" r="6" fill="#fff" stroke="${ink}" stroke-width="1.4"/><circle cx="41" cy="49" r="1.6" fill="${ink}"/><circle cx="59" cy="49" r="1.6" fill="${ink}"/>`; break;
  }
  /* sourcils */
  const bc = hc >= 5 && hc <= 6 ? "#6b6b6b" : HC;
  switch (br) {
    case 0: s += `<path d="M35 42 q5 -3 10 0 M55 42 q5 -3 10 0" ${st(2.2, bc)}/>`; break;
    case 1: s += `<path d="M34 42 q6 -4 12 0 M54 42 q6 -4 12 0" ${st(4.4, bc)}/>`; break;
    case 2: s += `<path d="M35 40 L46 44 M65 40 L54 44" ${st(3, bc)}/>`; break;
    case 3: s += `<path d="M35 38 q5 -5 10 -1 M55 37 q5 -4 10 1" ${st(2.4, bc)}/>`; break;
  }
  /* bouche */
  switch (mo) {
    case 0: s += `<path d="M42 62 q8 8 16 0" ${st()}/>`; break;
    case 1: s += `<path d="M40 61 h20 q-1 12 -10 12 q-9 0 -10 -12z" fill="${ink}"/><path d="M42 61.5 h16 v3 h-16z" fill="#fff"/><path d="M45 70 q5 -4 10 0" fill="#ff5a6e"/>`; break;
    case 2: s += `<ellipse cx="50" cy="66" rx="4.2" ry="5" fill="${ink}"/>`; break;
    case 3: s += `<path d="M43 65 h14" ${st()}/>`; break;
    case 4: s += `<path d="M42 62 q8 8 16 0" ${st()}/><path d="M48 66 q2.5 7 5 0z" fill="#ff5a6e"/>`; break;
    case 5: s += `<rect x="40" y="61" width="20" height="8" rx="3" fill="#fff" stroke="${ink}" stroke-width="2"/><path d="M45 61 v8 M50 61 v8 M55 61 v8" stroke="${ink}" stroke-width="1.2"/>`; break;
    case 6: s += `<path d="M46 63 q2 -3 4 0 q2 -3 4 0 q-2 5 -4 5 q-2 0 -4 -5z" fill="#e8336d"/>`; break;
  }
  /* moustaches */
  if (fh === 1) s += `<path d="M38 61 q6 -6 12 -1 q6 -5 12 1 q-6 2 -12 -0.5 q-6 2.5 -12 0.5z" fill="${HC}"/>`;
  if (fh === 3) s += `<path d="M39 61 q5 -5 11 -1 q6 -4 11 1 q-5 2 -11 0 q-6 2 -11 0z" fill="${HC}"/>`;
  if (fh === 5) s += `<path d="M50 60 q-6 -3 -12 1 q-5 3 -6 -3 q-1 4 4 6 q8 2 14 -2 q6 4 14 2 q5 -2 4 -6 q-1 6 -6 3 q-6 -4 -12 -1z" fill="${HC}"/>`;
  /* détails */
  if (ac === 3) s += `<circle cx="61" cy="66" r="1.4" fill="#3a2410"/>`;
  if (ac === 4) s += `<g transform="rotate(-25 64 58)"><rect x="57" y="55" width="14" height="6" rx="2.5" fill="#f2c9a0" stroke="#c9a27a" stroke-width=".8"/><circle cx="62" cy="58" r=".6" fill="#c9a27a"/><circle cx="66" cy="58" r=".6" fill="#c9a27a"/></g>`;
  if (ac === 6) s += `<path d="M33 42 L39 58 M34 49 l4 -1 M35.5 53 l4 -1" ${st(1.4, "#b5523b")} opacity=".8"/>`;
  if (ac === 1) s += `<circle cx="${earX}" cy="62" r="2.6" fill="none" stroke="#ffcc33" stroke-width="1.6"/><circle cx="${100 - earX}" cy="62" r="2.6" fill="none" stroke="#ffcc33" stroke-width="1.6"/>`;

  /* cheveux avant */
  switch (hs) {
    case 0: s += `<path d="M24 50 Q24 26 50 25 Q76 26 76 50 Q70 36 50 35 Q30 36 24 50Z" fill="${HC}" opacity=".45"/>`; break;
    case 1: case 6: s += `<path d="M23 52 Q21 24 50 23 Q79 24 77 52 Q74 40 66 36 Q56 42 40 38 Q30 40 23 52Z" fill="${HC}"/>`; if (hs === 6) s += `<circle cx="76" cy="40" r="3.5" fill="${hatC}"/>`; break;
    case 2: s += `<path d="M24 47 L25 30 L31 34 L34 21 L41 29 L47 17 L53 28 L59 19 L63 30 L70 23 L71 34 L76 47 Q70 36 50 35 Q30 36 24 47Z" fill="${HC}"/>`; break;
    case 3: s += `<path d="M23 54 Q20 23 50 21 Q80 23 77 54 Q76 42 71 37 Q55 41 38 31 Q31 41 23 54Z" fill="${HC}"/><path d="M38 31 Q46 38 60 37" ${st(1.4, "#000")} opacity=".25"/>`; break;
    case 4: s += [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const t = Math.PI * (1.05 + i * .1125); return `<circle cx="${(50 + Math.cos(t) * 25).toFixed(1)}" cy="${(46 + Math.sin(t) * 22).toFixed(1)}" r="8" fill="${HC}"/>`; }).join(""); break;
    case 5: s += `<path d="M24 48 Q30 34 50 34 Q70 34 76 48 Q74 30 50 28 Q26 30 24 48Z" fill="${HC}"/>`; break;
    case 7: s += `<path d="M23 52 Q23 23 50 22 Q77 23 77 52 Q72 36 58 34 Q46 40 30 40 Q25 45 23 52Z" fill="${HC}"/>`; break;
    case 8: case 10: case 11: s += `<path d="M23 50 Q22 24 50 23 Q78 24 77 50 Q74 38 50 34 Q26 38 23 50Z" fill="${HC}"/>`; if (hs === 10) s += `<path d="M30 40 Q40 32 50 40 Q60 32 70 40" ${st(1.2, "#000")} opacity=".2"/>`; break;
    case 9: s += `<path d="M24 50 Q24 28 50 27 Q76 28 76 50 Q70 38 50 37 Q30 38 24 50Z" fill="${HC}" opacity=".4"/><path d="M43 36 L45 12 L49 20 L51 6 L55 18 L57 12 L58 36Z" fill="${HC}"/>`; break;
  }
  /* lunettes */
  switch (gl) {
    case 1: s += `<circle cx="41" cy="50" r="8" fill="#fff" fill-opacity=".2" ${st(2.4)}/><circle cx="59" cy="50" r="8" fill="#fff" fill-opacity=".2" ${st(2.4)}/><path d="M49 49 h2 M33 49 l-8 -2 M67 49 l8 -2" ${st(2.2)}/>`; break;
    case 2: s += `<rect x="32" y="44" width="16" height="12" rx="2" fill="#fff" fill-opacity=".2" ${st(2.6)}/><rect x="52" y="44" width="16" height="12" rx="2" fill="#fff" fill-opacity=".2" ${st(2.6)}/><path d="M48 49 h4 M32 48 l-7 -2 M68 48 l7 -2" ${st(2.2)}/>`; break;
    case 3: s += `<path d="M31 45 h17 q0 12 -9 12 q-8 0 -8 -12z M52 45 h17 q0 12 -8 12 q-9 0 -9 -12z" fill="${ink}"/><path d="M48 47 h4 M31 46 l-6 -1 M69 46 l6 -1" ${st(2.4)}/><path d="M35 48 l4 0" ${st(1.4, "#fff")} opacity=".6"/>`; break;
    case 4: s += `<circle cx="59" cy="50" r="8" fill="#fff" fill-opacity=".25" ${st(2, "#c99a1d")}/><path d="M66 54 Q72 70 66 84" ${st(1, "#c99a1d")}/>`; break;
    case 5: { const h = x => `<path d="M${x} 56 Q${x - 10} 48 ${x - 7} 44 Q${x - 3} 41 ${x} 46 Q${x + 3} 41 ${x + 7} 44 Q${x + 10} 48 ${x} 56Z" fill="#ff2d95" fill-opacity=".7" stroke="#a3005a" stroke-width="1.6"/>`; s += h(41) + h(59) + `<path d="M48 47 h4" ${st(2, "#a3005a")}/>`; break; }
    case 6: s += `<path d="M26 44 Q50 40 74 44 L72 54 Q62 58 52 52 Q50 50 48 52 Q38 58 28 54Z" fill="${hatC}"/><ellipse cx="40" cy="49" rx="4.5" ry="3" fill="${ink}"/><ellipse cx="60" cy="49" rx="4.5" ry="3" fill="${ink}"/>`; break;
  }
  /* couvre-chef */
  switch (ha) {
    case 1: s += `<path d="M23 42 A27 27 0 0 1 77 42 Z" fill="${hatC}"/><path d="M50 42 h32 q3 5 -4 7 h-28z" fill="${hatC}"/><path d="M50 42 h32 q3 5 -4 7 h-28z" fill="#000" opacity=".15"/><circle cx="50" cy="16.5" r="2.6" fill="${ink}" opacity=".5"/>`; break;
    case 2: s += `<path d="M30 33 L33 15 L42 25 L50 10 L58 25 L67 15 L70 33 Z" fill="#ffd35c" stroke="#c99a1d" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="26" r="2.6" fill="#ff5a6e"/>`; break;
    case 3: s += `<ellipse cx="47" cy="30" rx="27" ry="9.5" fill="${hatC}"/><path d="M47 21 v-4" stroke="${hatC}" stroke-width="3.5" stroke-linecap="round"/>`; break;
    case 4: s += `<path d="M38 31 L50 3 L62 31 Z" fill="${hatC}"/><path d="M42.5 20 L57.5 20 M40 26 L60 26" stroke="#fff" stroke-width="2.4" opacity=".7"/><circle cx="50" cy="4" r="4" fill="#fff"/>`; break;
    case 5: s += `<path d="M22 53 A28 28 0 0 1 78 53" stroke="${ink}" stroke-width="5" fill="none"/><rect x="15" y="45" width="11" height="18" rx="5" fill="${hatC}"/><rect x="74" y="45" width="11" height="18" rx="5" fill="${hatC}"/>`; break;
    case 6: s += `<path d="M50 26 V11" stroke="${ink}" stroke-width="3"/><circle cx="50" cy="9" r="4.5" fill="#ff5a6e"/>`; break;
    case 7: s += `<rect x="33" y="6" width="34" height="26" rx="2" fill="${ink}"/><rect x="33" y="24" width="34" height="5" fill="${hatC}"/><ellipse cx="50" cy="32" rx="26" ry="5" fill="${ink}"/>`; break;
    case 8: s += `<path d="M58 28 l12 -8 v16z M58 28 l-12 -8 v16z" fill="${hatC}"/><circle cx="58" cy="28" r="3.5" fill="${ink}" opacity=".7"/>`; break;
    case 9: s += `<path d="M23 40 Q50 30 77 40 L77 47 Q50 37 23 47Z" fill="${hatC}"/><path d="M76 42 l8 -4 l-2 10z" fill="${hatC}"/>`; break;
    case 10: s += `<path d="M22 44 Q22 14 50 13 Q78 14 78 44Z" fill="${hatC}"/><rect x="20" y="38" width="60" height="9" rx="4" fill="#fff" opacity=".85"/><circle cx="50" cy="11" r="6" fill="#fff"/>`; break;
  }
  return s + `</g></svg>`;
}
const avw = (a, cls = "") => `<div class="avw ${cls}">${avatarSVG(a)}</div>`;

/* ================= réseau ================= */
/* Salle partagée : capacité « room » de l'artefact si disponible, sinon BroadcastChannel (plusieurs onglets d'un même navigateur). */
const roomCap = (window.claude && typeof window.claude.use === "function") ? window.claude.use("room").catch(() => null) : Promise.resolve(null);
const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);

async function openNet(code) {
  const name = "zob-" + code.toLowerCase();
  try {
    const room = await timeout(roomCap, 8000);
    if (room) {
      const r = await room.join(name);
      return {
        kind: "room",
        presence: p => r.presence(p).catch(() => {}),
        onPeers: fn => r.onPeers(ch => fn(ch.peers.map(p => ({ peer: p.peer, me: p.sameTab, presence: p.presence || {} }))))
      };
    }
  } catch (e) { console.warn("room indisponible", e); }
  if (/^https?:$/.test(location.protocol)) { const w = await wsNet(name); if (w) return w; }
  return localNet(name);
}
/* Serveur du jeu (server.js, par exemple sur Render) : salles relayées par WebSocket, reconnexion automatique. */
function wsNet(name) {
  return new Promise(resolve => {
    const url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";
    let ws = null, me = null, mine = {}, cbs = [], last = [], ready = false, done = false, retry = 0;
    const api = {
      kind: "server",
      presence(patch) { mine = { ...mine, ...patch }; for (const k in patch) if (patch[k] === null) delete mine[k]; send({ t: "p", p: mine }); return Promise.resolve(); },
      onPeers(fn) { cbs.push(fn); if (last.length) setTimeout(() => fn(last), 0); }
    };
    const send = m => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); } catch {} };
    const finish = v => { if (!done) { done = true; resolve(v); } };
    function connect() {
      try { ws = new WebSocket(url); } catch { finish(null); return; }
      const t = setTimeout(() => { if (!ready) { try { ws.close(); } catch {} finish(null); } }, 5000);
      ws.onopen = () => { clearTimeout(t); ready = true; retry = 0; send({ t: "join", room: name, p: mine }); finish(api); };
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === "hello") me = m.id;
        else if (m.t === "peers") { last = m.peers.map(p => ({ peer: p.id, me: p.id === me, presence: p.p || {} })); cbs.forEach(f => f(last)); }
      };
      ws.onclose = () => {
        clearTimeout(t);
        if (!done) { finish(null); return; }
        setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
      };
      ws.onerror = () => {};
    }
    connect();
    addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ws && ws.readyState > 1) connect(); });
  });
}
function localNet(name) {
  let bc; try { bc = new BroadcastChannel(name); } catch { bc = { postMessage() {}, set onmessage(f) {} }; }
  const me = rid(12); let mine = {}; const others = new Map(); const cbs = [];
  const emit = () => { const list = [{ peer: me, me: true, presence: mine }, ...[...others].map(([peer, o]) => ({ peer, me: false, presence: o.p }))]; cbs.forEach(f => f(list)); };
  bc.onmessage = e => {
    const m = e.data; if (!m || m.peer === me) return;
    if (m.t === "bye") { others.delete(m.peer); emit(); return; }
    const prev = others.get(m.peer);
    others.set(m.peer, { p: m.p || {}, at: Date.now() });
    if (!prev || JSON.stringify(prev.p) !== JSON.stringify(m.p)) emit();
    if (m.t === "hello") bc.postMessage({ t: "p", peer: me, p: mine });
  };
  setInterval(() => {
    bc.postMessage({ t: "p", peer: me, p: mine });
    let ch = false; for (const [k, o] of others) if (Date.now() - o.at > 5000) { others.delete(k); ch = true; }
    if (ch) emit();
  }, 1500);
  addEventListener("pagehide", () => bc.postMessage({ t: "bye", peer: me }));
  bc.postMessage({ t: "hello", peer: me, p: mine });
  return {
    kind: "local",
    presence(patch) { mine = { ...mine, ...patch }; for (const k in patch) if (patch[k] === null) delete mine[k]; bc.postMessage({ t: "p", peer: me, p: mine }); emit(); return Promise.resolve(); },
    onPeers(fn) { cbs.push(fn); setTimeout(emit, 0); }
  };
}

/* ================= accueil ================= */
function home() {
  stopAll();
  const saved = store.get("zob-host", null);
  app.innerHTML = `
  <section class="home">
    <h1 class="logo"><span class="l1">Questions pour un</span><span class="l2">Zobustron</span></h1>
    <p class="lede">Le quiz de culture générale à jouer entre amis. L'animateur lit les cartes, les candidats buzzent depuis leur téléphone et répondent à voix haute, ou par écrit si l'animateur choisit le mode « réponse écrite ».</p>
    <div class="roles">
      <button class="role" id="go-host"><span class="eyebrow">Animateur</span><h3>Animer une partie</h3><p>Crée une salle, lis les cartes questions et valide les réponses.</p></button>
      <button class="role" id="go-player"><span class="eyebrow">Candidat</span><h3>Rejoindre une salle</h3><p>Entre le code, crée ton avatar et prends ton buzzer.</p></button>
    </div>
    ${saved && saved.phase !== "end" && saved.phase !== "lobby" ? `<div class="row"><button class="btn btn-ghost" id="resume">Reprendre la partie ${esc(saved.code)} en cours</button></div>` : ""}
    <div class="stats"><span><b>${NQ}</b>questions</span><span><b>${THEMES.length}</b>thèmes</span><span><b>${SERIES.length}</b>thèmes de « 4 à la suite »</span><span><b>${ENIG.length}</b>énigmes à indices</span></div>
    <section class="rounds" aria-label="Déroulement">
      <article><p class="eyebrow">Manche 1</p><h3>La course aux 9</h3><p>Questions en rafale sur tous les thèmes. Le premier qui buzze répond. À 9 points, on est qualifié ; le dernier est éliminé.</p></article>
      <article><p class="eyebrow">Manche 2</p><h3>Quatre à la suite</h3><p>Un tableau de quatre thèmes pointus, dont un mystère. Le premier qualifié choisit en premier. Il faut enchaîner quatre bonnes réponses contre la montre ; la plus courte série est éliminée.</p></article>
      <article><p class="eyebrow">Finale</p><h3>Face-à-face</h3><p>Un thème, un long texte lu par l'animateur, et une échelle de 4 à 1 point qui descend toutes les 10 secondes. On prend la main ou on la laisse ; une erreur et elle passe à l'adversaire. Le premier à 12 points est sacré Zobustron.</p></article>
    </section>
  </section>`;
  $("#go-host").onclick = () => { sfx("click"); hostStart(null); };
  $("#go-player").onclick = () => { sfx("click"); playerJoin(); };
  const r = $("#resume"); if (r) r.onclick = () => hostStart(saved);
}

let timers = [];
function stopAll() { timers.forEach(t => clearInterval(t)); timers = []; document.onkeydown = null; const ab = document.getElementById("ansbar"); if (ab) ab.remove(); document.body.classList.remove("typing"); }

/* ================= ANIMATEUR ================= */
let H = null, NET = null;
const LOCAL_KEYS = ["a", "p", "w", "m", "g", "h"];
const lastBuzz = {}, lastPick = {}, lastAns = {};

function newHost() {
  const code = Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPRSTUVWXYZ"[Math.floor(Math.random() * 23)]).join("");
  return {
    code, phase: "lobby", players: [],
    cfg: { target1: 9, serieTime: 45, serieGoal: 4, target3: 12, levelTime: 10, typed: false, typeTime: 20, themes: THEMES.map(t => t.id) },
    qn: 0, q: null, val: 1, autoVal: true, used: [],
    buzz: { open: false, who: null, locked: [] },
    r2: null, r3: null, ann: null, champ: null, hideA: false,
    res: null, typeEnd: 0
  };
}
async function hostStart(saved) {
  stopAll();
  H = saved || newHost();
  if (!H.cfg.typeTime) H.cfg.typeTime = 20;
  app.innerHTML = `<p class="muted">Ouverture de la salle…</p>`;
  NET = await openNet(H.code);
  NET.onPeers(onHostPeers);
  document.onkeydown = hostKeys;
  const tick = setInterval(hostTick, 250); timers.push(tick);
  pub(); renderHost();
}
function save() { const c = { ...H }; store.set("zob-host", c); }
function scoreOf(p) {
  if (H.phase.startsWith("r3") || H.phase === "end") return p.r3 ?? 0;
  if (H.phase.startsWith("r2")) return p.r2 ?? 0;
  return p.r1 ?? 0;
}
const alive = () => H.players.filter(p => !p.out);
function pub() {
  if (!NET) return;
  const s = {
    code: H.code, ph: H.phase,
    pl: H.players.map(p => ({ id: p.id, n: p.name, av: p.av, s: scoreOf(p), o: p.out ? 1 : 0, q: p.qual ? 1 : 0 })),
    b: { o: H.buzz.open ? 1 : 0, w: H.buzz.who, l: H.buzz.locked },
    a: H.ann, t1: H.cfg.target1, t3: H.cfg.target3, v: H.phase === "r1" ? H.val : 0
  };
  if (H.cfg.typed) {
    s.ty = 1; s.qk = qKey();
    if (H.q && (H.phase === "r1" || (H.phase === "r2" && H.r2 && H.r2.step === "run"))) s.qt = H.q.q;
    if (H.buzz.who && H.typeEnd) s.tl = Math.max(0, Math.ceil((H.typeEnd - Date.now()) / 1000));
    if (H.res) s.ra = { id: H.res.id, w: H.res.w, t: H.res.t, ok: H.res.ok ? 1 : 0, a: H.res.ok || H.res.show ? H.res.a : null, late: H.res.late ? 1 : 0 };
  }
  if (H.r2 && H.phase === "r2") {
    const R = H.r2; const cur = R.order[R.i];
    s.r2 = { who: cur, st: R.step, of: R.step === "choose" ? r2Left().map(id => [id, SE[id].m ? "Thème mystère" : SE[id].nom, SE[id].m ? 1 : 0]) : [],
      bd: R.offer.map(id => [SE[id].m && !R.by[id] ? "Thème mystère" : SE[id].nom, SE[id].m ? 1 : 0, R.by[id] || null]),
      th: R.theme ? SE[R.theme].nom : "", tm: R.theme && SE[R.theme].m ? 1 : 0, sk: R.streak, bs: R.best, left: R.left ?? H.cfg.serieTime, goal: H.cfg.serieGoal };
  }
  if (H.r3 && H.phase === "r3") {
    const R = H.r3; const e = FACE_ALL.find(x => x.id === R.e);
    s.r3 = { st: R.step, F: R.F, sr: R.starter, own: R.owners, k: R.lvl, cur: R.step === "run" || R.step === "buzz" ? R.owners[R.lvl] : null, left: R.left, th: e ? e.th : "", win: R.win, v: LV[Math.max(0, Math.min(3, R.lvl))] };
  }
  if (H.phase === "end") s.ch = H.champ;
  NET.presence({ role: "host", s });
  save();
}
function announce(text) { H.ann = { id: Date.now(), text }; toast(text); }

function onHostPeers(list) {
  let changed = false;
  for (const p of list) {
    const pr = p.presence || {};
    if (pr.role !== "player" || typeof pr.pid !== "string") continue;
    const pid = pr.pid.slice(0, 24);
    let pl = H.players.find(x => x.id === pid);
    if (!pl) {
      if (H.phase !== "lobby" || H.players.length >= 10) continue;
      pl = { id: pid, name: cleanName(pr.name), av: cleanAv(pr.av), r1: 0, r2: null, r3: 0, out: false, qual: false };
      H.players.push(pl); changed = true; sfx("click");
    } else if (H.phase === "lobby") {
      const nm = cleanName(pr.name), av = cleanAv(pr.av);
      if (nm !== pl.name || av.join() !== pl.av.join()) { pl.name = nm; pl.av = av; changed = true; }
    }
    pl.peerSeen = Date.now();
    const b = Math.floor(+pr.buzz || 0), lb = lastBuzz[pid]; lastBuzz[pid] = b;
    if (lb !== undefined && b > lb) onBuzz(pid);
    const pk = pr.pick && typeof pr.pick === "object" ? pr.pick : null;
    if (pk) { const lp = lastPick[pid]; lastPick[pid] = pk.n; if (lp !== undefined && pk.n !== lp) onPick(pid, String(pk.t || "")); }
    else if (lastPick[pid] === undefined) lastPick[pid] = null;
    const an = pr.ans && typeof pr.ans === "object" ? pr.ans : null;
    if (an) { const la = lastAns[pid]; lastAns[pid] = an.n; if (la !== undefined && an.n !== la) onTyped(pid, String(an.k || ""), String(an.t || ""), !!an.p); }
    else if (lastAns[pid] === undefined) lastAns[pid] = null;
  }
  const online = new Set(list.map(p => p.presence && p.presence.pid).filter(Boolean));
  for (const pl of H.players) { const was = pl.on; pl.on = pl.local || online.has(pl.id); if (was !== pl.on) changed = true; }
  if (changed) { pub(); renderHost(); }
}
function contenders() {
  if (H.phase === "r1") return H.players.filter(p => !p.out && !p.qual);
  if (H.phase === "r3") return H.players.filter(p => !p.out);
  return [];
}
function onBuzz(pid) {
  if (!H.buzz.open || H.buzz.who || H.buzz.locked.includes(pid)) return;
  if (!contenders().some(p => p.id === pid)) return;
  H.buzz.who = pid; H.buzz.open = false;
  H.typeEnd = H.cfg.typed ? Date.now() + H.cfg.typeTime * 1000 : 0;
  if (H.phase === "r3") r3OnBuzz();
  sfx("buzz"); pub(); renderHost();
}
function hostKeys(e) {
  if (e.target.matches && e.target.matches("input")) return;
  const k = e.key.toLowerCase();
  const pl = H.players.find(p => p.local && p.key === k);
  if (pl) { e.preventDefault(); onBuzz(pl.id); }
}

/* ----- mode « réponse écrite » ----- */
/* Le candidat tape sa réponse sur son appareil (ou l'animateur la tape pour un candidat au clavier) ;
   le jeu la compare à la réponse attendue avec reponse.js. L'animateur garde la main : Juste / Faux restent
   disponibles, et « Valider quand même » rattrape une bonne réponse refusée. */
const checkAnswer = (window.ZobCheck && window.ZobCheck.checkAnswer) || ((a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
function qKey() {
  if (H.phase === "r1") return "1:" + H.qn;
  if (H.phase === "r2" && H.r2) return "2:" + H.r2.i + ":" + H.qn;
  if (H.phase === "r3" && H.r3) return "3:" + H.qn + ":" + H.r3.lvl;
  return "";
}
function setRes(pid, text, ok, answer, extra = {}) {
  H.res = { id: Date.now() + Math.random(), w: pid, t: text, ok, a: answer, ...extra };
}
function onTyped(pid, k, t, pass) {
  if (!H || !H.cfg.typed || k !== qKey()) return;
  t = String(t).replace(/\s+/g, " ").trim().slice(0, 80);
  if (H.phase === "r1" && H.buzz.who === pid) {
    const ok = checkAnswer(t, H.q.a);
    setRes(pid, t, ok, H.q.a, ok ? {} : { undo: { k: "r1", pid, qn: H.qn, val: H.val } });
    ok ? r1Ok() : r1Ko();
  } else if (H.phase === "r2" && H.r2 && H.r2.step === "run" && H.r2.order[H.r2.i] === pid) {
    if (pass || !t) { r2Answer("pass"); return; }
    const R = H.r2, ok = checkAnswer(t, H.q.a);
    setRes(pid, t, ok, H.q.a, { show: true, undo: ok ? null : { k: "r2", i: R.i, streak: R.streak } });
    r2Answer(ok ? "ok" : "ko");
  } else if (H.phase === "r3" && H.r3 && H.r3.step === "buzz" && H.buzz.who === pid) {
    const R = H.r3, e = FACE_ALL.find(x => x.id === R.e), ok = checkAnswer(t, e.a);
    setRes(pid, t, ok, e.a, ok ? {} : { undo: { k: "r3", pid, qn: H.qn, lvl: R.lvl } });
    ok ? r3Ok() : r3Ko();
  }
}
/* Temps de saisie écoulé après un buzz : la réponse compte comme fausse. */
function typedTick() {
  if (!H.cfg.typed || !H.buzz.who || !H.typeEnd) return false;
  const left = Math.max(0, Math.ceil((H.typeEnd - Date.now()) / 1000));
  if (left === 0) {
    const pid = H.buzz.who; H.typeEnd = 0;
    if (H.phase === "r1") { setRes(pid, "", false, H.q.a, { late: true }); r1Ko(); return true; }
    if (H.phase === "r3" && H.r3 && H.r3.step === "buzz") { setRes(pid, "", false, "", { late: true }); r3Ko(); return true; }
    return false;
  }
  if (left !== H.typeLeft) {
    H.typeLeft = left; if (left <= 5) sfx("tick");
    const c = $("#typechrono"); if (c) { c.textContent = left; c.classList.toggle("low", left <= 5); }
    pub();
  }
  return false;
}
function undoValid() {
  const u = H.res && !H.res.ok && H.res.undo; if (!u) return false;
  if (u.k === "r1") return H.phase === "r1" && H.qn === u.qn;
  if (u.k === "r2") return H.phase === "r2" && H.r2 && H.r2.i === u.i && (H.r2.step === "run" || H.r2.step === "done");
  if (u.k === "r3") return H.phase === "r3" && H.r3 && H.qn === u.qn && !H.r3.win;
  return false;
}
function forceRight() {
  if (!undoValid()) return;
  const u = H.res.undo, p = H.players.find(x => x.id === (u.pid || H.res.w)); H.res.ok = true; H.res.forced = true;
  sfx("good");
  if (u.k === "r1") {
    p.r1 += u.val; toast(`+${u.val} pour ${p.name}`); resetBuzz(false); H.typeEnd = 0;
    if (checkQual(p)) { pub(); renderHost(); return; }
    nextR1(); return;
  }
  if (u.k === "r2") {
    const R = H.r2; R.streak = u.streak + 1; R.best = Math.max(R.best, R.streak);
    if (R.step === "done") p.r2 = R.best;
    if (R.step === "run" && R.best >= H.cfg.serieGoal) { r2EndTurn(true); return; }
    pub(); renderHost(); return;
  }
  if (u.k === "r3") {
    const R = H.r3, v = LV[u.lvl]; p.r3 += v; R.lvl = u.lvl; R.win = p.id; R.step = "done"; resetBuzz(false); H.typeEnd = 0;
    toast(`+${v} pour ${p.name}`); if (checkChamp()) return; pub(); renderHost();
  }
}
/* Dernière réponse écrite, vue par l'animateur. */
function resHTML() {
  const r = H.res; if (!H.cfg.typed || !r) return "";
  const p = H.players.find(x => x.id === r.w);
  return `<div class="tres ${r.ok ? "ok" : "ko"}"><span class="tico" aria-hidden="true">${r.ok ? "✓" : "✗"}</span>
    <div class="grow"><b>${esc(p ? p.name : "")} ${r.late ? "n'a rien écrit à temps" : `a écrit « ${esc(r.t)} »`}</b>
    <span class="muted">${r.ok ? (r.forced ? "Validé par l'animateur" : "Accepté") : "Refusé"}${r.a ? ` · réponse attendue : ${esc(r.a)}` : ""}</span></div>
    ${undoValid() ? `<button class="btn btn-ghost btn-sm" id="forceok">Valider quand même</button>` : ""}</div>`;
}
/* Champ de saisie sur l'écran de l'animateur, pour un candidat qui joue au clavier de cet ordinateur. */
function hostTypeForm(pl, label) {
  if (!H.cfg.typed || !pl || !pl.local) return "";
  return `<form class="tform" id="hostansf"><input class="input" id="hostans" maxlength="80" autocomplete="off" spellcheck="false" placeholder="${esc(label || `Réponse de ${pl.name}`)}"><button class="btn btn-brass">Valider</button></form>`;
}
function bindTyped(pid) {
  const f = $("#forceok"); if (f) f.onclick = forceRight;
  const form = $("#hostansf");
  if (form) form.onsubmit = e => { e.preventDefault(); const v = $("#hostans").value; if (!v.trim()) return; $("#hostans").value = ""; H.keepTyping = true; onTyped(pid, qKey(), v, false); };
}

/* ----- rendu animateur ----- */
function hostStage(screen, bubble = "") {
  const v = { ph: H.phase, b: { w: H.buzz.who, l: H.buzz.locked, o: H.buzz.open ? 1 : 0 }, ch: H.champ, r2: null,
    pl: H.players.map(p => ({ id: p.id, n: p.name, av: p.av, s: scoreOf(p), o: p.out ? 1 : 0, q: p.qual ? 1 : 0 })) };
  return stageHTML(v, null, v.pl, screen, bubble);
}
function topbar() {
  return `<div class="top"><button class="brand" id="home">Questions pour un <b>Zobustron</b></button>
    <span class="chip-code"><small>Salle</small>${esc(H.code)}</span></div>`;
}
function renderHost() {
  if (!H) return;
  /* Les champs en cours de saisie survivent au rafraîchissement de l'écran. */
  const kept = ["hostans", "local-name"].map(id => { const el = document.getElementById(id); return el && { id, v: el.value, f: document.activeElement === el || (id === "hostans" && H.keepTyping) }; }).filter(Boolean);
  renderHostView();
  for (const k of kept) { const el = document.getElementById(k.id); if (el) { el.value = k.v; if (k.f) el.focus(); } }
  if (H.keepTyping) { const el = $("#hostans"); if (el) el.focus(); }
  H.keepTyping = false;
}
function renderHostView() {
  const ph = H.phase;
  if (ph === "lobby") return renderLobby();
  if (ph.endsWith("-intro")) return renderIntro();
  if (ph === "r1") return renderR1();
  if (ph === "r2") return renderR2();
  if (ph === "r3") return renderR3();
  if (ph === "end") return renderEnd();
}
function bindTop() {
  $("#home").onclick = () => { if (H.phase === "lobby" || H.phase === "end") { NET && NET.presence({ role: null, s: null }); home(); } else { toast("Partie sauvegardée. Vous pourrez la reprendre depuis l'accueil."); NET && NET.presence({ role: null, s: null }); home(); } };
}
function renderLobby() {
  const ps = H.players;
  const used = new Set(ps.filter(p => p.local).map(p => p.key));
  const nextKey = LOCAL_KEYS.find(k => !used.has(k));
  app.innerHTML = topbar() + `
  <section class="lobby">
    <div class="codebig"><div class="c">${esc(H.code)}</div>
      <p>Les candidats ouvrent ce même lien sur leur téléphone, choisissent <b>Candidat</b> et tapent ce code. Ils apparaissent ici dès qu'ils sont prêts.${NET.kind === "server" ? `<br>Lien direct : <b class="joinlink">${esc(location.origin + location.pathname)}#salle-${esc(H.code)}</b>` : ""}${NET.kind === "local" ? "<br><small>Mode hors ligne : les candidats ne peuvent rejoindre que depuis d'autres onglets de ce navigateur, ou jouer au clavier de cet ordinateur.</small>" : ""}</p></div>
    <div class="hstage">${hostStage(`<span class="sl">Code de la salle</span><b class="code">${esc(H.code)}</b>`, ps.length ? "Bienvenue sur le plateau !" : "On attend les candidats…")}</div>
    <div class="roster">
      ${ps.map(p => `<div class="seat">${avw(p.av)}<div class="nm">${esc(p.name)}</div>${p.local ? `<span class="muted">Touche <span class="kbd">${p.key.toUpperCase()}</span></span>` : `<span class="muted">${p.on ? "Téléphone connecté" : "Hors ligne"}</span>`}<button class="x" data-rm="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">×</button></div>`).join("")}
      ${ps.length < 2 ? `<div class="seat empty">En attente des candidats…</div>` : ""}
    </div>
    ${nextKey ? `<form class="row" id="addlocal"><input class="input" id="local-name" maxlength="16" placeholder="Nom d'un candidat sans téléphone" style="max-width:320px"><button class="btn btn-ghost">Ajouter au clavier (touche ${nextKey.toUpperCase()})</button></form>` : ""}
    <div><p class="eyebrow">Réponses</p>
      <div class="modepick">
        <button class="mode ${H.cfg.typed ? "" : "on"}" data-mode="oral"><b>À voix haute</b><span>Le candidat qui buzze répond à l'oral, vous validez juste ou faux.</span></button>
        <button class="mode ${H.cfg.typed ? "on" : ""}" data-mode="typed"><b>Réponse écrite</b><span>Le candidat tape sa réponse sur son téléphone et le jeu la valide tout seul (accents, majuscules et petites fautes tolérés).</span></button>
      </div></div>
    <div><p class="eyebrow">Réglages</p>
      <div class="settings">
        ${stepper("Points pour se qualifier (manche 1)", "target1", 3, 15)}
        ${stepper("Durée de la série (secondes)", "serieTime", 20, 90, 5)}
        ${stepper("Série parfaite (manche 2)", "serieGoal", 3, 8)}
        ${stepper("Points pour gagner la finale", "target3", 6, 20)}
        ${stepper("Secondes par niveau (finale)", "levelTime", 5, 20)}
        ${H.cfg.typed ? stepper("Secondes pour écrire après un buzz", "typeTime", 8, 45, 1) : ""}
      </div></div>
    <div><p class="eyebrow">Thèmes en jeu · ${H.cfg.themes.length}/${THEMES.length}</p>
      <div class="themes">${THEMES.map(t => `<button class="tchip ${H.cfg.themes.includes(t.id) ? "on" : ""}" data-th="${t.id}">${esc(t.nom)}<small>${t.qs.length}</small></button>`).join("")}</div></div>
    <div class="row"><button class="btn btn-brass" id="start" ${ps.length < 2 || H.cfg.themes.length < 4 ? "disabled" : ""}>Lancer la partie</button>
      <span class="muted">${ps.length < 2 ? "Il faut au moins 2 candidats." : H.cfg.themes.length < 4 ? "Gardez au moins 4 thèmes." : `${ps.length} candidats prêts.`}</span></div>
  </section>`;
  bindTop();
  $$("[data-rm]").forEach(b => b.onclick = () => { H.players = H.players.filter(p => p.id !== b.dataset.rm); pub(); renderHost(); });
  $$("[data-th]").forEach(b => b.onclick = () => { const id = b.dataset.th, T = H.cfg.themes; H.cfg.themes = T.includes(id) ? T.filter(x => x !== id) : [...T, id]; pub(); renderHost(); });
  $$("[data-mode]").forEach(b => b.onclick = () => { H.cfg.typed = b.dataset.mode === "typed"; sfx("click"); pub(); renderHost(); });
  $$("[data-st]").forEach(b => b.onclick = () => { const [k, d] = b.dataset.st.split(","); const el = b.closest(".stepper"); const min = +el.dataset.min, max = +el.dataset.max; H.cfg[k] = Math.max(min, Math.min(max, H.cfg[k] + +d)); pub(); renderHost(); });
  const f = $("#addlocal"); if (f) f.onsubmit = e => { e.preventDefault(); const n = $("#local-name").value; H.players.push({ id: "k-" + rid(6), name: cleanName(n), av: randAv(), local: true, key: nextKey, on: true, r1: 0, r2: null, r3: 0, out: false, qual: false }); pub(); renderHost(); setTimeout(() => $("#local-name") && $("#local-name").focus(), 0); };
  $("#start").onclick = () => { sfx("gong"); H.phase = "r1-intro"; pub(); renderHost(); };
}
function stepper(label, k, min, max, step = 1) {
  return `<div class="set"><span>${label}</span><div class="stepper" data-min="${min}" data-max="${max}"><button data-st="${k},-${step}" aria-label="Moins">−</button><b>${H.cfg[k]}</b><button data-st="${k},${step}" aria-label="Plus">+</button></div></div>`;
}

const ROUNDS = {
  "r1-intro": { n: "Manche 1", t: "La course aux 9", p: () => `Questions sur tous les thèmes. Le premier qui buzze ${H.cfg.typed ? `a ${H.cfg.typeTime} secondes pour écrire sa réponse` : "répond à voix haute"}. ${H.cfg.target1} points pour se qualifier.` },
  "r2-intro": { n: "Manche 2", t: "Quatre à la suite", p: () => `Quatre thèmes au tableau, dont un thème mystère. Le premier qualifié choisit en premier, le suivant parmi ceux qui restent. Chacun a ${H.cfg.serieTime} secondes pour enchaîner ${H.cfg.serieGoal} bonnes réponses d'affilée${H.cfg.typed ? ", tapées sur son écran" : ""} : une erreur remet la série à zéro. La plus courte série quitte le plateau.` },
  "r3-intro": { n: "Finale", t: "Face-à-face", p: () => `L'animateur annonce un thème, puis lit un long texte. À chaque question, un finaliste différent choisit de prendre ou de laisser la main. L'échelle descend de 4 à 1 point, ${H.cfg.levelTime} secondes par niveau, et chaque niveau appartient à tour de rôle à l'un puis à l'autre. Une erreur, et la main passe. Le premier à ${H.cfg.target3} points est sacré Zobustron.` }
};
function renderIntro() {
  const R = ROUNDS[H.phase];
  const who = H.phase === "r3-intro" ? alive() : alive();
  app.innerHTML = topbar() + `<section class="intro"><span class="num">${R.n}</span><h2>${R.t}</h2><p>${R.p()}</p>
    <div class="hstage">${hostStage(`<span class="sl">${R.n}</span><b class="hot">${R.t}</b>`, who.length + " candidats en lice")}</div>
    <button class="btn btn-brass" id="go">Commencer la manche</button></section>`;
  bindTop();
  $("#go").onclick = () => {
    sfx("click");
    if (H.phase === "r1-intro") startR1();
    else if (H.phase === "r2-intro") startR2();
    else startR3();
  };
}

/* ----- tirage ----- */
function drawQuestion(themes) {
  const seen = new Set(store.get("zob-seen", []));
  let pool = THEMES.filter(t => themes.includes(t.id)).flatMap(t => t.qs).filter(q => !H.used.includes(q.id));
  if (!pool.length) { H.used = []; pool = THEMES.filter(t => themes.includes(t.id)).flatMap(t => t.qs); }
  let fresh = pool.filter(q => !seen.has(q.id));
  if (!fresh.length) fresh = pool;
  const q = fresh[Math.floor(Math.random() * fresh.length)];
  H.used.push(q.id);
  const arr = [...seen, q.id]; store.set("zob-seen", arr.slice(-Math.floor(NQ * .8)));
  return q;
}

/* ----- carte ----- */
function cardHTML({ theme, body, answer, num }) {
  return `<article class="qcard" aria-live="polite">
    <header class="qcard-top"><span class="qbrand">Questions pour un <b>Zobustron</b></span><span class="qnum">${esc(num)}</span></header>
    <div class="qbody"><span class="qtheme">${esc(theme)}</span>${body}</div>
    <footer class="qans ${H.hideA ? "hidden" : ""}" id="qans"><span>Réponse</span><strong>${esc(answer)}</strong><button id="toggleA">${H.hideA ? "Afficher" : "Masquer"}</button></footer>
  </article>`;
}
function bindCard() {
  const t = $("#toggleA"); if (t) t.onclick = () => { H.hideA = !H.hideA; save(); renderHost(); };
  const a = $("#qans strong"); if (a) a.onclick = () => $("#qans").classList.toggle("hidden");
}
function sideHTML(opts = {}) {
  const ps = H.players;
  return `<aside class="side">${ps.map(p => {
    const locked = H.buzz.locked.includes(p.id), buzzed = H.buzz.who === p.id;
    const sc = scoreOf(p);
    let sub = p.out ? "Éliminé" : p.qual ? "Qualifié" : p.local ? `Touche ${p.key.toUpperCase()}` : (p.on ? "En ligne" : "Hors ligne");
    if (opts.r2 && !p.out) sub = p.r2 == null ? "Pas encore passé" : `Meilleure série : ${p.r2}`;
    const pips = opts.pips ? `<div class="pips">${Array.from({ length: opts.pips }, (_, i) => `<i class="${i < sc ? "on" : ""}"></i>`).join("")}</div>` : "";
    return `<div class="prow ${buzzed ? "buzzed" : ""} ${locked ? "locked" : ""} ${p.out ? "out" : ""} ${p.qual ? "qual" : ""} ${!p.on && !p.local ? "offline" : ""}">
      ${avw(p.av)}<div style="min-width:0"><div class="nm">${esc(p.name)}</div><div class="sub">${sub}</div>${pips}
      ${!p.out && !opts.r2 ? `<div class="adj"><button data-adj="${esc(p.id)},-1" aria-label="Retirer un point">−1</button><button data-adj="${esc(p.id)},1" aria-label="Ajouter un point">+1</button></div>` : ""}</div>
      <div class="sc">${opts.r2 ? (p.r2 ?? "–") : sc}</div></div>`;
  }).join("")}</aside>`;
}
function bindSide() {
  $$("[data-adj]").forEach(b => b.onclick = () => {
    const [id, d] = b.dataset.adj.split(","); const p = H.players.find(x => x.id === id); if (!p) return;
    if (H.phase === "r1") { p.r1 = Math.max(0, p.r1 + +d); checkQual(p); }
    else if (H.phase === "r3") { p.r3 = Math.max(0, p.r3 + +d); if (checkChamp()) return; }
    pub(); renderHost();
  });
}
function buzzBar({ value }) {
  const w = H.buzz.who && H.players.find(p => p.id === H.buzz.who);
  if (w && H.cfg.typed) return `<div class="buzzbar hot">${avw(w.av)}<div class="what"><b>${esc(w.name)} a buzzé !</b><span class="muted">${w.local ? "Tapez sa réponse ci-dessous." : "Il écrit sa réponse sur son écran."} Le jeu la valide tout seul.</span></div>
    <div class="chrono sm ${H.typeLeft <= 5 ? "low" : ""}" id="typechrono">${Math.max(0, Math.ceil((H.typeEnd - Date.now()) / 1000))}</div>
    <button class="btn btn-good btn-sm" id="ok">Juste +${value}</button><button class="btn btn-bad btn-sm" id="ko">Faux</button></div>${hostTypeForm(w)}`;
  if (w) return `<div class="buzzbar hot">${avw(w.av)}<div class="what"><b>${esc(w.name)} a buzzé !</b><span class="muted">Écoutez sa réponse puis validez.</span></div>
    <button class="btn btn-good" id="ok">Juste +${value}</button><button class="btn btn-bad" id="ko">Faux</button></div>`;
  const left = contenders().filter(p => !H.buzz.locked.includes(p.id)).length;
  return `<div class="buzzbar"><span class="led ${H.buzz.open ? "on" : ""}"></span><div class="what"><b>${H.buzz.open ? "Buzzers ouverts" : "Buzzers fermés"}</b><span class="muted">${H.buzz.open ? `${left} candidat${left > 1 ? "s" : ""} peu${left > 1 ? "vent" : "t"} buzzer` : left ? "Ouvrez-les quand vous avez lu la question." : "Plus personne ne peut répondre."}</span></div>
    <button class="btn btn-ghost btn-sm" id="tglbuzz" ${left ? "" : "disabled"}>${H.buzz.open ? "Fermer" : "Ouvrir"}</button></div>`;
}
function bindBuzzBar(onOk, onKo) {
  const ok = $("#ok"), ko = $("#ko"), t = $("#tglbuzz");
  if (ok) ok.onclick = onOk; if (ko) ko.onclick = onKo;
  if (t) t.onclick = () => { H.buzz.open = !H.buzz.open; pub(); renderHost(); };
}
function resetBuzz(open = true) { H.buzz = { open, who: null, locked: [] }; H.typeEnd = 0; }

/* ----- Manche 1 ----- */
/* 4 candidats ou plus : 3 qualifiés, les autres sortent. 2 ou 3 candidats : personne ne sort, la manche fixe l'ordre de passage. */
function keep1() { const n = alive().length; return n >= 4 ? 3 : Math.max(1, n - 1); }
const elim1 = () => alive().length >= 4;
function startR1() {
  H.phase = "r1"; H.qualOrder = []; H.players.forEach(p => { p.r1 = 0; p.qual = false; });
  H.qn = 0; nextR1();
}
/* Barème auto : les questions montent en valeur par paliers (1, puis 2, puis 3 points),
   et une question longue ou à réponse rare gagne un point (plafond 3). L'animateur peut toujours changer. */
function autoValue(q, n) {
  const step = [1, 1, 1, 2, 2, 3][(n - 1) % 6];
  const hard = q.q.length > 95 || /\(|;|,/.test(q.a) || q.a.split(" ").length >= 4;
  return Math.min(3, step + (hard && step < 3 ? 1 : 0));
}
function nextR1() {
  H.qn++; H.q = drawQuestion(H.cfg.themes); H.val = autoValue(H.q, H.qn); H.valAuto = H.val; resetBuzz(true); pub(); renderHost();
}
function checkQual(p) {
  if (!p.qual && p.r1 >= H.cfg.target1) {
    p.qual = true; (H.qualOrder = H.qualOrder || []).push(p.id); sfx("gong"); announce(`${p.name} est qualifié pour la suite !`);
    const qualified = alive().filter(x => x.qual).length, need = keep1();
    if (qualified >= need) {
      const losers = elim1() ? alive().filter(x => !x.qual) : [];
      losers.forEach(x => x.out = true);
      if (losers.length) announce(losers.map(x => x.name).join(", ") + (losers.length > 1 ? " quittent" : " quitte") + " le plateau.");
      H.players.forEach(x => x.qual = false);
      H.buzz = { open: false, who: null, locked: [] };
      H.phase = "r2-intro";
      return true;
    }
  }
  return false;
}
function renderR1() {
  const q = H.q;
  app.innerHTML = topbar() + `<div class="hostgrid"><div class="cardzone">
    ${cardHTML({ theme: TH[q.theme].nom, body: `<p class="qtext">${esc(q.q)}</p>`, answer: q.a, num: `Manche 1 · Question ${H.qn} · ${H.val} pt${H.val > 1 ? "s" : ""}` })}
    <div class="controls">${buzzBar({ value: H.val })}${resHTML()}
      <div class="row"><span class="muted">Valeur ${H.val === H.valAuto ? "(auto)" : "(modifiée)"}</span><div class="seg">${[1, 2, 3, 4, 5].map(v => `<button class="${H.val === v ? "on" : ""}" data-val="${v}">${v} pt${v > 1 ? "s" : ""}</button>`).join("")}</div>
        <span class="grow"></span><button class="btn btn-ghost" id="next">Question suivante</button></div>
      <div class="row"><button class="btn btn-ghost btn-sm" id="endround">Terminer la manche maintenant</button></div>
    </div></div>${sideHTML({ pips: H.cfg.target1 })}</div>`;
  bindTop(); bindCard(); bindSide();
  $$("[data-val]").forEach(b => b.onclick = () => { H.val = +b.dataset.val; pub(); renderHost(); });
  $("#next").onclick = () => { sfx("click"); nextR1(); };
  $("#endround").onclick = () => forceEndR1();
  bindBuzzBar(r1Ok, r1Ko);
  bindTyped(H.buzz.who);
}
function r1Ok() {
  const p = H.players.find(x => x.id === H.buzz.who); if (!p) return;
  p.r1 += H.val; sfx("good"); toast(`+${H.val} pour ${p.name}`); H.typeEnd = 0;
  if (checkQual(p)) { pub(); renderHost(); return; }
  nextR1();
}
function r1Ko() {
  if (!H.buzz.who) return;
  sfx("bad"); H.buzz.locked.push(H.buzz.who); H.buzz.who = null; H.typeEnd = 0;
  H.buzz.open = contenders().some(p => !H.buzz.locked.includes(p.id)); pub(); renderHost();
}
function forceEndR1() {
  const ranked = alive().slice().sort((a, b) => (b.qual - a.qual) || (b.r1 - a.r1));
  const need = elim1() ? keep1() : ranked.length;
  const out = ranked.slice(need);
  out.forEach(x => x.out = true);
  if (out.length) announce(out.map(x => x.name).join(", ") + (out.length > 1 ? " quittent" : " quitte") + " le plateau.");
  H.players.forEach(x => x.qual = false); resetBuzz(false);
  H.phase = "r2-intro"; pub(); renderHost();
}

/* ----- Manche 2 : quatre à la suite ----- */
function boardThemes() {
  const used = new Set(store.get("zob-seen-s", []));
  const pick = (list, n) => { const fresh = shuffle(list.filter(t => !used.has(t.nom))); const old = shuffle(list.filter(t => used.has(t.nom))); return [...fresh, ...old].slice(0, n); };
  const chosen = [...pick(SERIES.filter(t => t.m), 1), ...pick(SERIES.filter(t => !t.m), 3)];
  store.set("zob-seen-s", [...used, ...chosen.map(t => t.nom)].slice(-100));
  return shuffle(chosen.map(t => t.id));
}
function startR2() {
  const q = (H.qualOrder || []).filter(id => alive().some(p => p.id === id));
  const rest = alive().filter(p => !q.includes(p.id)).sort((a, b) => b.r1 - a.r1).map(p => p.id);
  const order = [...q, ...rest];
  H.players.forEach(p => p.r2 = null);
  H.r2 = { order, i: 0, step: "choose", offer: boardThemes(), by: {}, theme: null, streak: 0, best: 0, left: H.cfg.serieTime, endAt: 0, usedQ: [] };
  H.phase = "r2"; resetBuzz(false); pub(); renderHost();
}
const r2Left = () => H.r2.offer.filter(t => !H.r2.by[t]);
function onPick(pid, tid) {
  if (H.phase === "r3") return r3Pick(pid, tid);
  const R = H.r2;
  if (H.phase !== "r2" || !R || R.step !== "choose" || R.order[R.i] !== pid || !r2Left().includes(tid)) return;
  chooseTheme(tid);
}
function chooseTheme(tid) {
  const R = H.r2; if (!r2Left().includes(tid)) return;
  R.theme = tid; R.by[tid] = R.order[R.i]; R.step = "ready"; R.streak = 0; R.best = 0; R.left = H.cfg.serieTime;
  sfx(SE[tid].m ? "gong" : "click");
  if (SE[tid].m) announce(`Thème mystère : ${SE[tid].nom} !`);
  pub(); renderHost();
}
function r2Next() {
  const R = H.r2; let pool = SE[R.theme].qs.filter(q => !R.usedQ.includes(q.id));
  if (!pool.length) { R.usedQ = R.usedQ.filter(id => !id.startsWith(R.theme + ":")); pool = SE[R.theme].qs; }
  H.q = pool[Math.floor(Math.random() * pool.length)]; R.usedQ.push(H.q.id); H.qn++;
}
function r2Go() { const R = H.r2; R.step = "run"; H.res = null; R.endAt = Date.now() + H.cfg.serieTime * 1000; H.qn = 0; r2Next(); sfx("gong"); pub(); renderHost(); }
function r2Answer(kind) {
  const R = H.r2; if (R.step !== "run") return;
  if (kind === "ok") { R.streak++; R.best = Math.max(R.best, R.streak); sfx("good"); }
  else if (kind === "ko") { R.streak = 0; sfx("bad"); }
  else sfx("click");
  if (R.best >= H.cfg.serieGoal) { r2EndTurn(true); return; }
  r2Next(); pub(); renderHost();
}
function r2EndTurn(perfect) {
  const R = H.r2; const p = H.players.find(x => x.id === R.order[R.i]);
  p.r2 = R.best; R.step = "done"; sfx("gong");
  announce(perfect ? `Série parfaite pour ${p.name} !` : `${p.name} termine avec une série de ${R.best}.`);
  pub(); renderHost();
}
function r2NextPlayer() {
  const R = H.r2; R.i++;
  if (R.i >= R.order.length) {
    if (alive().length > 2) {
      const ranked = alive().slice().sort((a, b) => (a.r2 - b.r2) || (a.r1 - b.r1));
      const loser = ranked[0]; loser.out = true;
      announce(`${loser.name} quitte le plateau. Place à la finale !`);
    } else announce("Place à la finale !");
    H.phase = "r3-intro"; pub(); renderHost(); return;
  }
  R.step = "choose"; R.theme = null; R.streak = 0; R.best = 0; R.left = H.cfg.serieTime; pub(); renderHost();
}
function hostTick() {
  if (H && typedTick()) return;
  if (H && H.phase === "r3") return r3Tick();
  if (!H || H.phase !== "r2" || !H.r2 || H.r2.step !== "run") return;
  const left = Math.max(0, Math.ceil((H.r2.endAt - Date.now()) / 1000));
  if (left !== H.r2.left) {
    H.r2.left = left; if (left <= 5 && left > 0) sfx("tick");
    if (left === 0) { r2EndTurn(false); return; }
    const c = $("#chrono"); if (c) { c.textContent = left; c.classList.toggle("low", left <= 10); }
    pub();
  }
}
function boardHTML(clickable) {
  const R = H.r2;
  return `<div class="board">${R.offer.map((t, i) => {
    const th = SE[t], by = R.by[t] && H.players.find(p => p.id === R.by[t]);
    const label = th.m && !by ? "Thème mystère" : th.nom;
    const cur = R.theme === t;
    return `<button class="tile ${th.m ? "myst" : ""} ${by ? "taken" : ""} ${cur ? "cur" : ""}" ${clickable && !by ? `data-pick="${t}"` : "disabled"}>
      <span class="tn">${i + 1}</span>${th.m && !by ? `<span class="qm" aria-hidden="true">?</span>` : ""}<b>${esc(label)}</b>
      ${by ? `<span class="tby">${avw(by.av)}${esc(by.name)}</span>` : th.m ? `<small>Révélé une fois choisi</small>` : ""}</button>`;
  }).join("")}</div>`;
}
function orderHTML() {
  const R = H.r2;
  return `<ol class="torder">${R.order.map((id, i) => { const p = H.players.find(x => x.id === id); return `<li class="${i === R.i ? "cur" : i < R.i ? "done" : ""}">${avw(p.av)}<span>${esc(p.name)}</span><b>${p.r2 ?? "·"}</b></li>`; }).join("")}</ol>`;
}
function renderR2() {
  const R = H.r2; const p = H.players.find(x => x.id === R.order[R.i]);
  const th = R.theme && SE[R.theme];
  const thName = th ? (th.m ? "Mystère · " + th.nom : th.nom) : "";
  let main = "";
  if (R.step === "choose") {
    const left = r2Left().length;
    main = `<div class="r2head">${avw(p.av, "big")}<div><p class="eyebrow">${R.i === 0 ? "Premier qualifié" : `Candidat ${R.i + 1}`} · ${left} thème${left > 1 ? "s" : ""} au choix</p>
      <h2>À ${esc(p.name)} de choisir</h2><p class="muted">${p.local ? "Demandez-lui son thème et touchez-le." : "Le candidat choisit sur son écran, ou vous touchez le thème pour lui."}</p></div></div>
      ${boardHTML(true)}${orderHTML()}`;
  } else if (R.step === "ready") {
    main = `<div class="r2head">${avw(p.av, "big")}<div><p class="eyebrow">${th.m ? "Le thème mystère était…" : "Thème choisi"}</p><h2 class="${th.m ? "reveal" : ""}">${esc(th.nom)}</h2>
      <p class="muted">${H.cfg.serieTime} secondes pour ${H.cfg.serieGoal} bonnes réponses d'affilée. Une erreur remet la série à zéro.</p>
      <button class="btn btn-brass" id="r2go">Top chrono !</button></div></div>${boardHTML(false)}${orderHTML()}`;
  } else if (R.step === "run") {
    main = `<div class="cardzone">
      <div class="r2run">${avw(p.av)}<div class="grow"><b>${esc(p.name)}</b><div class="streak big" aria-label="Série en cours">${Array.from({ length: H.cfg.serieGoal }, (_, i) => `<i class="${i < R.streak ? "on" : ""}">${i + 1}</i>`).join("")}</div></div>
        <div class="chrono ${R.left <= 10 ? "low" : ""}" id="chrono">${R.left}</div></div>
      ${cardHTML({ theme: thName, body: `<p class="qtext">${esc(H.q.q)}</p>`, answer: H.q.a, num: `4 à la suite · Question ${H.qn}` })}
      <div class="controls">${H.cfg.typed ? (p.local ? hostTypeForm(p) : `<p class="muted" style="margin:0">${esc(p.name)} lit les questions et tape ses réponses sur son écran. Le jeu valide tout seul ; les boutons restent là si besoin.</p>`) + resHTML() : ""}
      <div class="row"><button class="btn btn-good grow ${H.cfg.typed ? "btn-sm" : ""}" id="r2ok">Juste</button><button class="btn btn-bad grow ${H.cfg.typed ? "btn-sm" : ""}" id="r2ko">Faux</button><button class="btn btn-ghost ${H.cfg.typed ? "btn-sm" : ""}" id="r2pass">Passer</button></div>
      <p class="muted" style="margin:0">Meilleure série : <b>${R.best}</b> · Passer ne casse pas la série mais coûte du temps.</p></div></div>`;
  } else {
    const last = R.i >= R.order.length - 1;
    main = `<div class="r2head">${avw(p.av, "big")}<div><p class="eyebrow">${esc(thName)}</p><h2>${R.best >= H.cfg.serieGoal ? "Quatre à la suite !" : `${esc(p.name)} : série de ${R.best}`}</h2>
      ${resHTML()}<button class="btn btn-brass" id="r2next">${last ? "Voir qui est éliminé" : "Candidat suivant"}</button></div></div>${boardHTML(false)}${orderHTML()}`;
  }
  app.innerHTML = topbar() + `<div class="hostgrid"><div>${main}</div>${sideHTML({ r2: true })}</div>`;
  bindTop(); bindCard(); bindSide();
  $$("[data-pick]").forEach(b => b.onclick = () => chooseTheme(b.dataset.pick));
  const g = $("#r2go"); if (g) g.onclick = r2Go;
  const ok = $("#r2ok"); if (ok) { ok.onclick = () => r2Answer("ok"); $("#r2ko").onclick = () => r2Answer("ko"); $("#r2pass").onclick = () => r2Answer("pass"); }
  const n = $("#r2next"); if (n) n.onclick = r2NextPlayer;
  bindTyped(p.id);
}

/* ----- Finale : face-à-face ----- */
/* À chaque question, un finaliste différent décide de prendre ou de laisser la main.
   Échelle 4-3-2-1 : chaque niveau dure cfg.levelTime secondes et appartient alternativement à l'un puis à l'autre.
   Seul le propriétaire du niveau peut buzzer. Buzz = chrono figé. Juste = points du niveau. Faux ou temps écoulé = niveau suivant, à l'autre. */
const LV = [4, 3, 2, 1];
const FACES = (window.FACE || []).map((f, i) => ({ id: "f" + i, th: f.th, a: f.a, t: f.t.trim() }));
const FACE_ALL = FACES.length ? FACES : ENIG.map(e => ({ id: e.id, th: "Énigme", a: e.a, t: e.clues.join(" ") }));
const finalists = () => alive().slice(0, 2);
function startR3() {
  H.phase = "r3"; H.players.forEach(p => p.r3 = 0);
  const F = alive().slice().sort((a, b) => ((b.r2 ?? -1) - (a.r2 ?? -1)) || (b.r1 - a.r1));
  H.r3 = { F: F.map(p => p.id), turn: 0, used: [], e: null, step: "decide", starter: null, taker: null, owners: [], lvl: 0, endAt: 0, rem: 0, left: H.cfg.levelTime, win: null };
  H.qn = 0; nextR3();
}
function nextR3() {
  const R = H.r3; let pool = FACE_ALL.filter(e => !R.used.includes(e.id)); if (!pool.length) { R.used = []; pool = FACE_ALL; }
  const seen = new Set(store.get("zob-seen-f", []));
  const fresh = pool.filter(e => !seen.has(e.id)); const list = fresh.length ? fresh : pool;
  const e = list[Math.floor(Math.random() * list.length)];
  R.used.push(e.id); R.e = e.id; H.qn++;
  store.set("zob-seen-f", [...seen, e.id].slice(-Math.floor(FACE_ALL.length * .8)));
  R.starter = R.F[R.turn % R.F.length]; R.turn++;
  R.step = "decide"; R.taker = null; R.owners = []; R.lvl = 0; R.win = null; R.left = H.cfg.levelTime; H.res = null;
  resetBuzz(false); pub(); renderHost();
}
function r3Other(id) { return H.r3.F.find(x => x !== id) || id; }
function r3Decide(take) {
  const R = H.r3; if (R.step !== "decide") return;
  R.taker = take ? R.starter : r3Other(R.starter);
  const o = r3Other(R.taker);
  R.owners = LV.map((_, i) => i % 2 ? o : R.taker);
  const nm = H.players.find(p => p.id === R.starter).name;
  announce(take ? `${nm} prend la main !` : `${nm} laisse la main.`);
  R.lvl = -1; r3Level();
}
function r3Level() {
  const R = H.r3; R.lvl++;
  if (R.lvl >= LV.length) { R.step = "done"; R.win = null; resetBuzz(false); sfx("bad"); announce("Personne ne trouve. Les points sont perdus."); pub(); renderHost(); return; }
  R.step = "run"; R.endAt = Date.now() + H.cfg.levelTime * 1000; R.left = H.cfg.levelTime;
  const own = R.owners[R.lvl];
  H.buzz = { open: true, who: null, locked: R.F.filter(x => x !== own) };
  sfx("click"); pub(); renderHost();
}
function r3OnBuzz() {
  const R = H.r3; if (!R || R.step !== "run") return;
  R.rem = Math.max(0, R.endAt - Date.now()); R.step = "buzz";
}
function r3Pick(pid, t) {
  const R = H.r3; if (!R || R.step !== "decide" || pid !== R.starter) return;
  r3Decide(t === "take");
}
function r3Tick() {
  const R = H.r3; if (!R || R.step !== "run") return;
  const left = Math.max(0, Math.ceil((R.endAt - Date.now()) / 1000));
  if (left !== R.left) {
    R.left = left;
    if (left <= 3 && left > 0) sfx("tick");
    if (left === 0) { r3Level(); return; }
    const c = $("#chrono3"); if (c) { c.textContent = left; c.classList.toggle("low", left <= 3); }
    pub();
  }
}
function checkChamp() {
  const w = alive().find(p => p.r3 >= H.cfg.target3);
  if (w) { H.champ = w.id; H.phase = "end"; resetBuzz(false); sfx("gong"); announce(`${w.name} est le Zobustron du jour !`); pub(); renderHost(); return true; }
  return false;
}
function ladderHTML(R, big) {
  const F = R.F.map(id => H.players.find(p => p.id === id));
  const side = id => R.F.indexOf(id) === 0 ? "l" : "r";
  return `<div class="ladder ${big ? "big" : ""}">
    <div class="fin l">${avw(F[0].av)}<b>${esc(F[0].name)}</b><span class="fsc">${F[0].r3}</span></div>
    <div class="rungs">${LV.map((v, i) => {
      const own = R.owners[i]; const cur = (R.step === "run" || R.step === "buzz") && R.lvl === i; const past = R.owners.length && (i < R.lvl || (R.step === "done" && i <= R.lvl));
      return `<div class="rung ${own ? "o" + side(own) : ""} ${cur ? "cur" : ""} ${past ? "past" : ""} ${R.step === "done" && R.win && R.lvl === i ? "won" : ""}"><span>${v}</span></div>`;
    }).join("")}</div>
    <div class="fin r">${avw(F[1] ? F[1].av : F[0].av)}<b>${esc(F[1] ? F[1].name : "")}</b><span class="fsc">${F[1] ? F[1].r3 : ""}</span></div>
  </div>`;
}
function renderR3() {
  const R = H.r3; const e = FACE_ALL.find(x => x.id === R.e);
  const P = id => H.players.find(p => p.id === id);
  const v = LV[Math.max(0, Math.min(3, R.lvl))];
  let ctrl = "";
  if (R.step === "decide") {
    const st = P(R.starter);
    ctrl = `<div class="buzzbar hot">${avw(st.av)}<div class="what"><b>${esc(st.name)} : prendre ou laisser la main ?</b><span class="muted">Annoncez le thème « ${esc(e.th)} ». ${st.local ? "Demandez-lui sa décision." : "Le candidat répond sur son écran, ou vous choisissez pour lui."}</span></div>
      <button class="btn btn-brass" id="take">Prend la main</button><button class="btn btn-ghost" id="leave">Laisse la main</button></div>`;
  } else if (R.step === "run") {
    const own = P(R.owners[R.lvl]);
    ctrl = `<div class="buzzbar"><span class="led on"></span><div class="what"><b>À ${esc(own.name)} pour ${v} point${v > 1 ? "s" : ""}</b><span class="muted">Lisez le texte. Seul ${esc(own.name)} peut buzzer pendant ce niveau.</span></div>
      <div class="chrono ${R.left <= 3 ? "low" : ""}" id="chrono3">${R.left}</div></div>
      <div class="row"><button class="btn btn-ghost btn-sm" id="skipLvl">Niveau suivant</button><span class="grow"></span><button class="btn btn-ghost btn-sm" id="nextE">Abandonner la question</button></div>`;
  } else if (R.step === "buzz") {
    const w = P(H.buzz.who);
    ctrl = `<div class="buzzbar hot">${avw(w.av)}<div class="what"><b>${esc(w.name)} a buzzé pour ${v} point${v > 1 ? "s" : ""} !</b><span class="muted">Chrono figé à ${Math.ceil(R.rem / 1000)} s. ${H.cfg.typed ? (w.local ? "Arrêtez la lecture et tapez sa réponse." : "Arrêtez la lecture : il écrit sa réponse.") : "Arrêtez la lecture et écoutez."}</span></div>
      ${H.cfg.typed ? `<div class="chrono sm" id="typechrono">${Math.max(0, Math.ceil((H.typeEnd - Date.now()) / 1000))}</div>` : ""}
      <button class="btn btn-good ${H.cfg.typed ? "btn-sm" : ""}" id="ok">Juste +${v}</button><button class="btn btn-bad ${H.cfg.typed ? "btn-sm" : ""}" id="ko">Faux</button></div>
      ${hostTypeForm(w)}
      <div class="row"><button class="btn btn-ghost btn-sm" id="resume">Annuler ce buzz et reprendre le chrono</button></div>`;
  } else {
    const w = R.win && P(R.win);
    ctrl = `<div class="buzzbar ${w ? "hot" : ""}">${w ? avw(w.av) : `<span class="led"></span>`}<div class="what"><b>${w ? `${esc(w.name)} marque ${v} point${v > 1 ? "s" : ""}` : "Personne n'a trouvé"}</b><span class="muted">La réponse était : ${esc(e.a)}.</span></div>
      <button class="btn btn-brass" id="nextE">Question suivante</button></div>`;
  }
  app.innerHTML = topbar() + `<div class="r3wrap">${ladderHTML(R, true)}<div class="cardzone">
    ${cardHTML({ theme: "Thème · " + e.th, body: `<p class="qlong">${esc(e.t)}</p>`, answer: e.a, num: `Face-à-face · Question ${H.qn} · premier à ${H.cfg.target3}` })}
    <div class="controls">${ctrl}${resHTML()}</div></div></div>`;
  bindTop(); bindCard(); bindTyped(H.buzz.who);
  const on = (id, f) => { const b = $("#" + id); if (b) b.onclick = f; };
  on("take", () => r3Decide(true)); on("leave", () => r3Decide(false));
  on("skipLvl", () => r3Level());
  on("nextE", () => { sfx("click"); nextR3(); });
  on("resume", () => { R.step = "run"; R.endAt = Date.now() + R.rem; H.buzz.who = null; H.buzz.open = true; H.typeEnd = 0; pub(); renderHost(); });
  on("ok", r3Ok);
  on("ko", r3Ko);
}
function r3Ok() {
  const R = H.r3, v = LV[Math.max(0, Math.min(3, R.lvl))];
  const p = H.players.find(x => x.id === H.buzz.who); if (!p) return;
  p.r3 += v; R.win = p.id; R.step = "done"; sfx("good"); toast(`+${v} pour ${p.name}`); resetBuzz(false);
  if (checkChamp()) return; pub(); renderHost();
}
function r3Ko() { sfx("bad"); H.buzz.who = null; H.typeEnd = 0; r3Level(); }
function renderEnd() {
  const w = H.players.find(p => p.id === H.champ);
  const fin = H.players.filter(p => !p.out).sort((a, b) => b.r3 - a.r3);
  app.innerHTML = topbar() + `<section class="end"><div class="hstage">${hostStage(`<span class="sl">Zobustron du jour</span><b class="win">${esc(w ? w.name : "")}</b>`, w ? `Bravo ${esc(w.name)} !` : "")}</div><p class="eyebrow">Zobustron du jour</p><h2>${esc(w ? w.name : "")}</h2>
    <p class="muted">Finale : ${fin.map(p => `${esc(p.name)} ${p.r3}`).join(" · ")}</p>
    <div class="row" style="justify-content:center"><button class="btn btn-brass" id="again">Rejouer avec les mêmes candidats</button><button class="btn btn-ghost" id="new">Nouvelle salle</button></div></section>`;
  bindTop(); confetti();
  $("#again").onclick = () => { H.players.forEach(p => { p.out = false; p.qual = false; p.r1 = 0; p.r2 = null; p.r3 = 0; }); H.champ = null; H.phase = "lobby"; resetBuzz(false); pub(); renderHost(); };
  $("#new").onclick = () => { NET && NET.presence({ role: null, s: null }); store.del("zob-host"); hostStart(null); };
}

/* ================= PLATEAU (vue première personne) ================= */
const avIn = (a, x, y, w) => avatarSVG(a).replace('class="av"', `x="${x}" y="${y}" width="${w}" height="${w}"`);
const LAMP = { idle: "#ffcc33", hand: "#ff2d95", locked: "#5b5280", qual: "#46d38a", play: "#2be4ff", out: "#3a3360", champ: "#ffe27a" };

function stageDefs() {
  return `<defs>
    <radialGradient id="g-bg" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#3a1f7a"/><stop offset=".55" stop-color="#160f3a"/><stop offset="1" stop-color="#0a0820"/></radialGradient>
    <linearGradient id="g-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241858"/><stop offset="1" stop-color="#0b0822"/></linearGradient>
    <linearGradient id="g-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff2d95" stop-opacity=".55"/><stop offset="1" stop-color="#ff2d95" stop-opacity="0"/></linearGradient>
    <linearGradient id="g-cyan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2be4ff" stop-opacity=".45"/><stop offset="1" stop-color="#2be4ff" stop-opacity="0"/></linearGradient>
    <linearGradient id="g-spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e0" stop-opacity=".0"/><stop offset=".3" stop-color="#fff6e0" stop-opacity=".18"/><stop offset="1" stop-color="#fff6e0" stop-opacity=".05"/></linearGradient>
    <linearGradient id="g-pod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2b88"/><stop offset="1" stop-color="#1a1246"/></linearGradient>
    <linearGradient id="g-lect" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1450"/><stop offset=".5" stop-color="#3a2a90"/><stop offset="1" stop-color="#1c1450"/></linearGradient>
    <filter id="f-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="f-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>`;
}

/* Décor : mur, arche à ampoules, tours lumineuses, faisceaux, sol */
function stageBack(W, Hh) {
  const cx = W / 2, hz = 330;
  let s = `<rect width="${W}" height="${Hh}" fill="url(#g-bg)"/>`;
  for (let x = 0, i = 0; x < W; x += 46, i++) s += `<rect x="${x}" y="0" width="23" height="${hz}" fill="#fff" opacity="${i % 2 ? .018 : .035}"/>`;
  // arche
  const ar = Math.min(W * .42, 330), ay = hz - 10;
  s += `<path d="M${cx - ar} ${ay} A${ar} ${ar * .78} 0 0 1 ${cx + ar} ${ay}" fill="none" stroke="#ff2d95" stroke-width="5" filter="url(#f-glow)"/>`;
  s += `<path d="M${cx - ar + 18} ${ay} A${ar - 18} ${(ar - 18) * .78} 0 0 1 ${cx + ar - 18} ${ay}" fill="none" stroke="#2be4ff" stroke-width="2.5" opacity=".8" filter="url(#f-glow)"/>`;
  for (let i = 0; i <= 26; i++) {
    const t = Math.PI * (1 - i / 26), x = cx + Math.cos(t) * (ar + 14), y = ay - Math.sin(t) * (ar + 14) * .78;
    s += `<circle class="bulb ${i % 2 ? "b2" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="#ffcc33"/>`;
  }
  // tours lumineuses
  for (const tx of [W * .045, W * .955]) {
    s += `<rect x="${tx - 16}" y="40" width="32" height="${hz - 40}" rx="6" fill="#120c30" stroke="#3b2b78"/>`;
    for (let y = 56; y < hz - 6; y += 22) s += `<circle class="bulb ${(y / 22) % 2 ? "b2" : ""}" cx="${tx}" cy="${y}" r="5" fill="#ff2d95"/>`;
  }
  // sol
  s += `<rect x="0" y="${hz}" width="${W}" height="${Hh - hz}" fill="url(#g-floor)"/>`;
  for (let i = -8; i <= 8; i++) s += `<line x1="${cx + i * 40}" y1="${hz}" x2="${cx + i * 160}" y2="${Hh}" stroke="#ffffff" stroke-opacity=".045"/>`;
  s += `<ellipse cx="${cx}" cy="${hz + 85}" rx="${W * .44}" ry="62" fill="none" stroke="#ffcc33" stroke-opacity=".35" stroke-width="2"/>`;
  s += `<ellipse cx="${cx}" cy="${hz + 85}" rx="${W * .36}" ry="46" fill="#ff2d95" fill-opacity=".06" stroke="#ff2d95" stroke-opacity=".45" stroke-width="2" filter="url(#f-glow)"/>`;
  // faisceaux
  const beams = [[W * .12, "g-pink", 18], [W * .88, "g-cyan", -18], [W * .3, "g-cyan", 10], [W * .7, "g-pink", -10]];
  beams.forEach(([bx, g, ang], i) => {
    s += `<g class="sway s${i}" style="transform-origin:${bx}px 0px"><polygon points="${bx - 8},-10 ${bx + 8},-10 ${bx + 70},${Hh} ${bx - 70},${Hh}" fill="url(#${g})" opacity=".55" transform="rotate(${ang} ${bx} 0)"/></g>`;
  });
  return s;
}

/* L'animateur modélisé : costume, nœud papillon, lunettes, fiches */
function presenterSVG(pose) {
  const skin = "#f0c39b", hair = "#3b2412", suit = "#3a2a86", suit2 = "#2a1d5c", ink = "#1b0f3a";
  const arm = (d, w = 19) => `<path d="${d}" stroke="${suit}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  let free = "";
  if (pose === "point") free = arm("M-52 -220 L-112 -238 L-158 -252") + `<circle cx="-162" cy="-253" r="10" fill="${skin}"/><path d="M-168 -255 L-186 -259" stroke="${skin}" stroke-width="6" stroke-linecap="round"/>`;
  else if (pose === "you") free = arm("M-52 -220 L-74 -176 L-34 -186") + `<circle cx="-26" cy="-188" r="13" fill="${skin}"/><circle cx="-20" cy="-184" r="5" fill="#e3a97f"/>`;
  else if (pose === "up") free = arm("M-52 -222 L-84 -268 L-92 -318") + `<circle cx="-92" cy="-324" r="11" fill="${skin}"/>`;
  else free = arm("M-52 -220 L-66 -172 L-46 -136") + `<circle cx="-44" cy="-133" r="10" fill="${skin}"/>`;
  return `<ellipse cx="0" cy="2" rx="86" ry="11" fill="#000" opacity=".35"/>
    <g class="bob">
    <path d="M-58 -128 L-62 -200 Q-60 -226 -30 -233 L30 -233 Q60 -226 62 -200 L58 -128 Z" fill="${suit}"/>
    <polygon points="-18,-233 0,-196 18,-233" fill="#fff6e0"/>
    <polygon points="-31,-233 -18,-233 0,-196 -6,-160" fill="${suit2}"/><polygon points="31,-233 18,-233 0,-196 6,-160" fill="${suit2}"/>
    <path d="M-44 -204 l12 -4 l2 8 z" fill="#ff2d95"/>
    <circle cx="0" cy="-176" r="2.6" fill="#ffcc33"/><circle cx="0" cy="-160" r="2.6" fill="#ffcc33"/>
    <rect x="-10" y="-248" width="20" height="18" fill="${skin}"/>
    <path d="M-15 -233 L-2 -227 L-15 -221 Z M15 -233 L2 -227 L15 -221 Z" fill="#ff2d95"/><circle cx="0" cy="-227" r="3.6" fill="#c4106c"/>
    <circle cx="-30" cy="-270" r="7" fill="${skin}"/><circle cx="30" cy="-270" r="7" fill="${skin}"/>
    <ellipse cx="0" cy="-272" rx="30" ry="34" fill="${skin}"/>
    <path d="M-31 -278 Q-36 -318 0 -314 Q30 -324 37 -296 Q39 -284 31 -278 Q24 -300 2 -298 Q-20 -302 -31 -278 Z" fill="${hair}"/>
    <path d="M-20 -287 q7 -4 13 0 M7 -287 q7 -4 13 0" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-12" cy="-274" r="9.5" fill="#fff" fill-opacity=".25" stroke="${ink}" stroke-width="2.6"/><circle cx="12" cy="-274" r="9.5" fill="#fff" fill-opacity=".25" stroke="${ink}" stroke-width="2.6"/>
    <path d="M-2.5 -275 h5" stroke="${ink}" stroke-width="2.4"/>
    <circle class="blink" cx="-11" cy="-273" r="2.6" fill="${ink}"/><circle class="blink" cx="13" cy="-273" r="2.6" fill="${ink}"/>
    <path d="M-15 -257 Q-7 -264 0 -259 Q7 -264 15 -257 Q7 -254 0 -256.5 Q-7 -254 -15 -257 Z" fill="${hair}"/>
    <path d="M-10 -251 Q0 -243 10 -251" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${arm("M52 -220 L68 -172 L36 -156")}
    <g transform="rotate(-8 18 -178)"><rect x="2" y="-204" width="34" height="46" rx="4" fill="#fff6e0" stroke="#d9c58e"/><rect x="2" y="-204" width="34" height="9" rx="3" fill="#ff2d95"/><path d="M8 -186 h22 M8 -179 h18 M8 -172 h20" stroke="#b9addf" stroke-width="2"/></g>
    <circle cx="34" cy="-156" r="10" fill="${skin}"/>
    ${free}
    </g>
    <path d="M-55 -125 L55 -125 L46 0 L-46 0 Z" fill="url(#g-lect)"/>
    <rect x="-61" y="-132" width="122" height="9" rx="3" fill="#ffcc33"/>
    <circle cx="0" cy="-68" r="23" fill="#0d0a24" stroke="#ff2d95" stroke-width="3" filter="url(#f-glow)"/>
    <text x="0" y="-58" text-anchor="middle" class="svz">Z</text>`;
}

/* Pupitre d'un adversaire */
function podiumSVG(o, x, y, sc, side, st) {
  const c = LAMP[st] || LAMP.idle, shirt = avCloth(o.av);
  const lit = st === "hand" || st === "play" || st === "champ";
  let s = `<g transform="translate(${x.toFixed(1)} ${y}) scale(${sc})" class="pod ${st}">`;
  if (lit) s += `<polygon points="-26,-560 26,-560 112,0 -112,0" fill="url(#g-spot)"/><ellipse cx="0" cy="0" rx="110" ry="16" fill="${c}" opacity=".35" filter="url(#f-soft)"/>`;
  s += `<ellipse cx="0" cy="4" rx="96" ry="12" fill="#000" opacity=".4"/>`;
  s += `<path d="M-54 -116 C-54 -168 -32 -182 0 -182 C32 -182 54 -168 54 -116 Z" fill="${shirt}"/><path d="M-54 -116 C-54 -168 -32 -182 0 -182 C32 -182 54 -168 54 -116 Z" fill="#000" opacity=".28"/>`;
  s += `<circle cx="0" cy="-226" r="52" fill="none" stroke="${c}" stroke-width="5" ${lit ? `filter="url(#f-glow)"` : ""} opacity="${st === "locked" || st === "out" ? .5 : 1}"/>`;
  s += avIn(o.av, -48, -274, 96);
  if (side) s += `<polygon points="${side < 0 ? "75,-120 94,-110 84,4 66,0" : "-75,-120 -94,-110 -84,4 -66,0"}" fill="#120c34"/>`;
  s += `<path d="M-75 -120 L75 -120 L66 0 L-66 0 Z" fill="url(#g-pod)" stroke="#4b3a9a"/>`;
  s += `<rect x="-78" y="-128" width="156" height="10" rx="5" fill="${c}" ${lit ? `class="pulse" filter="url(#f-glow)"` : ""}/>`;
  s += `<rect x="-42" y="-106" width="84" height="48" rx="7" fill="#07051a" stroke="#3b2b78" stroke-width="2"/>`;
  s += `<text x="0" y="-68" text-anchor="middle" class="svled" fill="${c}">${esc(o.s ?? "–")}</text>`;
  s += `<rect x="-60" y="-48" width="120" height="26" rx="5" fill="#ffffff" fill-opacity=".08"/>`;
  s += `<text x="0" y="-29.5" text-anchor="middle" class="svname">${esc(String(o.n).slice(0, 11))}</text>`;
  const tag = { hand: "BUZZ !", qual: "QUALIFIÉ", out: "ÉLIMINÉ", play: "EN JEU", champ: "ZOBUSTRON" }[st];
  if (tag) s += `<g transform="translate(0 -300)"><rect x="-56" y="-17" width="112" height="28" rx="14" fill="${c}"/><text x="0" y="3" text-anchor="middle" class="svtag">${tag}</text></g>`;
  return s + `</g>`;
}

function stageSlots(n, W) {
  const P = W < 800;
  const k = P ? .86 : 1;
  const all = [[.17, 508, 1 * k, -1], [.83, 508, 1 * k, 1], [.31, 420, .66 * k, -1], [.69, 420, .66 * k, 1], [.07, 404, .56 * k, -1], [.93, 404, .56 * k, 1]];
  if (P) { all[0][0] = .2; all[1][0] = .8; all[2][0] = .3; all[3][0] = .7; all[4][0] = .09; all[5][0] = .91; }
  return all.slice(0, n);
}

function oppState(s, o) {
  const ph = s.ph;
  if (ph === "end" && s.ch === o.id) return "champ";
  if (o.o) return "out";
  if (s.b && s.b.w === o.id) return "hand";
  if (ph === "r2" && s.r2 && s.r2.who === o.id) return "play";
  if (ph === "r3" && s.r3 && s.r3.cur === o.id) return "play";
  if (ph === "r1" && o.q) return "qual";
  if (s.b && s.b.l && s.b.l.includes(o.id)) return "locked";
  return "idle";
}

function stageHTML(s, me, others, screen, bubble) {
  const W = innerWidth < 760 ? 640 : 1000, Hh = 520, cx = W / 2;
  const slots = stageSlots(Math.min(others.length, 6), W);
  const sorted = others.slice(0, 6).map((o, i) => ({ o, sl: slots[i] }));
  const back = sorted.filter(x => x.sl[1] < 480), front = sorted.filter(x => x.sl[1] >= 480);
  // pose de l'animateur
  let pose = "rest", flip = false;
  const hand = s && s.b && s.b.w;
  if (s && s.ph === "end") pose = "up";
  else if (hand && me && hand === me.id) pose = "you";
  else {
    const turn = s && (s.ph === "r2" ? s.r2 && s.r2.who : s.ph === "r3" ? s.r3 && (s.r3.cur || (s.r3.st === "decide" ? s.r3.sr : null)) : null);
    const tid = hand || turn;
    if (tid && me && tid === me.id) pose = "you";
    else if (tid) { const t = sorted.find(x => x.o.id === tid); if (t) { pose = "point"; flip = t.sl[0] > .5; } }
  }
  const sw = W < 800 ? W * .86 : W * .54, sh = 132;
  let svg = `<svg class="stage-svg" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Le plateau : l'animateur au centre, les autres candidats à leurs pupitres">
    ${stageDefs()}${stageBack(W, Hh)}
    <foreignObject x="${cx - sw / 2}" y="14" width="${sw}" height="${sh}"><div xmlns="http://www.w3.org/1999/xhtml" class="scr">${screen}</div></foreignObject>`;
  svg += back.map(({ o, sl }) => podiumSVG(o, sl[0] * W, sl[1], sl[2], sl[3], oppState(s, o))).join("");
  svg += `<g transform="translate(${cx} 432) scale(${W < 800 ? .82 : .9})"><g transform="scale(${flip ? -1 : 1} 1)">${presenterSVG(pose)}</g></g>`;
  if (bubble) svg += `<foreignObject x="${cx + (W < 800 ? -150 : 60)}" y="${W < 800 ? 150 : 150}" width="${W < 800 ? 300 : 260}" height="64"><div xmlns="http://www.w3.org/1999/xhtml" class="bubble">${bubble}</div></foreignObject>`;
  svg += front.map(({ o, sl }) => podiumSVG(o, sl[0] * W, sl[1], sl[2], sl[3], oppState(s, o))).join("");
  svg += `</svg>`;
  const extra = others.slice(6);
  return `<div class="stage" style="--t:${(Date.now() / 1000 % 3600).toFixed(2)}">${svg}</div>` +
    (extra.length ? `<div class="others">${extra.map(o => `<div class="opp ${oppState(s, o)}">${avw(o.av)}<span class="nm">${esc(o.n)}</span><span class="sc">${o.s ?? "–"}</span></div>`).join("")}</div>` : "");
}

/* Mon pupitre, au premier plan : mains posées de part et d'autre du buzzer */
function handsSVG(av, side) {
  const c = cleanAv(av), skin = AV.skin[c[1]], sleeve = AV.cloth[c[11]];
  return `<svg class="hand ${side}" viewBox="0 0 120 120" aria-hidden="true"><g ${side === "r" ? `transform="translate(120 0) scale(-1 1)"` : ""}>
    <path d="M10 120 L22 70 Q26 58 40 60 L74 64 Q84 66 82 78 L72 120 Z" fill="${sleeve}"/><path d="M10 120 L22 70 Q26 58 40 60 L74 64 Q84 66 82 78 L72 120 Z" fill="#000" opacity=".18"/>
    <path d="M30 64 Q34 30 58 26 Q70 24 84 30 Q98 36 100 50 Q101 60 92 62 L46 70 Q34 72 30 64 Z" fill="${skin}"/>
    <path d="M60 30 Q66 22 76 26 M72 30 Q80 24 88 31 M82 36 Q92 32 97 42" stroke="#000" stroke-opacity=".15" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </g></svg>`;
}

/* ================= CANDIDAT ================= */
let P = null;
function playerJoin(prefill) {
  stopAll();
  const me = store.get("zob-me", null) || { name: "", av: randAv() };
  let sid = null; try { sid = sessionStorage.getItem("zob-pid"); if (!sid) { sid = rid(10); sessionStorage.setItem("zob-pid", sid); } } catch { sid = rid(10); }
  me.pid = sid;
  const st = { name: me.name, av: cleanAv(me.av), code: prefill || store.get("zob-lastcode", "") };
  app.innerHTML = `<div class="top"><button class="brand" id="home">Questions pour un <b>Zobustron</b></button></div>
  <form class="join panel" id="joinf">
    <h2 style="font-size:28px">Rejoindre une salle</h2>
    <div class="field"><label for="jcode">Code de la salle</label><input class="input code" id="jcode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(st.code)}" placeholder="ABCD"></div>
    <div class="field"><label for="jname">Ton nom</label><input class="input" id="jname" maxlength="16" autocomplete="off" value="${esc(st.name)}" placeholder="Ex. : Camille"></div>
    <div class="field"><label>Ton avatar</label><div class="editor" id="editor"></div></div>
    <button class="btn btn-brass" id="jgo">Prendre mon buzzer</button>
    <p class="muted" id="jerr" style="margin:0"></p>
  </form>`;
  $("#home").onclick = home;
  const GROUPS = ["Visage", "Cheveux", "Tenue", "Style"];
  const ZOOM = { 2: "face", 3: "face", 7: "face", 8: "face", 9: "face", 12: "face", 10: "body" };
  let tab = "Visage";
  const withPart = (av, i, j) => { const c = av.slice(); c[i] = j; return c; };
  const drawEditor = () => {
    const parts = AV.parts.map((p, i) => ({ ...p, i })).filter(p => p.g === tab);
    $("#editor").innerHTML = `<div class="edprev">${avw(st.av, "huge")}<button type="button" class="btn btn-ghost btn-sm" id="rnd">Au hasard</button></div>
      <div class="edpanel"><div class="edtabs" role="tablist">${GROUPS.map(g => `<button type="button" role="tab" aria-selected="${g === tab}" class="${g === tab ? "on" : ""}" data-tab="${g}">${g}</button>`).join("")}</div>
      ${parts.map(p => `<div class="edpart"><span class="edk">${p.k} · <b>${esc(p.names[st.av[p.i]])}</b></span><div class="edopts">${p.names.map((n, j) => p.c
        ? `<button type="button" class="swatch ${st.av[p.i] === j ? "on" : ""}" style="--c:${AV[p.c][j]}" data-op="${p.i},${j}" aria-label="${p.k} : ${esc(n)}" title="${esc(n)}"></button>`
        : `<button type="button" class="opt ${ZOOM[p.i] || ""} ${st.av[p.i] === j ? "on" : ""}" data-op="${p.i},${j}" aria-label="${p.k} : ${esc(n)}" title="${esc(n)}">${avw(withPart(st.av, p.i, j))}</button>`).join("")}</div></div>`).join("")}</div>`;
    $$("[data-op]").forEach(b => b.onclick = () => { const [i, j] = b.dataset.op.split(",").map(Number); st.av[i] = j; sfx("click"); drawEditor(); });
    $$("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; drawEditor(); });
    $("#rnd").onclick = () => { st.av = randAv(); drawEditor(); };
  };
  drawEditor();
  $("#joinf").onsubmit = async e => {
    e.preventDefault();
    const code = $("#jcode").value.trim().toUpperCase().replace(/[^A-Z]/g, "");
    const name = cleanName($("#jname").value);
    if (code.length !== 4) { $("#jerr").textContent = "Le code fait 4 lettres. Il s'affiche sur l'écran de l'animateur."; return; }
    if (!$("#jname").value.trim()) { $("#jerr").textContent = "Indique ton nom pour que l'animateur te reconnaisse."; return; }
    sfx("click");
    store.set("zob-me", { name, av: st.av }); store.set("zob-lastcode", code);
    P = { pid: me.pid, name, av: st.av, code, buzzN: 0, pickN: 0, s: null, found: false, t0: Date.now(), pressed: 0 };
    app.innerHTML = `<p class="muted">Connexion à la salle ${esc(code)}…</p>`;
    NET = await openNet(code);
    NET.presence({ role: "player", pid: P.pid, name: P.name, av: P.av, buzz: 0, pick: null });
    NET.onPeers(onPlayerPeers);
    document.onkeydown = ev => { if (ev.code === "Space" && !(ev.target.matches && ev.target.matches("input"))) { ev.preventDefault(); doBuzz(); } };
    timers.push(setInterval(() => { if (!P.found) renderPlayer(); }, 2000));
    renderPlayer();
  };
}
let rzT = 0;
addEventListener("resize", () => { clearTimeout(rzT); rzT = setTimeout(() => { if (P) renderPlayer(); }, 150); });
function onPlayerPeers(list) {
  const h = list.find(p => p.presence && p.presence.role === "host" && p.presence.s && p.presence.s.code === P.code);
  const prev = P.s;
  P.s = h ? h.presence.s : null; P.found = !!h;
  if (P.s && P.s.a && (!prev || !prev.a || prev.a.id !== P.s.a.id) && Date.now() - P.t0 > 1500) toast(P.s.a.text);
  if (P.s && prev && prev.b && P.s.b) {
    if (P.s.b.w && P.s.b.w !== prev.b.w) { P.flash = Date.now(); P.flashMine = P.s.b.w === P.pid; setTimeout(() => P && renderPlayer(), 950); if (P.s.b.w === P.pid) { sfx("buzz"); try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch {} } else sfx("click"); }
  }
  if (P.s && P.s.ph === "end" && prev && prev.ph !== "end" && P.s.ch === P.pid) confetti();
  const ra = P.s && P.s.ra;
  if (ra && (!prev || !prev.ra || prev.ra.id !== ra.id) && Date.now() - P.t0 > 1500) {
    const mine = ra.w === P.pid, who = (P.s.pl.find(p => p.id === ra.w) || {}).n || "";
    if (mine) { sfx(ra.ok ? "good" : "bad"); try { navigator.vibrate && navigator.vibrate(ra.ok ? 40 : [80, 60, 80]); } catch {} }
    if (mine || P.s.ph !== "r2") toast(ra.late ? `${mine ? "Trop tard" : who + " n'a rien écrit à temps"}` : `${mine ? (ra.ok ? "Juste !" : "Faux !") : who + (ra.ok ? " a trouvé" : " s'est trompé")} « ${ra.t} »${ra.a && (mine || ra.ok) ? ` · ${ra.a}` : ""}`);
  }
  renderPlayer();
}
function canBuzz() {
  const s = P.s; if (!s || !s.b || !s.b.o) return false;
  const me = s.pl.find(p => p.id === P.pid); if (!me || me.o) return false;
  if (s.ph === "r1" && me.q) return false;
  if (s.ph !== "r1" && s.ph !== "r3") return false;
  return !s.b.l.includes(P.pid) && !s.b.w;
}
function doBuzz() {
  if (!P || !canBuzz()) return;
  P.buzzN++; NET.presence({ buzz: P.buzzN }); P.pressed = Date.now();
  try { navigator.vibrate && navigator.vibrate(30); } catch {}
  const b = $("#buzzer"); if (b) { b.classList.add("press"); b.disabled = true; }
  $("#pstatus") && ($("#pstatus").textContent = "Buzz envoyé…");
}
function renderPlayer() {
  if (!P) return;
  const s = P.s;
  const head = `<div class="top ptop"><button class="brand" id="home">Questions pour un <b>Zobustron</b></button><span class="chip-code"><small>Salle</small>${esc(P.code)}</span></div>`;
  if (!s) {
    const long = Date.now() - P.t0 > 8000;
    const scr = `<span class="sl">Connexion</span><b>Recherche de la salle ${esc(P.code)}…</b>`;
    app.innerHTML = head + `<section class="player">${stageHTML(null, null, [], scr, "")}
      <div class="desk"><div class="desktop"><p class="muted" style="text-align:center;margin:0">${long ? "Toujours rien. Vérifie le code et que l'animateur a bien la page ouverte." : "L'animateur doit avoir ouvert la salle."}</p>
      <button class="btn btn-ghost btn-sm" id="back">Changer de code ou d'avatar</button></div></div></section>`;
    $("#home").onclick = leavePlayer; $("#back").onclick = () => { leavePlayer(true); };
    return;
  }
  const me = s.pl.find(p => p.id === P.pid);
  const others = s.pl.filter(p => p.id !== P.pid);
  const ph = s.ph;
  const handName = s.b && s.b.w ? (s.pl.find(p => p.id === s.b.w) || {}).n : null;
  const RN = { lobby: "Salle d'attente", "r1-intro": "Manche 1", r1: "Manche 1 · Course aux " + s.t1 + (s.v ? ` · question à ${s.v} pt${s.v > 1 ? "s" : ""}` : ""), "r2-intro": "Manche 2", r2: "Manche 2 · 4 à la suite", "r3-intro": "Finale", r3: "Finale · Face-à-face" + (s.r3 && s.r3.th ? " · Thème : " + s.r3.th : ""), end: "Fin de partie" };
  let status = "", cls = "", panel = "", extra = "", bubble = "";
  if (!me) status = ph === "lobby" ? "Connexion à la salle…" : "La partie a déjà commencé sans toi.";
  else if (ph === "lobby") status = "Tu es sur le plateau. L'animateur va lancer la partie.";
  else if (ph.endsWith("-intro")) { status = me.o ? "Tu as quitté le plateau. Encourage les autres !" : { "r1-intro": "La course aux " + s.t1, "r2-intro": "Quatre à la suite", "r3-intro": "Le face-à-face" }[ph]; cls = "hot"; }
  else if (ph === "end") { const ch = s.pl.find(p => p.id === s.ch); status = s.ch === P.pid ? "Tu es le Zobustron du jour !" : `${ch ? ch.n : ""} remporte la partie.`; cls = s.ch === P.pid ? "win" : ""; if (s.ch === P.pid) bubble = "Bravo, champion !"; }
  else if (me.o) status = "Tu as quitté le plateau. Encourage les autres !";
  else if (ph === "r2") {
    const R = s.r2 || {}; const cur = s.pl.find(p => p.id === R.who); const nm = cur ? cur.n : "";
    const th = R.tm ? `Mystère : ${R.th}` : R.th;
    const board = (R.bd || []).length ? `<div class="mboard">${R.bd.map(([n, m, by]) => { const who = by && s.pl.find(p => p.id === by); return `<span class="${m ? "m" : ""} ${by ? "t" : ""}">${esc(n)}${who ? `<i>${esc(who.n)}</i>` : ""}</span>`; }).join("")}</div>` : "";
    if (R.who === P.pid) {
      if (R.st === "choose") { status = "À toi de choisir ton thème"; cls = "hot"; bubble = "Quel thème choisissez-vous ?"; panel = `<div class="ptheme">${(R.of || []).map(([id, n, m]) => `<button class="${m ? "m" : ""}" data-pt="${esc(id)}">${m ? `<span aria-hidden="true">?</span>` : ""}${esc(n)}</button>`).join("")}</div>`; }
      else if (R.st === "ready") { status = `Ton thème : ${th}`; cls = "hot"; bubble = "Prêt ? Top chrono à mon signal."; panel = `<div class="pready"><b>${esc(th)}</b><span>${R.goal} bonnes réponses d'affilée</span></div>`; }
      else if (R.st === "run") { status = `${th}`; cls = "hot"; panel = streakHTML(R); }
      else status = `Ta meilleure série : ${R.bs}`;
    } else {
      if (R.st === "choose") status = `${nm} choisit son thème…`;
      else if (R.st === "run") { status = `${nm} · ${th}`; extra = `<div class="mrun"><b class="${R.left <= 10 ? "low" : ""}">${R.left}</b>${pipsHTML(R)}</div>`; }
      else if (R.st === "ready") status = `${nm} va jouer : ${th}`;
      else status = `${nm} termine avec ${R.bs}`;
    }
    if (R.st !== "run") extra = board;
  } else if (ph === "r3" && s.r3) {
    const R = s.r3; const nm = id => (s.pl.find(p => p.id === id) || {}).n || "";
    const b = s.b || {};
    if (R.st === "decide") {
      if (R.sr === P.pid) { status = "Tu prends la main ?"; cls = "hot"; bubble = `Thème : ${esc(R.th)}. Vous prenez la main ?`; panel = `<div class="pdecide"><button data-pt="take" class="take">Je prends la main</button><button data-pt="leave">Je laisse la main</button></div>`; }
      else status = `${nm(R.sr)} décide s'il prend la main…`;
    } else if (R.st === "buzz" || b.w) {
      if (b.w === P.pid) { status = s.ty ? `Écris ta réponse ! ${s.tl ?? ""} s` : "Donne ta réponse à voix haute !"; cls = "win"; bubble = s.ty ? "Je lis votre réponse…" : `Je vous écoute, ${esc(P.name)} !`; }
      else { status = `${nm(b.w)} a buzzé…`; cls = "hot"; }
    } else if (R.st === "run") {
      if (R.cur === P.pid) { status = `À toi pour ${R.v} point${R.v > 1 ? "s" : ""} !`; cls = "hot"; }
      else status = `${nm(R.cur)} a la main pour ${R.v} point${R.v > 1 ? "s" : ""}`;
    } else status = R.win ? (R.win === P.pid ? `Bien joué : +${R.v} !` : `${nm(R.win)} marque ${R.v} point${R.v > 1 ? "s" : ""}`) : "Personne n'a trouvé.";
    const side = id => R.F.indexOf(id) === 0 ? "l" : "r";
    extra = `<div class="mlad">${[4, 3, 2, 1].map((v, i) => `<i class="${R.own && R.own[i] ? "o" + side(R.own[i]) : ""} ${(R.st === "run" || R.st === "buzz") && R.k === i ? "cur" : ""}">${v}<small>${R.own && R.own[i] ? esc(nm(R.own[i]).slice(0, 8)) : ""}</small></i>`).join("")}${R.st === "run" ? `<b class="${R.left <= 3 ? "low" : ""}">${R.left}</b>` : ""}</div>`;
  } else if (ph === "r1" || ph === "r3") {
    const b = s.b;
    if (b.w === P.pid) { status = s.ty ? `À toi ! Écris ta réponse. ${s.tl ?? ""} s` : "À toi ! Donne ta réponse à voix haute."; cls = "win"; bubble = s.ty ? "Je lis votre réponse…" : `Je vous écoute, ${esc(P.name)} !`; }
    else if (b.w) { status = s.ty ? `${handName} écrit sa réponse…` : `${handName} a la main…`; cls = "hot"; }
    else if (ph === "r1" && me.q) status = "Qualifié ! Profite du spectacle.";
    else if (b.l.includes(P.pid)) status = "Raté pour cette question. Attends la suivante.";
    else if (b.o) { status = "Buzzers ouverts !"; cls = "hot"; }
    else status = "Écoute la question…";
    if (ph === "r3" && s.r3) extra = `<div class="mrun"><span class="sl">Indice ${s.r3.k} · ${s.r3.v} pt${s.r3.v > 1 ? "s" : ""}</span></div>`;
  }
  const screen = `<span class="sl">${esc(RN[ph] || "")}</span><b class="${cls}" id="pstatus">${esc(status)}</b>${extra}`;
  const scoreLabel = ph === "r2" || ph === "r2-intro" ? "Série" : ph === "r3" || ph === "r3-intro" || ph === "end" ? "Finale" : `sur ${s.t1}`;
  const showBuzz = me && !panel && ph !== "end";
  const mine = s.b && s.b.w === P.pid;
  const lamp = !me ? "idle" : me.o ? "out" : mine ? "hand" : ph === "r1" && me.q ? "qual" : (s.b && s.b.l.includes(P.pid)) ? "locked" : canBuzz() ? "open" : "idle";
  const flash = P.flash && Date.now() - P.flash < 900 ? (P.flashMine ? "flash mine" : "flash") : "";
  const showQ = s.ty && s.qt && (ph === "r1" || (ph === "r2" && s.r2 && s.r2.st === "run"));
  const qpanel = showQ ? `<div class="pq"><span>${ph === "r2" ? esc(s.r2.th || "4 à la suite") : "Question"}</span><p>${esc(s.qt)}</p></div>` : "";
  app.innerHTML = head + `<section class="player ${flash}">
    ${stageHTML(s, me, others, screen, bubble)}${qpanel}
    <div class="desk lamp-${lamp}">
      <div class="desktop">
        ${handsSVG(P.av, "l")}
        <div class="deskmid">${panel || (showBuzz ? `<button class="buzzer ${mine ? "mine" : ""}" id="buzzer" ${canBuzz() ? "" : "disabled"} aria-label="Buzzer (barre d'espace)"><span>BUZZ</span></button>` : ph === "end" ? `<div class="trophy">${avw((s.pl.find(p => p.id === s.ch) || {}).av, "big")}</div>` : "")}</div>
        ${handsSVG(P.av, "r")}
      </div>
      <div class="deskfront">
        ${avw(P.av)}<div class="plate"><b>${esc(P.name)}</b><span>${me && me.o ? "Éliminé" : me && me.q && ph === "r1" ? "Qualifié" : "Candidat"}${innerWidth > 760 && showBuzz ? " · barre d'espace pour buzzer" : ""}</span></div>
        <div class="dled"><b>${me ? (me.s ?? "–") : "–"}</b><span>${scoreLabel}</span></div>
      </div>
    </div>
  </section>`;
  $("#home").onclick = leavePlayer;
  updateAnsBar(s, me);
  const bz = $("#buzzer"); if (bz) bz.addEventListener("pointerdown", e => { e.preventDefault(); doBuzz(); });
  $$("[data-pt]").forEach(b => b.onclick = () => { P.pickN++; NET.presence({ pick: { t: b.dataset.pt, n: P.pickN } }); sfx("click"); b.classList.add("sent"); b.disabled = true; });
}
const pipsHTML = R => `<div class="streak">${Array.from({ length: R.goal || 4 }, (_, i) => `<i class="${i < R.sk ? "on" : ""}">${i + 1}</i>`).join("")}</div>`;
function streakHTML(R) { return `<div class="prun"><div class="chrono ${R.left <= 10 ? "low" : ""}">${R.left}</div>${pipsHTML(R)}<span class="muted">Meilleure série : ${R.bs}</span></div>`; }
/* Barre de saisie du mode « réponse écrite » : posée hors de #app pour ne pas être redessinée
   (le champ garde le focus et le clavier du téléphone reste ouvert pendant toute une série). */
function updateAnsBar(s, me) {
  let bar = $("#ansbar");
  let want = null;
  if (s && s.ty && me && !me.o && s.qk) {
    if ((s.ph === "r1" || s.ph === "r3") && s.b && s.b.w === P.pid) want = { key: "b:" + s.qk, pass: false, ph: "Ta réponse" };
    else if (s.ph === "r2" && s.r2 && s.r2.who === P.pid && s.r2.st === "run") want = { key: "s:" + s.qk.split(":").slice(0, 2).join(":"), pass: true, ph: "Ta réponse, puis Entrée" };
  }
  if (!want) { if (bar) bar.remove(); document.body.classList.remove("typing"); return; }
  const sent = P.sentK === s.qk;
  if (!bar || bar.dataset.key !== want.key) {
    if (bar) bar.remove();
    bar = document.createElement("div"); bar.id = "ansbar"; bar.dataset.key = want.key;
    bar.innerHTML = `<form id="pansf" autocomplete="off"><input class="input" id="pans" maxlength="80" enterkeyhint="send" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="${esc(want.ph)}" aria-label="Ta réponse">
      <button class="btn btn-brass" id="psend">Valider</button>${want.pass ? `<button type="button" class="btn btn-ghost" id="ppass">Passer</button>` : ""}</form><p class="anshint" id="anshint"></p>`;
    document.body.appendChild(bar); document.body.classList.add("typing");
    const inp = $("#pans");
    const send = (pass) => {
      const S = P && P.s; if (!S || P.sentK === S.qk) return;
      const t = inp.value.trim(); if (!t && !pass) { inp.focus(); return; }
      P.ansN = (P.ansN || 0) + 1; P.sentK = S.qk;
      NET.presence({ ans: { n: P.ansN, k: S.qk, t: pass ? "" : t.slice(0, 80), p: pass ? 1 : 0 } });
      inp.value = ""; inp.focus(); sfx("click"); updateAnsBar(S, S.pl.find(p => p.id === P.pid));
    };
    $("#pansf").onsubmit = e => { e.preventDefault(); send(false); };
    const pp = $("#ppass"); if (pp) pp.onclick = () => send(true);
    setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch {} }, 30);
  }
  const btn = $("#psend"); if (btn) btn.disabled = sent;
  const pp = $("#ppass"); if (pp) pp.disabled = sent;
  const hint = $("#anshint");
  if (hint) hint.textContent = sent ? "Réponse envoyée, le jeu vérifie…" : s.ph === "r2" ? `${s.r2.left} s · série ${s.r2.sk}/${s.r2.goal} · une erreur remet la série à zéro` : `${s.tl ?? ""} s pour répondre · majuscules et accents facultatifs`;
}
function leavePlayer(toJoin) { const ab = $("#ansbar"); if (ab) ab.remove(); document.body.classList.remove("typing"); if (NET) NET.presence({ role: null, pid: null }); const c = P && P.code; P = null; if (toJoin === true) playerJoin(c); else home(); }

/* ================= confettis ================= */
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = $("#confetti"); c.hidden = false; const x = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight;
  const cols = AV.bg; const bits = Array.from({ length: 160 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 3, r: Math.random() * 6.28, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 6 }));
  let f = 0;
  (function loop() {
    x.clearRect(0, 0, c.width, c.height);
    bits.forEach(b => { b.x += b.vx; b.y += b.vy; b.r += .1; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); });
    if (++f < 260) requestAnimationFrame(loop); else { x.clearRect(0, 0, c.width, c.height); c.hidden = true; }
  })();
}

/* ================= démarrage ================= */
const hash = location.hash.replace("#", "");
if (/^salle-[a-z]{4}$/i.test(hash)) playerJoin(hash.slice(6).toUpperCase()); else home();
})();
