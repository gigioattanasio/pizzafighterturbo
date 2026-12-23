/* Dal testo scritto a schermo a quello da dare alla voce sintetica: numeri e sigle per esteso, niente apici. */
const PER_ESTESO = [[/dal '38/g, 'dal trentotto'], [/del '38/g, 'del trentotto'], [/il '38/g, 'il trentotto'], [/1938/g, 'millenovecentotrentotto'], [/GPS/g, 'gi-pi-esse'], [/No\. STOP\./g, 'No. Stop.'], [/\blike\b/g, 'laik'], [/\bfollower\b/g, 'follouer'], [/[Kk]alòs/g, 'calòs'], [/'sti\b/g, 'questi']];
export function pronuncia(t) {
  let s = t; for (const [a, b] of PER_ESTESO) s = s.replace(a, b);
  /* gli apici che fanno da virgolette si tolgono; l'apostrofo fra due lettere resta */
  return s.replace(/(^|[^\p{L}])'|'(?=[^\p{L}]|$)/gu, (m, p) => p || '').replace(/^\.\.\./, '').replace(/ \.\.\./g, ' ').replace(/  +/g, ' ').trim();
}
