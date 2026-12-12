/* Validation des réponses écrites — tolérante : majuscules, accents, articles, petites fautes de frappe,
   ordre des éléments d'une liste, chiffres romains, nom de famille seul pour une personne, unités facultatives.
   checkAnswer(saisie, réponseAttendue) -> true / false */
(function (root) {
"use strict";

const STOP = new Set("le la les l un une des du de d et en au aux a the of sur dans avec par pour ou y ce cet cette son sa ses leur leurs".split(" "));
const PARTICLES = new Set("de du des d la le von van der den di da del dos mc".split(" "));
const ROMAN = { i: 1, v: 5, x: 10, l: 50, c: 100 };

function romanToNum(t) {
  if (!/^(x{0,3})(ix|iv|v?i{0,3})$/.test(t) || !t) return null;
  let n = 0;
  for (let i = 0; i < t.length; i++) { const a = ROMAN[t[i]], b = ROMAN[t[i + 1]] || 0; n += a < b ? -a : a; }
  return String(n);
}

/* Minuscules, sans accents, ligatures dépliées, ponctuation -> espaces. */
function norm(s) {
  return String(s || "")
    .replace(/[œŒ]/g, "oe").replace(/[æÆ]/g, "ae").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " et ")
    .replace(/(\d)[.,](\d)/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function tokens(s) {
  return norm(s).split(" ").filter(Boolean).map(t => {
    if (t === "l" || t === "d" || t === "c" || t === "m") return t;
    return romanToNum(t) || t;
  });
}
const sig = toks => toks.filter(t => !STOP.has(t));

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let p2 = null, p1 = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], p2[j - 2] + 1);
    }
    p2 = p1; p1 = cur;
  }
  return p1[n];
}
/* Fautes tolérées selon la longueur ; un nombre doit être exact. */
function tolerance(len) { return len <= 4 ? 0 : len <= 7 ? 1 : len <= 11 ? 2 : 3; }
const undouble = t => t.replace(/([a-z])\1+/g, "$1");
function sameTok(a, b) {
  if (a === b) return true;
  if (/\d/.test(a) || /\d/.test(b)) return false;
  // pluriel / singulier
  if (a.replace(/[sx]$/, "") === b.replace(/[sx]$/, "")) return true;
  a = undouble(a); b = undouble(b); if (a === b) return true;
  return lev(a, b) <= tolerance(Math.min(a.length, b.length));
}
function sameStr(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const da = a.match(/\d+/g) || [], db = b.match(/\d+/g) || [];
  if (da.join(" ") !== db.join(" ")) return false;
  const L = Math.min(a.replace(/ /g, "").length, b.replace(/ /g, "").length);
  return lev(a.replace(/ /g, ""), b.replace(/ /g, "")) <= Math.min(3, Math.floor(L / 5));
}

/* Chaque mot de la saisie doit correspondre à un mot différent de la réponse. Renvoie les indices couverts ou null. */
function cover(cand, ans) {
  const used = new Set();
  for (const c of cand) {
    let hit = -1;
    for (let i = 0; i < ans.length; i++) if (!used.has(i) && ans[i] === c) { hit = i; break; }
    if (hit < 0) for (let i = 0; i < ans.length; i++) if (!used.has(i) && sameTok(c, ans[i])) { hit = i; break; }
    if (hit < 0) return null;
    used.add(hit);
  }
  return used;
}

/* Les formes acceptées d'une réponse : texte entier, sans parenthèses, alternatives « ou », contenu « (ou …) ». */
function variants(answer) {
  const out = new Set();
  const a = String(answer || "").trim();
  out.add(a);
  const noParen = a.replace(/\s*\([^)]*\)/g, "").trim();
  if (noParen) out.add(noParen);
  for (const m of a.matchAll(/\(\s*ou\s+([^)]*)\)/gi)) out.add(m[1].replace(/,.*$/, "").trim());
  for (const v of [...out]) if (/\s(ou)\s/i.test(v)) v.split(/\s+ou\s+/i).forEach(x => x.trim() && out.add(x.trim()));
  if (/\//.test(noParen) && !/\d\s*\w*\/\w/.test(noParen)) noParen.split("/").forEach(x => x.trim() && out.add(x.trim()));
  return [...out].filter(Boolean);
}

function isPersonName(raw) {
  const words = raw.replace(/[«»"]/g, "").trim().split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  if (/^(le|la|les|l'|un|une|des|du|the)$/i.test(words[0]) || /^l'/i.test(words[0])) return false;
  if (/\d/.test(raw)) return false;
  const last = words[words.length - 1];
  if (/^[IVXLC]+$/.test(last)) return false;
  return words.every(w => PARTICLES.has(w.toLowerCase()) || /^d'/i.test(w) || /^[A-ZÀ-ÖØ-Þ]/.test(w));
}

const NUMW = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, mille: 1000 };
/* Un nombre écrit seul en toutes lettres vaut son écriture en chiffres (« une » = « 1 »). */
const numWord = t => t.length === 1 && NUMW[t[0]] ? [String(NUMW[t[0]])] : t;

function matchVariant(input, v) {
  const ci = numWord(tokens(input)), ca = numWord(tokens(v));
  const si = sig(ci), sa = sig(ca);
  if (!si.length || !sa.length) return ci.join(" ") === ca.join(" ");
  // 1. texte entier (avec ou sans petits mots)
  if (sameStr(ci.join(" "), ca.join(" ")) || sameStr(si.join(" "), sa.join(" "))) return true;
  const used = cover(si, sa);
  if (!used) return false;
  // 2. tous les mots importants, dans n'importe quel ordre
  if (used.size === sa.length) return true;
  const numA = sa.filter(t => /\d/.test(t)), numI = si.filter(t => /\d/.test(t));
  // 3. nombre exact, unité facultative (« 120 » pour « 120 km/h »)
  if (numA.length && /\d/.test(v) && numA.join(" ") === numI.join(" ")) return true;
  if (numA.length) return false;
  const isList = /,|\set\s/i.test(v);
  if (isList) return false;
  const lastI = sa.length - 1;
  // 4. personne : le nom de famille suffit
  if (isPersonName(v) && used.has(lastI)) return true;
  // 5. le mot-clé final et au moins la moitié de la réponse (« Verdun » pour « Le traité de Verdun »)
  const chars = sa.reduce((n, t) => n + t.length, 0);
  const got = [...used].reduce((n, i) => n + sa[i].length, 0);
  return used.has(lastI) && sa[lastI].length >= 4 && got / chars >= 0.5;
}

function checkAnswer(input, answer) {
  if (!norm(input)) return false;
  return variants(answer).some(v => matchVariant(input, v));
}

const api = { checkAnswer, norm, variants };
if (typeof module !== "undefined" && module.exports) module.exports = api;
root.ZobCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
