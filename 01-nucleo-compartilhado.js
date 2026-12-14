/*<<COMPARTILHADO*/
// =====================================================================
// 1. NÚCLEO COMPARTILHADO (servidor e cliente usam o mesmo código)
//    Grade de colunas sólidas ("spans"): cada célula de 0,5 m guarda
//    uma lista [y0,y1,material,...]. Isso permite dois andares, túneis
//    subterrâneos, escadas e quedas sem motor de física externo.
// =====================================================================
const ESC = 1.5; // tamanho do mapa (1 = original; 1,5 = 50% maior em cada direção)
const CEL = 0.5, MUNDO = 104 * ESC, NG = MUNDO / CEL, OFF = MUNDO / 2, PASSO = 0.45, ALT_CORPO = 1.7;
const RAIO = 0.3, G = 20;
let SP = null, VER = null; // spans por célula + versão (invalida cache de navegação)
const ci = v => Math.floor((v + OFF) / CEL);            // coordenada -> índice de célula
const cw = i => i * CEL - OFF + CEL / 2;                 // índice -> centro da célula
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lerp = (a, b, t) => a + (b - a) * t;
let RND = Math.random;
const rnd = (a = 1, b) => b === undefined ? RND() * a : a + RND() * (b - a);
const pick = arr => arr[Math.floor(RND() * arr.length)];
function hashMapa() { // impressão digital da grade: servidor e clientes devem ter o mesmo mapa
  let h = 2166136261; for (const c of SP) for (const v of c) { h ^= Math.round(v * 100); h = Math.imul(h, 16777619); } return h >>> 0;
}
function semente(s) { // gerador pseudoaleatório determinístico (mulberry32)
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function gradeNova(matChao) {
  SP = new Array(NG * NG); VER = new Uint32Array(NG * NG);
  for (let k = 0; k < NG * NG; k++) SP[k] = [-3, 0, matChao];
}
// "Pinta" um sólido [y0,y1] na célula, recortando o que estiver por baixo
function pintaCel(i, j, y0, y1, mat) {
  if (i < 0 || j < 0 || i >= NG || j >= NG) return;
  const s = SP[j * NG + i], o = [];
  for (let k = 0; k < s.length; k += 3) {
    const a = s[k], b = s[k + 1], m = s[k + 2];
    if (b <= y0 || a >= y1) { o.push(a, b, m); continue; }
    if (a < y0) o.push(a, y0, m);
    if (b > y1) o.push(y1, b, m);
  }
  if (mat !== null) o.push(y0, y1, mat);
  // ordena por y0
  const t = []; for (let k = 0; k < o.length; k += 3) t.push([o[k], o[k + 1], o[k + 2]]);
  t.sort((p, q) => p[0] - q[0]);
  SP[j * NG + i] = t.flat(); VER[j * NG + i]++;
}
// retângulo em metros (x0,z0)-(x1,z1)
function pinta(x0, z0, x1, z1, y0, y1, mat) {
  const a = ci(Math.min(x0, x1) + 1e-4), b = ci(Math.max(x0, x1) - 1e-4), c = ci(Math.min(z0, z1) + 1e-4), d = ci(Math.max(z0, z1) - 1e-4);
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) pintaCel(i, j, y0, y1, mat);
}
const escava = (x0, z0, x1, z1, y0, y1) => pinta(x0, z0, x1, z1, y0, y1, null);
const pintaG = (...a) => pinta(...a);

function solido(i, j, y0, y1) {
  if (i < 0 || j < 0 || i >= NG || j >= NG) return true;
  const s = SP[j * NG + i];
  for (let k = 0; k < s.length; k += 3) if (s[k] < y1 && s[k + 1] > y0) return true;
  return false;
}
function chaoCel(i, j, y) { // topo mais alto <= y+PASSO
  if (i < 0 || j < 0 || i >= NG || j >= NG) return -9;
  const s = SP[j * NG + i]; let f = -9;
  for (let k = 0; k < s.length; k += 3) { const t = s[k + 1]; if (t <= y + PASSO && t > f) f = t; }
  return f;
}
const chao = (x, z, y) => chaoCel(ci(x), ci(z), y);
function livre(x, z, y, r = RAIO) {
  const a = y + PASSO, b = y + ALT_CORPO;
  return !solido(ci(x - r), ci(z - r), a, b) && !solido(ci(x + r), ci(z - r), a, b) &&
    !solido(ci(x - r), ci(z + r), a, b) && !solido(ci(x + r), ci(z + r), a, b);
}
// linha de visão 3D (amostragem a cada 0,25 m)
function visao(ax, ay, az, bx, by, bz) {
  const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / 0.25);
  for (let k = 1; k < n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
    if (solido(ci(x), ci(z), y - 0.01, y + 0.01)) return false;
  }
  return true;
}
// superfícies caminháveis de uma célula (topos com 1,75 m livres acima)
function superficies(i, j) {
  const s = SP[j * NG + i], o = [];
  for (let k = 0; k < s.length; k += 3) {
    const t = s[k + 1], prox = k + 3 < s.length ? s[k + 3] : 99;
    if (prox - t >= 1.75 && t > -2.95) o.push(t);
  }
  return o;
}

