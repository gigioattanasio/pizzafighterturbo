/* Three.js è distribuito solo come modulo, e i moduli non si caricano da file:// (doppio clic).
   Questo script racchiude i due file originali, senza cambiarne il codice, in uno script classico che crea THREE.
   Uso: node strumenti/impacchetta-three.mjs */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "vendor", "three");
const leggi = n => fs.readFileSync(path.join(dir, n), "utf8");
const coppie = s => s.split(",").map(p => p.trim()).filter(Boolean).map(p => { const [a, b] = p.split(/\s+as\s+/); return [a, b || a]; });
const esporta = l => "{" + l.map(([a, b]) => `${b}:${a}`).join(",") + "}";

function trasforma(src) {
  let testa = "";
  src = src.replace(/import\{([^}]*)\}from"\.\/three\.core\.min\.js";/, (_, l) => { testa += `const {${coppie(l).map(([a, b]) => `${a}:${b}`).join(",")}}=NUCLEO;`; return ""; });
  const riesporta = [];
  src = src.replace(/export\{([^}]*)\}from"\.\/three\.core\.min\.js";/g, (_, l) => { riesporta.push(...coppie(l).map(([a, b]) => [`NUCLEO.${a}`, b])); return ""; });
  const i = src.lastIndexOf("export{"), f = src.indexOf("}", i);
  const nomi = coppie(src.slice(i + 7, f));
  return testa + src.slice(0, i) + `return ${esporta([...riesporta, ...nomi])};` + src.slice(f + 1).replace(/^;/, "");
}
const nucleo = trasforma(leggi("three.core.min.js")), modulo = trasforma(leggi("three.module.min.js"));
const out = `/* Three.js r185, licenza MIT (vedi LICENSE). Generato da strumenti/impacchetta-three.mjs: non modificare a mano. */
(function(){"use strict";
const NUCLEO=(function(){${nucleo}
})();
globalThis.THREE=(function(){${modulo}
})();
})();
`;
if (/\bimport\{|\bexport\{/.test(out)) throw new Error("restano import o export da convertire");
fs.writeFileSync(path.join(dir, "three.classico.js"), out);
console.log("three.classico.js", (out.length / 1024).toFixed(0), "KB");
