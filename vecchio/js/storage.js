/* Pizza Fighter: Turbo Edition — persistence layer.
   Versioned localStorage + JSON export/import (works from file://). */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

const SAVE_KEY = 'pft_save_v1';
const OPTS_KEY = 'pft_opts_v1';

function loadCustomChars() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return [];
    const d = JSON.parse(raw);
    return Array.isArray(d.chars) ? d.chars : [];
  } catch (e) { return []; }
}

function saveCustomChars(chars) {
  const clean = chars.filter(c => !PF.roster.validateChar(c).length);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, chars: clean })); } catch (e) {}
  return clean.length;
}

function loadOpts() {
  const def = { musicVol: 0.7, sfxVol: 0.9, muted: false, crt: false, assist: true, difficulty: 4 };
  try {
    const raw = localStorage.getItem(OPTS_KEY);
    return raw ? Object.assign(def, JSON.parse(raw)) : def;
  } catch (e) { return def; }
}

function saveOpts(o) { try { localStorage.setItem(OPTS_KEY, JSON.stringify(o)); } catch (e) {} }

/* Export all custom characters as a JSON download. */
function exportJSON() {
  const data = { app: 'PizzaFighterTurbo', v: 1, chars: loadCustomChars() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pizza-fighter-personaggi.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* Import characters from a JSON string. Returns { ok, added, errors }. */
function importJSON(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, added: 0, errors: ['JSON non valido.'] }; }
  const chars = Array.isArray(data) ? data : data.chars;
  if (!Array.isArray(chars)) return { ok: false, added: 0, errors: ["Nessun array 'chars' trovato."] };
  const errors = [], good = [];
  chars.forEach((c, i) => {
    const e = PF.roster.validateChar(c);
    if (e.length) errors.push(`#${i + 1} (${c && c.name || '?'}): ${e.join(' ')}`);
    else { c.custom = true; good.push(c); }
  });
  if (good.length) {
    const cur = loadCustomChars();
    const byId = {};
    cur.forEach(c => byId[c.id] = c);
    good.forEach(c => byId[c.id] = c);
    saveCustomChars(Object.values(byId));
  }
  return { ok: good.length > 0, added: good.length, errors };
}

PF.storage = { loadCustomChars, saveCustomChars, loadOpts, saveOpts, exportJSON, importJSON };
})();
