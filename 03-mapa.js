// =====================================================================
// 2. MAPA — "Distrito Industrial — Setor 09"
//    Fábrica central de 2 andares, galpão, bairro residencial, ferro-velho,
//    túneis subterrâneos, subestação elétrica, becos e ruas interligadas.
// =====================================================================
const MAT = [
  [0x3b, 0x35, 0x27], [0x26, 0x29, 0x2b], [0x6a, 0x69, 0x64], [0x6b, 0x3a, 0x2c], [0x6b, 0x4a, 0x30], // 0 terra 1 asfalto 2 concreto 3 tijolo 4 ferrugem
  [0x7b, 0x5b, 0x36], [0x26, 0x32, 0x1f], [0x4b, 0x54, 0x58], [0x44, 0x46, 0x49], [0x77, 0x70, 0x5f], // 5 madeira 6 grama 7 chapa 8 conc.escuro 9 reboco
  [0x4c, 0x48, 0x40], [0x4d, 0x4a, 0x44], [0x2f, 0x4a, 0x5c], [0x6a, 0x2a, 0x24], [0x3a, 0x52, 0x36], // 10 cascalho 11 piso 12-14 contêineres
  [0x5a, 0x3e, 0x2c], [0x6d, 0x6e, 0x68], [0x4f, 0x3b, 0x26], [0x3e, 0x4a, 0x44], [0x85, 0x83, 0x7b], // 15 sucata 16 cerca 17 madeira esc. 18 transformador 19 conc.claro
  [0x2e, 0x30, 0x31]].map(c => c.map(v => v / 255)); // 20 muro perímetro

