// RUNAVAR — idiomas (português e inglês)
// ------------------------------------------------------------------------------------------------
// O jogo é escrito em português. Em inglês, RV.tr() troca cada texto pelo de client/lang-en.js:
// primeiro a frase exata, depois os modelos com partes que mudam ("Você pegou {} moedas de ouro."),
// traduzindo também as partes (nomes de itens, mapas, criaturas). Um observador traduz sozinho o que
// aparece na tela; o chat dos jogadores e os campos de texto nunca são traduzidos.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
const store = { get() { try { return localStorage.getItem('rv_lang'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('rv_lang', v); } catch (e) {} } };
const nav = (globalThis.navigator && navigator.language) || 'pt';
RV.LANG = store.get() || (/^pt/i.test(nav) ? 'pt' : 'en');
RV.setLang = (l) => { store.set(l === 'en' ? 'en' : 'pt'); location.reload(); };
RV.LANGS = [['pt', 'Português'], ['en', 'English']];

let exact = null, pats = null, cache = new Map(), namesN = -1;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function prep() {
  exact = new Map(Object.entries(RV.EN || {})); pats = [];
  for (const [k, v] of exact) if (k.includes('{}')) {
    const lit = k.replace(/\{\}/g, ''); if (lit.replace(/[^A-Za-zÀ-ú]/g, '').length < 3) continue;
    const re = new RegExp('^' + k.split('{}').map(esc).join('([\\s\\S]*?)') + '$');
    pats.push({ re, v, w: lit.length });
  }
  pats.sort((a, b) => b.w - a.w);
}
// nomes e descrições das criaturas geradas (inclusive andares novos do Abismo)
function names() {
  const n = RV.MONSTERS ? Object.keys(RV.MONSTERS).length : 0; if (n === namesN) return; namesN = n;
  for (const m of Object.values(RV.MONSTERS || {})) { if (m.name_en && !exact.has(m.name)) exact.set(m.name, m.name_en); if (m.desc_en && !exact.has(m.desc)) exact.set(m.desc, m.desc_en); }
}
function trCore(t, depth) {
  if (exact.has(t)) return exact.get(t);
  // item com raridade e aprimoramento: "Espada Curta incomum +3" → "Uncommon Short Sword +3"
  const rar = /^(.+?) (incomum|raro|épico|lendário)( \+\d+)?$/i.exec(t) || /^(.+?)()( \+\d+)$/.exec(t);
  if (rar) { const base = trCore(rar[1], depth); if (base !== rar[1] || rar[2]) return (rar[2] ? tr(rar[2][0].toUpperCase() + rar[2].slice(1)) + ' ' : '') + base + (rar[3] || ''); }
  // pontuação no começo (": texto", "· texto")
  const lead = /^((?:\d\d:\d\d\s)?[\s:;,.·—–(\-◆✔⚠★☆•▲▼]+|\d\d:\d\d\s)([\s\S]+)$/.exec(t); if (lead) { const r = trCore(lead[2], depth); if (r !== lead[2]) return lead[1] + r; }
  const bal = (x) => { let d = 0; for (const ch of x) { if (ch === '(') d++; else if (ch === ')' && --d < 0) return false; } return d === 0; };
  for (const p of pats) { const m = p.re.exec(t); if (!m || !m.slice(1).every(bal)) continue; let i = 1; return p.v.replace(/\{\}/g, () => tr(m[i++] || '', depth + 1)); }
  if (depth < 4) {
    // várias frases: traduz uma a uma
    const semi = t.split('; '); if (semi.length > 1) { const out = semi.map((x) => tr(x, depth + 1)); if (out.some((x, i) => x !== semi[i])) return out.join('; '); }
    const parts = t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"(])/); if (parts.length > 1) { const out = parts.map((x) => tr(x, depth + 1)); if (out.some((x, i) => x !== parts[i])) return out.join(' '); }
    const dots = t.split(' · '); if (dots.length > 1) { const out = dots.map((x) => tr(x, depth + 1)); if (out.some((x, i) => x !== dots[i])) return out.join(' · '); }
    // "A → B", "Rótulo: valor", "texto (detalhe)", "3 casas"
    for (const sep of [' → ', ': ', ', ']) { const xs = t.split(sep); if (xs.length > 1) { const out = xs.map((x) => tr(x, depth + 1)); if (out.some((x, i) => x !== xs[i])) return out.join(sep); } }
    const par = /^([\s\S]*?)\s*\(([^()]+)\)$/.exec(t); if (par) { const a = par[1] ? tr(par[1], depth + 1) : '', b = tr(par[2], depth + 1); if (a !== par[1] || b !== par[2]) return (a ? a + ' ' : '') + '(' + b + ')'; }
    const num = /^([\d.,+%×x]+\s)([\s\S]+)$/.exec(t); if (num) { const r = tr(num[2], depth + 1); if (r !== num[2]) return num[1] + r; }
    const tail = /^([\s\S]+?)([.:!?])$/.exec(t); if (tail && exact.has(tail[1])) return exact.get(tail[1]) + tail[2];
  }
  return t;
}
function tr(s, depth = 0) {
  if (RV.LANG !== 'en' || s == null) return s; s = String(s); if (!/[A-Za-zÀ-ú]{2}/.test(s)) return s;
  if (!exact) prep(); names(); if (s.includes('{')) s = s.replace(/\{([^{}]+)\}/g, '$1');
  const c = cache.get(s); if (c !== undefined) return c;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); const r = m[1] + trCore(m[2], depth) + m[3];
  if (cache.size > 20000) cache = new Map(); cache.set(s, r); return r;
}
RV.tr = tr;

// ---------------------------------------------------------------- tela: traduz o que aparece
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CANVAS']);
const orig = new WeakMap(); // nó de texto → [texto original, tradução]
function skip(el) { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (SKIP.has(e.tagName)) return true; if (e.hasAttribute('data-notr')) return true; } return false; }
function doText(n) {
  const v = n.nodeValue; const o = orig.get(n); if (o && v === o[1]) return;
  if (!n.parentElement || skip(n.parentElement)) return;
  const t = tr(v); orig.set(n, [v, t]); if (t !== v) n.nodeValue = t;
}
function doAttrs(el) { for (const a of ['title', 'placeholder', 'aria-label']) { const v = el.getAttribute && el.getAttribute(a); if (!v) continue; const k = '_tr_' + a; if (el[k] === v) continue; const t = tr(v); el[k] = t; if (t !== v) el.setAttribute(a, t); } }
function walk(root) {
  if (root.nodeType === 3) { doText(root); return; } if (root.nodeType !== 1 || skip(root)) return;
  doAttrs(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
}
RV.trDom = walk;
RV.startI18n = () => {
  if (RV.LANG !== 'en' || typeof document === 'undefined' || RV._i18nOn) return; RV._i18nOn = 1;
  document.documentElement.lang = 'en'; if (document.title) document.title = tr(document.title);
  walk(document.body);
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doAttrs(m.target); else m.addedNodes.forEach(walk); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
};
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => RV.startI18n()); else setTimeout(() => RV.startI18n(), 0); }
})();
