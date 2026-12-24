/* BOOTHの「目標だるま」と同じ絵と、色がたまる動き。app.js から使う。 */
const COLORS = { shu: { c: '#d3282f', d: '#8f1420', g: '#ffd877' } };
let uid = 0;
const BODY = 'M200 16C305 16 374 112 380 226C386 342 318 414 200 414C82 414 14 342 20 226C26 112 95 16 200 16Z';
const FACE = 'M200 98C238 70 326 88 330 170C333 238 276 270 200 270C124 270 67 238 70 170C74 88 162 70 200 98Z';
const TOP = 16, BOTTOM = 414;
const RIBS = '<path d="M46 268C66 300 72 336 66 366"/><path d="M80 288C98 318 102 356 94 392"/><path d="M354 268C334 300 328 336 334 366"/><path d="M320 288C302 318 298 356 306 392"/><path d="M120 50C152 34 176 30 200 30C224 30 248 34 280 50"/>';
const BROWS = '<path d="M176 128C160 104 120 100 92 122C88 128 92 134 98 133C108 122 116 124 112 136C124 122 134 124 131 137C143 125 153 127 151 138C162 131 172 134 176 128Z"/><path d="M224 128C240 104 280 100 308 122C312 128 308 134 302 133C292 122 284 124 288 136C276 122 266 124 269 137C257 125 247 127 249 138C238 131 228 134 224 128Z"/>';
const BEARD = '<path d="M192 226C168 214 138 220 118 212C100 206 90 216 96 228C104 244 134 250 156 243C174 238 186 234 192 226Z"/><path d="M208 226C232 214 262 220 282 212C300 206 310 216 304 228C296 244 266 250 244 243C226 238 214 234 208 226Z"/><path d="M190 252C196 262 204 262 210 252C208 270 203 280 200 284C197 280 192 270 190 252Z"/>';
const EYE = '<path d="M-20 -3C-19 -16 -8 -23 3 -21C16 -19 22 -8 20 4C18 16 7 22 -5 20C-16 18 -21 8 -20 -3Z"/>';
function darumaSVG(color, kanji, mini) {
  const p = COLORS[color], id = 'd' + (++uid);
  const text = kanji ? '<text x="200" y="372" text-anchor="middle" font-family="\'Yuji Boku\',\'Yu Mincho\',serif" font-size="' + (kanji.length > 1 ? 62 : 92) + '">' + kanji.replace(/[<>&]/g, '') + '</text>' : '';
  return '<svg viewBox="0 0 400 430" aria-hidden="true"><defs>' +
    '<clipPath id="' + id + 'b"><path d="' + BODY + '"/></clipPath>' +
    '<clipPath id="' + id + 'f"><path class="wave" d="M0 0H400V430H0Z"/></clipPath>' +
    '<radialGradient id="' + id + 'l" cx=".34" cy=".2" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="' + p.d + '" stop-opacity=".62"/></radialGradient><radialGradient id="' + id + 'n" cx=".34" cy=".2" r=".85"><stop offset=".3" stop-color="#8a6f4a" stop-opacity="0"/><stop offset="1" stop-color="#8a6f4a" stop-opacity=".45"/></radialGradient></defs>' +
    '<g class="sway">' +
    '<path d="' + BODY + '" fill="#efe6d3" stroke="#fff9ec" stroke-width="' + (mini ? 26 : 14) + '" stroke-linejoin="round"/>' +
    '<g fill="none" stroke="#cfc1a6" stroke-width="7" stroke-linecap="round">' + RIBS + '</g><g fill="#cfc1a6">' + text + '</g>' +
    '<g clip-path="url(#' + id + 'b)"><rect width="400" height="430" fill="url(#' + id + 'n)"/><g clip-path="url(#' + id + 'f)"><rect width="400" height="430" fill="' + p.c + '"/>' +
    '<g fill="none" stroke="' + p.g + '" stroke-width="9" stroke-linecap="round">' + RIBS + '</g><g fill="' + p.g + '">' + text + '</g><rect width="400" height="430" fill="url(#' + id + 'l)"/></g></g>' +
    '<path d="' + FACE + '" fill="#f8e3c6" stroke="' + p.g + '" stroke-width="9"/>' +
    '<path d="M100 196a22 12 0 1 0 .1 0M300 196a22 12 0 1 0 .1 0" fill="#ef9a84" opacity=".55" transform="translate(0 6)"/>' +
    '<g fill="#fffdf7" stroke="#241a18" stroke-width="6"><circle cx="146" cy="172" r="33"/><circle cx="254" cy="172" r="33"/></g>' +
    '<g fill="#241a18">' + BROWS + BEARD + '<g transform="translate(254 172)">' + EYE + '<circle cx="7" cy="-9" r="5" fill="#fff"/></g>' +
    '<g transform="translate(146 172)"><g class="eye2" transform="scale(' + (mini ? 1 : 0) + ')">' + EYE + '<circle cx="7" cy="-9" r="5" fill="#fff"/></g></g></g>' +
    '<path d="M186 206Q200 216 214 206" fill="none" stroke="#c98d6c" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M184 238Q200 246 216 238" fill="none" stroke="#c43a35" stroke-width="7" stroke-linecap="round"/>' +
    '</g></svg>';
}
// 色の水面。ph は波の位相、amp は波の高さ
function waveD(p, ph, amp) {
  if (p >= 1) return 'M0 0H400V430H0Z';
  if (p <= 0) return 'M0 430H400V431H0Z';
  const y = BOTTOM - (BOTTOM - TOP) * p; let d = 'M0 430L0 ' + y.toFixed(1);
  for (let x = 0; x <= 400; x += 20) d += 'L' + x + ' ' + (y + Math.sin(x / 52 + ph) * amp + Math.sin(x / 23 - ph * 1.7) * amp * .35).toFixed(1);
  return d + 'L400 430Z';
}
const BRUSH = '<svg class="brush" viewBox="0 0 400 430"><g class="br" opacity="0"><path d="M0 0C-9 -14 -13 -34 -9 -52L9 -52C13 -34 9 -14 0 0Z" fill="#241a18"/><rect x="-11" y="-68" width="22" height="18" rx="3" fill="#c9a04a"/><path d="M-9 -68L-7 -236Q0 -246 7 -236L9 -68Z" fill="#a8743c"/><path d="M-3 -72L-2 -232" stroke="#d6a469" stroke-width="3"/></g></svg>';