function construirMapa() {
  gradeNova(0);
  // o mapa é desenhado nas medidas originais e ampliado aqui (só na horizontal; alturas não mudam)
  const pinta = (x0, z0, x1, z1, y0, y1, m) => pintaG(x0 * ESC, z0 * ESC, x1 * ESC, z1 * ESC, y0, y1, m);
  const escava = (x0, z0, x1, z1, y0, y1) => pinta(x0, z0, x1, z1, y0, y1, null);
  const O = { janelas: [], paletes: [], ganchos: [], armarios: [], geradores: [], portoes: [], luzes: [], deco: [], cand: [], spawnS: [], spawnK: [], fixa: [], ocultos: [] };
  // objetos com modelo próprio: medidas reais (não são esticados por ESC)
  const oculta = (x0, z0, x1, z1, y0, y1) => O.ocultos.push([x0, z0, x1, z1, y0, y1]);
  const F = (x0, y0, z0, x1, y1, z1, c, e = 0) => O.fixa.push({ t: 'b', x0, y0, z0, x1, y1, z1, c, e });
  const FC = (x, y0, z, r, h, c, e = 0) => O.fixa.push({ t: 'c', x, y0, z, r, h, c, e });
  const linha = v => Math.round(v / CEL) * CEL; // alinha à grade
  const chaoM = (x0, z0, x1, z1, m) => pinta(x0, z0, x1, z1, -3, 0, m);
  const par = (x0, z0, x1, z1, y1, m, y0 = -3) => pinta(x0, z0, x1, z1, y0, y1, m);
  const D = (x0, y0, z0, x1, y1, z1, c, e = 0) => O.deco.push({ t: 'b', x0, y0, z0, x1, y1, z1, c, e });
  const DC = (x, y0, z, r, h, c, e = 0, ax = 'y') => O.deco.push({ t: 'c', x, y0, z, r, h, c, e, ax });
  const luz = (x, y, z, c, r, fl = 0) => O.luzes.push({ x, y, z, c, r, fl, base: c.slice() });
  function janela(x0, z0, x1, z1, y) {
    escava(x0, z0, x1, z1, y + 0.9, y + 2.1);
    const lx = x1 - x0 > z1 - z0;
    O.janelas.push({ id: O.janelas.length, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, nx: lx ? 0 : 1, nz: lx ? 1 : 0, w: Math.max(x1 - x0, z1 - z0), bloq: 0, usos: [] });
  }
  function palete(x0, z0, x1, z1, y) {
    const lx = x1 - x0 > z1 - z0;
    O.paletes.push({ id: O.paletes.length, x0, z0, x1, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, nx: lx ? 0 : 1, nz: lx ? 1 : 0, st: 0, t: 0 });
  }
  function gancho(x, z, y = 0, dx = 1, dz = 0) {
    const px = cw(ci(x * ESC)), pz = cw(ci(z * ESC));
    pintaG(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, y, y < 0 ? -0.3 : y + 3.1, 4); // no túnel não atravessa o teto
    O.ganchos.push({ id: O.ganchos.length, x: px / ESC, z: pz / ESC, y, dx, dz, hx: (px + dx * 0.62) / ESC, hz: (pz + dz * 0.62) / ESC, ocup: null });
  }
  function armario(x0, z0, x1, z1, y, dx, dz) {
    // 1,0 m de largura x 0,5 m de fundo, com as costas rentes à parede
    const d = dx || dz, cx = (x0 + x1) / 2 * ESC, cz = (z0 + z1) / 2 * ESC;
    const lado = linha(dx ? cz : cx);
    let fundo = linha((dx ? cx : cz) - d * 0.375);
    const parede = v => [-0.25, 0.25].some(o => dx ? solido(ci(v), ci(lado + o), y + 1, y + 1.2) : solido(ci(lado + o), ci(v), y + 1, y + 1.2));
    for (let k = 0; k < 3 && parede(fundo + d * 0.25); k++) fundo += d * 0.5;
    for (let k = 0; k < 2 && !parede(fundo - d * 0.25); k++) fundo -= d * 0.5;
    if (!parede(fundo - d * 0.25)) fundo = linha((dx ? cx : cz) - d * 0.375);
    const a = Math.min(fundo, fundo + d * 0.5), x = dx ? a + 0.25 : lado, z = dx ? lado : a + 0.25;
    pintaG(x - (dx ? 0.25 : 0.5), z - (dx ? 0.5 : 0.25), x + (dx ? 0.25 : 0.5), z + (dx ? 0.5 : 0.25), y, y + 2.1, 16);
    O.armarios.push({ id: O.armarios.length, x: x / ESC, z: z / ESC, y, dx, dz, fx: (x + dx * 0.7) / ESC, fz: (z + dz * 0.7) / ESC, ocup: null, porta: 0 });
  }
  const gerador = (x, z, y = 0, nome = '') => O.cand.push({ x, z, y, nome });
  function poste(x, z, dx, dz, cor = [1, 0.75, 0.45], fl = 0) {
    const px = cw(ci(x * ESC)), pz = cw(ci(z * ESC)), lx = px + dx * 1.5, lz = pz + dz * 1.5;
    pintaG(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 0, 4.8, 16); oculta(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 0, 4.8);
    FC(px, 0, pz, 0.24, 0.35, 0x4c4a46); FC(px, 0.35, pz, 0.12, 4.55, 0x3a3c3e); FC(px, 1.1, pz, 0.14, 0.12, 0x8a7a2a);
    F(Math.min(px, lx) - 0.07, 4.72, Math.min(pz, lz) - 0.07, Math.max(px, lx) + 0.07, 4.86, Math.max(pz, lz) + 0.07, 0x3a3c3e);
    F(lx - 0.32, 4.56, lz - 0.32, lx + 0.32, 4.72, lz + 0.32, 0x2a2c2e); F(lx - 0.22, 4.48, lz - 0.22, lx + 0.22, 4.57, lz + 0.22, 0xffe2a8, 0.95);
    luz(lx / ESC, 4.3, lz / ESC, cor, 13, fl);
  }
  function arvore(x, z) { // árvore seca
    const px = cw(ci(x * ESC)), pz = cw(ci(z * ESC));
    pintaG(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 0, 4.4, 17); oculta(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, 0, 4.4);
    FC(px, 0, pz, 0.3, 0.5, 0x241b12); FC(px, 0.5, pz, 0.21, 2.6, 0x2b2118); FC(px, 3.1, pz, 0.13, 1.5, 0x2b2118); FC(px + 0.04, 4.5, pz, 0.07, 0.9, 0x2b2118);
    for (const [ax, az, y, c] of [[1, 0, 2.5, 1.3], [-1, 0, 3.2, 1.1], [0, 1, 3.7, 0.9], [0, -1, 2.9, 1.2]]) {
      const ex = px + ax * c, ez = pz + az * c;
      F(Math.min(px, ex) - 0.06, y, Math.min(pz, ez) - 0.06, Math.max(px, ex) + 0.06, y + 0.11, Math.max(pz, ez) + 0.06, 0x2b2118);
      F(ex - 0.045, y, ez - 0.045, ex + 0.045, y + 0.7, ez + 0.045, 0x2b2118);
    }
  }
  function carro(x0, z0, x1, z1, c) { // carro abandonado (obstáculo baixo: bloqueia, mas não a visão)
    const lx = x1 - x0 > z1 - z0, cx = (x0 + x1) / 2 * ESC, cz = (z0 + z1) / 2 * ESC;
    const ax = linha(cx - (lx ? 2.25 : 1)), az = linha(cz - (lx ? 1 : 2.25)), bx = ax + (lx ? 4.5 : 2), bz = az + (lx ? 2 : 4.5);
    pintaG(ax, az, bx, bz, 0, 1.0, 15); oculta(ax, az, bx, bz, 0, 1.0);
    // peça em coordenadas do carro: u ao longo (0..4,5), v na largura (0..2)
    const P = (u0, y0, v0, u1, y1, v1, cor, e) => lx ? F(ax + u0, y0, az + v0, ax + u1, y1, az + v1, cor, e) : F(ax + v0, y0, az + u0, ax + v1, y1, az + u1, cor, e);
    P(0.08, 0.32, 0.08, 4.42, 0.95, 1.92, c);                         // carroceria
    P(1.15, 0.95, 0.14, 3.35, 1.45, 1.86, 0x14181c);                  // vidros
    P(1.3, 1.45, 0.14, 3.15, 1.58, 1.86, c);                          // teto
    for (const u of [1.15, 2.2, 3.27]) P(u, 0.95, 0.12, u + 0.08, 1.45, 1.88, c); // colunas
    for (const u of [0.55, 3.25]) for (const v of [0, 1.72]) { P(u, 0, v, u + 0.7, 0.62, v + 0.28, 0x0c0c0d); P(u + 0.22, 0.2, v - 0.01, u + 0.48, 0.44, v + 0.29, 0x6a6c6e); }
    P(0, 0.3, 0.1, 0.1, 0.52, 1.9, 0x222426); P(4.4, 0.3, 0.1, 4.5, 0.52, 1.9, 0x222426); // para-choques
    for (const v of [0.22, 1.45]) { P(0.04, 0.66, v, 0.1, 0.84, v + 0.33, 0xcfc9a8, 0.15); P(4.4, 0.66, v, 4.46, 0.84, v + 0.33, 0x8a1a14, 0.25); }
  }
  function conteiner(x0, z0, x1, z1, m) {
    par(x0, z0, x1, z1, 2.6, m, 0);
    const lx = x1 - x0 > z1 - z0;
    for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 8; if (lx) D(lerp(x0, x1, t) - 0.05, 0.1, z0 - 0.04, lerp(x0, x1, t) + 0.05, 2.5, z1 + 0.04, 0x222222); else D(x0 - 0.04, 0.1, lerp(z0, z1, t) - 0.05, x1 + 0.04, 2.5, lerp(z0, z1, t) + 0.05, 0x222222); }
  }
  function escada(x0, z0, x1, z1, ya, yb, eixo, sentido) { // degraus de ya para yb
    const n = Math.round((eixo === 'x' ? x1 - x0 : z1 - z0) / CEL);
    for (let k = 0; k < n; k++) {
      const h = lerp(ya, yb, (k + 1) / (n + 1)), q = sentido > 0 ? k : n - 1 - k;
      if (eixo === 'x') { escava(x0 + q * CEL, z0, x0 + (q + 1) * CEL, z1, -3, 8); par(x0 + q * CEL, z0, x0 + (q + 1) * CEL, z1, h, 8); }
      else { escava(x0, z0 + q * CEL, x1, z0 + (q + 1) * CEL, -3, 8); par(x0, z0 + q * CEL, x1, z0 + (q + 1) * CEL, h, 8); }
    }
  }
  function cobre(x0, z0, x1, z1, h, m = 2) { // telhado sobre a estrutura, apoiado em pilares nos cantos
    pinta(x0, z0, x1, z1, h, h + 0.2, m);
    for (const [px, pz] of [[x0, z0], [x1 - 0.4, z0], [x0, z1 - 0.4], [x1 - 0.4, z1 - 0.4]]) par(px, pz, px + 0.4, pz + 0.4, h, m, 0);
  }
  // Loop T-L (igual ao desenho enviado): L com janela + T com palete na ponta
  function tileTL(cx, cz, rot, mir, h = 2.8, m = 3) {
    const T = (x, z) => { if (mir) x = -x; for (let r = 0; r < rot; r++) { const t = x; x = -z; z = t; } return [cx + x, cz + z]; };
    const R = (x0, z0, x1, z1) => { const a = T(x0, z0), b = T(x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
    const W = (...r) => { const q = R(...r); par(q[0], q[1], q[2], q[3], h, m); };
    W(-6, -4, 2, -3.5); janela(...R(-2.5, -4, -1, -3.5), 0);   // L (topo) com janela
    W(-6, -3.5, -5.5, 1);                                            // perna do L
    W(-3, -1, -2.5, 4.5); W(-2.5, 1.5, 2.5, 2); W(2.5, 0, 3, 3.5);    // T
    W(4.5, -0.5, 5, 4.5); palete(...R(3, 1.5, 4.5, 2), 0);            // parede + palete na ponta do T
    W(4.5, -5.5, 7.5, -5); W(7, -5, 7.5, -2);                         // "7"
    const q = R(-6, -5.5, 7.5, 4.5); cobre(q[0], q[1], q[2], q[3], h, m);   // cobertura ligando as paredes
  }

  // ---------- CHÃO ----------
  chaoM(-20, -16, 20, 16, 1); chaoM(-7, -48, -1, -16, 1); chaoM(1, 16, 7, 48, 1); chaoM(-46, -31, -7, -27, 1);
  chaoM(-14, -10, 14, 10, 11); chaoM(-44, -12, -24, 10, 2); chaoM(20, -16, 46, 18, 10); chaoM(16, -46, 46, -22, 10);
  chaoM(-46, 18, -10, 46, 2); chaoM(12, 18, 46, 46, 8);
  chaoM(-44, -44, -34, -37, 6); chaoM(-34, -26, -28, -20, 6); chaoM(-20, -46, -12, -36, 6);

  // sinalização das ruas (só visual)
  for (let z = -47; z < -17; z += 3.2) D(-4.08, 0, z, -3.92, 0.02, z + 1.5, 0x8d7c36);
  for (let z = 17; z < 46; z += 3.2) D(3.92, 0, z, 4.08, 0.02, z + 1.5, 0x8d7c36);
  for (let x = -45; x < -9; x += 3.2) D(x, 0, -29.08, x + 1.5, 0.02, -28.92, 0x8d7c36);
  for (const [a, b, c, d] of [[-7.2, -48, -7, -31], [-7.2, -27, -7, -16], [-1, -48, -0.8, -16], [0.8, 16, 1, 48], [7, 16, 7.2, 48], [-46, -31.2, -7, -31], [-46, -27, -7, -26.8]]) D(a, 0, b, c, 0.05, d, 0x77756e);

  // ---------- PERÍMETRO E PORTÕES ----------
  par(-52, -52, 52, -48, 6, 20); par(-52, 48, 52, 52, 6, 20); par(-52, -48, -48, 48, 6, 20); par(48, -48, 52, 48, 6, 20);
  function portao(x0, x1, zPorta, sinal, sx) {
    const zc = sinal < 0 ? -52 : 48;
    escava(x0, zc, x1, zc + 4, 0, 6); chaoM(x0, zc, x1, zc + 4, 1);
    const pz0 = sinal < 0 ? -49 : 48.5;
    par(x0, pz0, x1, pz0 + 0.5, 3.6, 4, 0);
    const g = { id: O.portoes.length, x0, x1, z0: pz0, z1: pz0 + 0.5, x: (x0 + x1) / 2, z: pz0 + 0.25, sx, sz: sinal < 0 ? -47.3 : 47.3, p: 0, aberto: false, sinal, anim: 0 };
    O.portoes.push(g);
    D(x0 - 0.8, 0, pz0 - 0.4, x0, 4.6, pz0 + 0.9, 0x55524c); D(x1, 0, pz0 - 0.4, x1 + 0.8, 4.6, pz0 + 0.9, 0x55524c);
    D(x0 - 0.8, 4.2, pz0 - 0.4, x1 + 0.8, 4.8, pz0 + 0.9, 0x55524c);
    D(sx - 0.35, 0.9, (sinal < 0 ? -48 : 47.8), sx + 0.35, 1.7, (sinal < 0 ? -47.8 : 48), 0x777a7c);
  }
  portao(-6, -2, -49, -1, -7.5); portao(2, 6, 48.5, 1, 7.5);
  luz(-4, 4, -47, [0.9, 0.2, 0.15], 10); luz(4, 4, 47, [0.9, 0.2, 0.15], 10);

  // ---------- FÁBRICA CENTRAL (2 andares) ----------
  par(-14, -10, 14, -9.5, 6.4, 3); par(-14, 9.5, 14, 10, 6.4, 3); par(-14, -9.5, -13.5, 9.5, 6.4, 3); par(13.5, -9.5, 14, 9.5, 6.4, 3);
  pinta(-13.5, -9.5, 3, 9.5, 2.8, 3.0, 2);            // laje do 2º andar
  escava(-4.5, 5, -2.5, 7, 2.8, 3.0);                  // buraco no piso (queda)
  escava(-2, -10, 1, -9.5, 0, 2.6); escava(5, 9.5, 9, 10, 0, 3.2); escava(-14, -1, -13.5, 1.5, 0, 2.6); escava(13.5, -6, 14, -3, 0, 2.6);
  janela(-9.5, -10, -8, -9.5, 0); janela(11, -10, 12.5, -9.5, 0); janela(-8.5, 9.5, -7, 10, 0); janela(13.5, 3.5, 14, 5, 0);
  janela(-14, -5.5, -13.5, -4, 3); janela(-11.5, -10, -10, -9.5, 3); janela(-1.5, 9.5, 0, 10, 3);
  escada(3, -9.5, 10, -7.5, 3.0, 0, 'x', 1);            // escada para o 2º andar
  par(2.5, -7.5, 3, 1.5, 4.0, 2, 3.0);                 // mureta na beira da laje (resto é queda livre)
  // térreo
  par(-6, -9.5, -5.5, -2, 2.8, 3); janela(-6, -6.5, -5.5, -5, 0);
  par(-13.5, 4, -8, 4.5, 2.8, 3); palete(-8, 4, -6.5, 4.5, 0); par(-6.5, 4, -3, 4.5, 2.8, 3);
  for (const z of [-5, 0, 5]) par(-0.5, z, 0, z + 0.5, 2.8, 2);
  par(6, -4, 9, 0, 2.2, 4); par(10.5, -4, 13.5, 0, 2.2, 4); palete(9, -2.5, 10.5, -2, 0);
  par(5, 4, 12, 5, 1.0, 16);
  gancho(11.5, 7.5, 0, -1, 0); armario(-13.5, 6.5, -13, 7.5, 0, 1, 0);
  // 2º andar
  par(-6, -9.5, -5.5, -1, 5.6, 9, 3.0); janela(-6, -6.5, -5.5, -5, 3);
  par(-13.5, 2, -9.5, 2.5, 5.6, 9, 3.0); palete(-9.5, 2, -8, 2.5, 3); par(-8, 2, -5.5, 2.5, 5.6, 9, 3.0);
  par(-12, 6, -10, 8, 4.3, 5, 3.0); par(-8, 7.5, -7, 9.5, 4.0, 5, 3.0);
  armario(0, 9, 1, 9.5, 3, 0, -1);
  gerador(-1, -4, 3, 'Escritório da fábrica');
  for (const z of [-5, 0, 5]) D(-14, 6.2, z - 0.2, 14, 6.5, z + 0.2, 0x3b2f28);
  D(-13.5, 2.8, -9.5, 3, 2.81, 9.5, 0x55534e);
  luz(8, 5.2, 3, [1, 0.6, 0.3], 14, 1); luz(-9, 2.4, 0, [0.7, 0.8, 1], 10, 1); luz(-9, 5.2, -4, [1, 0.7, 0.4], 9, 1); luz(-5, 5.2, 6, [0.8, 0.5, 0.3], 9);
  D(7.8, 5.3, 2.8, 8.2, 6.4, 3.2, 0x222222); D(7.6, 5.2, 2.6, 8.4, 5.35, 3.4, 0xffd9a0, 0.8);

  // ---------- GALPÃO DE ARMAZENAMENTO ----------
  par(-44, -12, -24, -11.5, 5, 7); par(-44, 9.5, -24, 10, 5, 7); par(-44, -11.5, -43.5, 9.5, 5, 7); par(-24.5, -11.5, -24, 9.5, 5, 7);
  escava(-24.5, -3, -24, 1, 0, 4); escava(-36, 9.5, -32, 10, 0, 4); escava(-30, -12, -28.5, -11.5, 0, 2.6);
  janela(-38.5, -12, -37, -11.5, 0); janela(-44, 1.5, -43.5, 3, 0); janela(-24.5, 5.5, -24, 7, 0);
  pinta(-43.5, -11.5, -24.5, 9.5, 4.8, 5.0, 7);
  par(-42, -8.5, -37, -7.5, 3.2, 4); palete(-37, -8, -35.5, -7.5, 0); par(-35.5, -8.5, -28, -7.5, 3.2, 4);
  par(-42, -4.5, -34, -3.5, 3.2, 4); palete(-34, -4, -32.5, -3.5, 0); par(-32.5, -4.5, -27, -3.5, 3.2, 4);
  par(-41, 4, -39, 6, 1.8, 5); par(-30, 3, -28, 5, 2.6, 5); par(-28, -1, -26.5, 0.5, 1.6, 5);
  for (let x = -41.5; x < -27; x += 2.5) { D(x, 1.05, -8.6, x + 0.1, 1.15, -7.4, 0x3a2a1c); D(x, 1.05, -4.6, x + 0.1, 1.15, -3.4, 0x3a2a1c); }
  gerador(-41, 2, 0, 'Galpão'); gancho(-26.5, 7.5, 0, -1, 0);
  armario(-43.5, -6.5, -43, -5.5, 0, 1, 0); armario(-30.5, 9, -29.5, 9.5, 0, 0, -1);
  luz(-34, 4.3, -6, [0.6, 0.75, 1], 12, 1); luz(-30, 4.4, 4, [1, 0.7, 0.4], 11);

  // ---------- BAIRRO RESIDENCIAL ABANDONADO ----------
  function casa(x0, z0, x1, z1, m, aberturas) {
    par(x0, z0, x1, z0 + 0.5, 3, m); par(x0, z1 - 0.5, x1, z1, 3, m); par(x0, z0, x0 + 0.5, z1, 3, m); par(x1 - 0.5, z0, x1, z1, 3, m);
    for (const a of aberturas) a();
    pinta(x0, z0, x1, z1, 3.0, 3.2, 2); // telhado
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.25], [x0, z1 - 0.25, x1, z1], [x0, z0, x0 + 0.25, z1], [x1 - 0.25, z0, x1, z1]]) D(a - 0.06, 3.2, b - 0.06, c + 0.06, 3.42, d + 0.06, 0x2c2a28);
  }
  casa(-43, -44, -35, -36, 9, [() => escava(-40, -36.5, -38.5, -36, 0, 2.4), () => janela(-35.5, -41.5, -35, -40, 0), () => janela(-42, -44, -40.5, -43.5, 0)]);
  par(-39.5, -43.5, -39, -40, 3, 9); armario(-42.5, -39, -42, -38, 0, 1, 0);
  casa(-31, -44, -23, -36, 3, [() => escava(-28, -36.5, -26.5, -36, 0, 2.4), () => janela(-31, -41.5, -30.5, -40, 0), () => janela(-25, -36.5, -23.5, -36, 0),
  () => { escava(-26, -44, -24.5, -43.5, 0, 3); palete(-26, -44, -24.5, -43.5, 0); }]);
  casa(-42, -26, -34, -20, 3, [() => escava(-39, -26, -37.5, -25.5, 0, 2.4), () => janela(-34.5, -23.5, -34, -22, 0)]);
  casa(-28, -26, -20, -20, 9, [() => escava(-25, -26, -23.5, -25.5, 0, 2.4), () => janela(-28, -23.5, -27.5, -22, 0), () => janela(-20.5, -24.5, -20, -23, 0)]);
  armario(-27.5, -22, -27, -21, 0, 1, 0);
  par(-35, -44, -33.5, -43.5, 1.4, 17); palete(-33.5, -44, -32, -43.5, 0); par(-32, -44, -31, -43.5, 1.4, 17);
  par(-34, -20.5, -32, -20, 1.4, 17); palete(-32, -20.5, -30.5, -20, 0); par(-30.5, -20.5, -28, -20, 1.4, 17);
  gerador(-38, -38, 0, 'Quintal do bairro');
  carro(-37, -30, -33, -28.5, 0x4a5a6a); carro(-22, -28.5, -18, -27, 0x6a4a3a);
  gancho(-38, -33.5); gancho(-16, -40, 0, 0, 1); gancho(-44, -23.5, 0, 0, 1);
  for (const [x, z] of [[-19, -44], [-45, -33], [-14, -24], [-36, -46.5]]) arvore(x, z);
  poste(-40, -32, 0, 1, [1, 0.7, 0.4], 1); poste(-28, -26.5, 0, -1); poste(-14, -32, 0, 1, [1, 0.7, 0.4], 1);

  // ---------- FAIXA NORTE (avenida até o portão norte) ----------
  tileTL(7, -31, 0, 0);
  carro(-6, -40, -4, -36, 0x5d5b4a); carro(-4.5, -24, -2.5, -20, 0x3d4d5a);
  par(-11.5, -46, -11, -40, 2.6, 3); janela(-11.5, -43.5, -11, -42, 0); par(-11, -40.5, -9, -40, 2.6, 3); cobre(-11.5, -46, -8.5, -40, 2.6, 3);
  gancho(10, -21); poste(-7.5, -44, 1, 0); poste(-0.5, -22, -1, 0, [0.9, 0.8, 0.6], 1);

  // ---------- SUBESTAÇÃO ELÉTRICA ----------
  par(20, -42, 42, -41.5, 2.6, 16); par(20, -26.5, 42, -26, 2.6, 16); par(20, -41.5, 20.5, -26.5, 2.6, 16); par(41.5, -41.5, 42, -26.5, 2.6, 16);
  escava(20, -35, 20.5, -33, 0, 3); escava(29, -26.5, 31, -26, 0, 3); escava(35, -42, 37, -41.5, 0, 3); escava(41.5, -31, 42, -29, 0, 3);
  par(22.5, -39.5, 25.5, -36.5, 2.6, 18); par(27, -39.5, 30, -36.5, 2.6, 18); palete(25.5, -38.5, 27, -38, 0);
  par(22.5, -31, 25.5, -28, 2.6, 18); par(27, -31, 30, -28, 2.6, 18); palete(25.5, -30, 27, -29.5, 0);
  for (const [x, z] of [[24, -38], [28.5, -38], [24, -29.5], [28.5, -29.5]]) { for (let k = -1; k <= 1; k++) D(x + k * 0.9 - 0.1, 2.6, z - 0.1, x + k * 0.9 + 0.1, 3.6, z + 0.1, 0x8a7d6a); D(x - 1.6, 0.4, z - 1.2, x - 1.5, 2.2, z + 1.2, 0x2a332e); }
  casa(34, -38, 40, -32, 2, [() => janela(36.5, -38, 38, -37.5, 0), () => { escava(36, -32.5, 37.5, -32, 0, 2.4); palete(36, -32.5, 37.5, -32, 0); }, () => escava(34, -36, 34.5, -34.5, 0, 2.4)]);
  armario(39, -35.5, 39.5, -34.5, 0, -1, 0);
  gerador(25.5, -34.5, 0, 'Subestação');
  gancho(18, -30, 0, 0, 1); gancho(31, -24);
  for (const [x, z] of [[17, -44], [44, -24], [44, -44]]) { par(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1, 16); for (const [a, b] of [[-0.5, -0.5], [0.4, -0.5], [-0.5, 0.4], [0.4, 0.4]]) D(x + a, 0, z + b, x + a + 0.1, 12, z + b + 0.1, 0x4a4c4e); for (let y = 2; y < 12; y += 2) D(x - 0.5, y, z - 0.5, x + 0.5, y + 0.1, z + 0.5, 0x4a4c4e); D(x - 0.15, 12, z - 0.15, x + 0.15, 12.3, z + 0.15, 0xff2a2a, 1); luz(x, 12.5, z, [1, 0.1, 0.1], 8, 2); }
  luz(31, 4.5, -34, [0.5, 0.75, 1], 16, 1); D(30.8, 0, -34.2, 31.2, 4.5, -33.8, 0x3a3c3e); D(30.6, 4.4, -34.4, 31.4, 4.6, -33.6, 0xd8ecff, 0.9);

  // ---------- FERRO-VELHO ----------
  par(23, -13, 27.5, -11, 4.2, 15); par(29, -13, 33.5, -11, 2.8, 4); palete(27.5, -12.5, 29, -12, 0);
  par(36, -13, 40, -8, 4.2, 15);
  for (const [x0, z0, x1, z1, h] of [[23, -13, 27.5, -11, 4.2], [29, -13, 33.5, -11, 2.8], [36, -13, 40, -8, 4.2]]) for (let y = 0; y < h - 0.1; y += 1.4) D(x0 - 0.05, y + 1.2, z0 - 0.05, x1 + 0.05, y + 1.3, z1 + 0.05, 0x1e1a16);
  tileTL(33, 4, 1, 0, 3.0, 15);
  par(30.5, -7, 31.5, -5, 1.2, 1); DC(31, 0, -6, 0.9, 1.2, 0x151515); par(41.5, 1.5, 42.5, 2.5, 1.2, 1); DC(42, 0, 2, 0.6, 1.2, 0x151515);
  par(40, -6, 42, -4, 1.5, 4); D(40.6, 1.5, -5.4, 41.4, 14, -4.6, 0x6b5a2a); D(30, 13, -5.3, 42, 13.8, -4.7, 0x6b5a2a); D(31.5, 9, -5.2, 32.5, 10, -4.8, 0x2a2a2a);
  casa(38, 10, 44, 16, 5, [() => janela(40.5, 10, 42, 10.5, 0), () => janela(43.5, 12.5, 44, 14, 0), () => { escava(38, 12, 38.5, 13.5, 0, 2.4); palete(38, 12, 38.5, 13.5, 0); }]);
  armario(39, 15, 40, 15.5, 0, 0, -1);
  gerador(39, 4, 0, 'Ferro-velho');
  gancho(24.5, 6); gancho(44, -10, 0, -1, 0);
  poste(36, -7.5, 0, 1, [1, 0.6, 0.3], 1); poste(26, 13, 1, 0);

  // ---------- FAIXAS DO ANEL VIÁRIO ----------
  par(17.5, -7, 18, 7, 2.8, 3); janela(17.5, -0.5, 18, 1, 0); par(15, -7, 17.5, -6.5, 2.8, 3); par(18, 6.5, 20.5, 7, 2.8, 3); cobre(15, -7, 20.5, 7, 2.8, 3);
  gancho(17, 12);
  conteiner(-21, -8, -18.5, -2, 12); conteiner(-21, -0.5, -18.5, 5.5, 13); palete(-20, -2, -19.5, -0.5, 0);
  gancho(-18, -13.5); gancho(-17, 12, 0, 0, -1);
  carro(10, 12, 14, 13.5, 0x5a2a2a); carro(-12, -14, -8, -12.5, 0x2e3a2e);
  poste(-16.5, -12.5, 1, 0, [1, 0.75, 0.45], 1); poste(16.5, -12.5, -1, 0); poste(16.5, 12.5, -1, 0, [1, 0.7, 0.4], 1); poste(-16.5, 12.5, 1, 0);

  // ---------- ARANDELAS (fachadas e muro; só luz, sem colisão) ----------
  const arandela = (x, z, dx, dz, cor = [1, 0.72, 0.4], y = 3) => {
    const ox = x + dx * 0.15, oz = z + dz * 0.15;
    D(ox - 0.17, y, oz - 0.17, ox + 0.17, y + 0.3, oz + 0.17, 0x2a2c2e);
    D(ox - 0.13, y - 0.14, oz - 0.13, ox + 0.13, y, oz + 0.13, 0xffe2a8, 0.95);
    luz(x + dx * 0.9, y - 0.3, z + dz * 0.9, cor, 10);
  };
  for (const [x, z, dx, dz] of [[-4, -10, 0, -1], [6, -10, 0, -1], [-4, 10, 0, 1], [11, 10, 0, 1], [-14, -3, -1, 0], [14, 1, 1, 0]]) arandela(x, z, dx, dz);
  arandela(-24, -5, 1, 0, [0.75, 0.85, 1]); arandela(-34, 10, 0, 1); arandela(-34, -12, 0, -1, [0.75, 0.85, 1]);
  arandela(-39, -36, 0, 1); arandela(-27, -36, 0, 1); arandela(-24, -20, 0, 1); arandela(39, 28, 0, 1); arandela(13, 25, -1, 0); arandela(13, 40, -1, 0);
  for (const v of [-32, -8, 16, 38]) { arandela(-48, v, 1, 0, [0.8, 0.88, 1], 4); arandela(48, v, -1, 0, [0.8, 0.88, 1], 4); }
  for (const v of [-30, 26]) { arandela(v, -48, 0, 1, [0.8, 0.88, 1], 4); arandela(v, 48, 0, -1, [0.8, 0.88, 1], 4); }

  // ---------- TÚNEIS SUBTERRÂNEOS ----------
  const tunel = (x0, z0, x1, z1) => { escava(x0, z0, x1, z1, -2.6, -0.3); pinta(x0, z0, x1, z1, -3, -2.6, 8); pinta(x0, z0, x1, z1, -0.3, 0, 2); };
  tunel(-42, 26, -16, 29); tunel(-31, 26, -28, 42); tunel(-42, 39, -28, 42); tunel(-28, 35, -24, 38); tunel(-24, 32, -16, 41); tunel(-42, 29, -39, 39);
  escada(-16, 26, -10, 29, -2.6, 0, 'x', 1); escada(-31, 20, -28, 26, -2.6, 0, 'z', -1); escada(-16, 35, -10, 38, -2.6, 0, 'x', 1);
  escava(-20, 32, -16, 41, -0.3, 0); escava(-37, 26, -35, 29, -0.3, 0); escava(-36, 39, -34, 42, -0.3, 0);
  par(-26, 26, -25, 27.5, 0, 8); palete(-25.5, 27.5, -25, 29, -2.6);
  par(-38, 39, -37, 40.5, 0, 8); palete(-37.5, 40.5, -37, 42, -2.6);
  par(-42, 33, -40.5, 34, 0, 8); palete(-40.5, 33.5, -39, 34, -2.6);
  par(-31, 33, -28, 33.5, 0, 8); janela(-30.5, 33, -29, 33.5, -2.6);
  gerador(-22.5, 38, -2.6, 'Túneis');
  gancho(-17.5, 33.5, -2.6, -1, 0); armario(-24, 39, -23.5, 40, -2.6, 1, 0);
  for (const [x0, z0, x1, z1] of [[-42, 26, -16, 26.3], [-42, 28.7, -16, 29], [-31, 29, -30.7, 42]]) D(x0, -1.2, z0, x1, -0.95, z1, 0x4a3a2a);
  for (const [x, y, z, f] of [[-33, -0.8, 27.5, 1], [-29.5, -0.8, 37, 0], [-36, -0.8, 40.5, 1], [-40.5, -0.8, 31, 0], [-22, -0.8, 34, 1], [-14, -0.8, 27.5, 0], [-14, -0.8, 36.5, 1]]) { luz(x, y, z, [1, 0.55, 0.2], 8, f); D(x - 0.2, y + 0.2, z - 0.2, x + 0.2, y + 0.45, z + 0.2, 0xffb070, 0.9); }
  conteiner(-42, 21, -36.5, 23.5, 14); conteiner(-35, 21, -32, 23.5, 12); palete(-36.5, 22, -35, 22.5, 0);
  conteiner(-22, 22, -16, 24.5, 13);
  gancho(-36, 33.5); poste(-20.5, 30, 1, 0, [0.9, 0.8, 0.6], 1); poste(-44, 36, 1, 0);
  D(-37, -0.05, 25.9, -35, 0.05, 26, 0x222222); D(-36, -0.05, 38.9, -34, 0.05, 39, 0x222222);

  // ---------- FAIXA SUL ----------
  tileTL(-2, 31, 1, 1, 2.8, 9);
  carro(4, 40, 6, 44, 0x4b4b5a); carro(1.5, 20, 3.5, 24, 0x5a4a3a);
  gancho(9, 24); gancho(-5, 44, 0, 1, 0);
  poste(0.5, 38, 1, 0, [1, 0.7, 0.4], 1); poste(7.5, 26, -1, 0);

  // ---------- BECOS ----------
  par(13, 20, 21, 30, 6, 3); par(22.5, 20, 31, 28, 6, 19); palete(21, 24, 22.5, 24.5, 0);
  casa(34, 20, 44, 28, 3, [() => janela(34, 23.5, 34.5, 25, 0), () => janela(38.5, 27.5, 40, 28, 0), () => escava(41, 27.5, 42.5, 28, 0, 2.4)]);
  pinta(34.5, 20.5, 43.5, 27.5, 2.9, 3.1, 2);
  armario(36, 20.5, 37, 21, 0, 0, 1); armario(40, 20.5, 41, 21, 0, 0, 1);
  par(13, 34, 20, 46, 6, 19); par(37, 38, 46, 46, 6, 3);
  par(23, 31, 25, 32.5, 1.4, 18); par(32, 43, 34, 44.5, 1.4, 18);
  par(24, 41, 31, 41.5, 2.6, 3); janela(27, 41, 28.5, 41.5, 0); cobre(24, 41, 31, 44.5, 2.6, 3);
  gerador(22, 40.5, 0, 'Pátio dos becos');
  gancho(16.5, 32); gancho(41, 33, 0, 0, 1);
  for (const [x, z] of [[20.9, 26], [20.9, 38]]) for (let y = 2; y < 6; y += 1.8) D(x, y, z - 1.5, x + 0.8, y + 0.08, z + 1.5, 0x2a2c2e);
  for (const [x, y, z, f] of [[22, 3.5, 25, 1], [32.5, 3.5, 24, 0], [28, 3.5, 32, 1], [40, 3.5, 36, 0]]) { luz(x, y, z, [1, 0.65, 0.35], 9, f); }

  O.spawnS = [[-9, -26], [-9.5, -33], [24, -19], [26, -17], [-30, 14], [-27, 15], [10, 30], [11, 34], [30, 8], [28, 13]];
  O.spawnK = [[8, 7], [-34, 0], [30, -34], [-30, -32], [28, 37], [-22, 30]];
  // amplia as posições dos objetos do mapa na mesma escala
  const E2 = (o, ...k) => { for (const c of k) if (o[c] !== undefined) o[c] *= ESC; };
  O.janelas.forEach(o => E2(o, 'x', 'z', 'w')); O.paletes.forEach(o => E2(o, 'x0', 'z0', 'x1', 'z1', 'x', 'z'));
  O.ganchos.forEach(o => E2(o, 'x', 'z', 'hx', 'hz')); O.armarios.forEach(o => E2(o, 'x', 'z', 'fx', 'fz'));
  O.cand.forEach(o => E2(o, 'x', 'z')); O.portoes.forEach(o => E2(o, 'x0', 'x1', 'z0', 'z1', 'x', 'z', 'sx', 'sz'));
  O.luzes.forEach(o => E2(o, 'x', 'z', 'r')); O.deco.forEach(o => o.t === 'b' ? E2(o, 'x0', 'z0', 'x1', 'z1') : E2(o, 'x', 'z', 'r'));
  O.deco.push(...O.fixa);
  O.spawnS = O.spawnS.map(([x, z]) => [x * ESC, z * ESC]); O.spawnK = O.spawnK.map(([x, z]) => [x * ESC, z * ESC]);
  return O;
}

