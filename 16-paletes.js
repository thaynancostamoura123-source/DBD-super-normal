// =====================================================================
// PALETES — malha 3D do modelo "Pallet Dead By Daylight" (madeira pintada,
// cordas, ferragens). Dados em <script id="pp-dados"> e <script id="pp-tex0..6">;
// sem WebGL/dados, volta às caixas.
// =====================================================================
const PP = {
  id: 'pp',
  META: {"nv": 7032, "vLen": 225024, "g": [[0, 144], [144, 636], [780, 504], [1284, 744], [2028, 18468], [20496, 672], [21168, 11880]], "esp": 0.36, "larg": 1.44},
  pronto: false, lista: [], tex: [],
  inicia(gl) {
    try {
      const el = document.getElementById(this.id + '-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length), M = this.META;
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, u8.buffer.slice(0, M.vLen), gl.STATIC_DRAW);
      this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u8.buffer.slice(M.vLen), gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_AR)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_AR));
      ['p', 'n', 'u'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'tx', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'bri']) this.u[n] = gl.getUniformLocation(pr, n);
      M.g.forEach((_, i) => {
        const tex = this.tex[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([110, 76, 46, 255]));
        const img = new Image();
        img.onload = () => {
          gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        };
        img.src = 'data:image/jpeg;base64,' + document.getElementById(this.id + '-tex' + i).textContent.trim();
      });
      this.pronto = true;
    } catch (e) { console.warn('Palete 3D indisponível, usando caixas', e); }
  },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.bri, 1.8);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.tx, 0);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, FL, false, 32, 0); gl.vertexAttribPointer(1, 3, FL, false, 32, 12); gl.vertexAttribPointer(2, 2, FL, false, 32, 24);
    const lim = amb.fogR[1] + 3, perto = this.lista.filter(m => Math.hypot(m[12] - cam.eye[0], m[14] - cam.eye[2]) <= lim);
    this.META.g.forEach(([ini, n], i) => {
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      for (const m of perto) { gl.uniformMatrix4fv(u.M, false, m); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, ini * 2); }
    });
    for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};
// FIM PALETES

// GANCHOS — malha 3D do modelo "Celtic Hook"; usa o mesmo carregador dos paletes.
// Dados em <script id="hk-dados"> e <script id="hk-tex0..1">; sem eles, volta às caixas.
const HK = Object.assign({}, PP, { id: 'hk', META: {"nv": 17362, "vLen": 555584, "g": [[0, 59610], [59610, 7932]]}, pronto: false, lista: [], tex: [] });

// ---------------------------------------------------------- bonecos
function desenhaAtor(L, x, a, t, sv, cores) {
  const ch = a.ch, k = a.k, S = k ? (ch.esc || 1.22) : 1;
  const C = cores || (k ? { pele: hex(0x5a4a44), cabelo: hex(0x1a1414), camisa: hex(ch.cor), calca: hex(0x1a1716), mascara: hex(ch.mascara), olho: hex(ch.olho) } :
    { pele: hex(ch.pele), cabelo: hex(ch.cabelo), camisa: hex(ch.camisa), calca: hex(ch.calca), extra: ch.extra ? hex(ch.extra) : null });
  const em = cores ? 1 : 0;
  const ac = a.acao ? a.acao.tipo : null, ft = a.acao ? a.acao.t : 0;
  let quad = 0.92, incl = 0, pL = 0, pR = 0, bL = 0, bR = 0, abL = 0, abR = 0, yR = 0, cab = 0, deitado = 0, yOff = 0, carga = 0;
  const amp = Math.min(1, a.sp / 4) * (a.sp > 3 ? 0.75 : 0.5), ph = a.fase * 2.1;
  pL = Math.sin(ph) * amp; pR = -pL; bL = -pL * 0.8; bR = pL * 0.8;
  if (!k && a.st === E.FER) { incl = 0.28; bL = -0.9; abL = 0.5; pL *= 0.7; }
  if (!k && a.in && a.in.agacha && a.st < 2) { yOff = -0.32; pL = pL * 0.6 - 0.9; pR = pR * 0.6 - 0.9; incl += 0.45; }
  if (ac === 'consertar' || ac === 'curar' || ac === 'levantar') { yOff = -0.42; pL = -1.4; pR = 0.2; incl = 0.35; bL = -1.1 + Math.sin(t * 9) * 0.15; bR = -1.1 + Math.cos(t * 8) * 0.15; }
  if (ac === 'portao') { bR = -1.5 + Math.sin(t * 6) * 0.1; bL = -0.3; }
  if (ac === 'pular') { const f = clamp(ft / a.acao.dur, 0, 1); incl = 0.7 * Math.sin(f * Math.PI); pL = pR = -1.1 * Math.sin(f * Math.PI); bL = bR = -1.6 * Math.sin(f * Math.PI); }
  if (ac === 'derrubar') { bL = bR = -1.4 + ft * 2; incl = 0.3; }
  if (ac === 'resgatar') { bL = bR = -2.2; }
  if (ac === 'esconder' || ac === 'sair') { bL = bR = -0.8; }
  if (a.st === E.CAIDO || a.recup > 0) { deitado = a.st === E.CAIDO ? 1 : clamp(a.recup / 0.8, 0, 1); bL = -2.6 + Math.sin(ph * 0.8) * 0.5; bR = -2.6 - Math.sin(ph * 0.8) * 0.5; pL = Math.sin(ph * 0.8) * 0.2; pR = -pL; }
  if (k) {
    if (ac === 'atacar') bR = a.acao.fase === 0 ? -2.7 : -2.7 + Math.min(3.4, (ft - (a.acao.t1 || 0)) * 14);
    else if (a.lento > 0 && a.cd > 1.6) bR = 0.3;
    if (ac === 'quebrar' || ac === 'chutar') { pR = -1.1 * Math.abs(Math.sin(ft * 4)); bL = bR = -0.5; }
    if (ac === 'pegar' || ac === 'abrirArm') { incl = Math.sin(clamp(ft / 1.1, 0, 1) * Math.PI) * 0.9; bL = bR = -1.3; }
    if (ac === 'pendurar') { bL = bR = -2.4; }
    if (ac === 'atordoado' || a.atord > 0) { bL = bR = -2.6; abL = 0.5; abR = -0.5; cab = 0.4; incl = Math.sin(t * 5) * 0.15; }
    if (a.carregando) bL = -2.9;
    if (ac === 'pular') { incl = 0.5; }
    if (ch.id === 'cacadora') {
      if (ac === 'atacar') { const f = a.acao.fase === 0 ? 0 : suave(0, 0.2, ft - (a.acao.t1 || 0)); bR = -1.5; yR = 1.3 - 2.2 * f; bL = -0.2; incl = 0.05 + 0.15 * f; }
      if (a.mira) { const pt = (a.in && a.in.pitch) || 0; bL = bR = -1.5 - pt; abL = abR = 0.12; incl = 0; }
      const p = recargaBesta(a);
      if (p !== null && !a.acao && !(a.atord > 0)) {
        carga = suave(0, 0.18, p) * (1 - suave(0.86, 1, p));
        // braço esquerdo: alcança a corda, puxa, desce à aljava, volta com o virote
        const aljava = suave(0.48, 0.57, p) - suave(0.62, 0.76, p);
        const braco = -1.05 + 0.35 * suave(0.24, 0.44, p) * (1 - suave(0.62, 0.76, p)) + 0.6 * aljava;
        bL += (braco - bL) * carga; bR += (-0.62 - bR) * carga; incl += 0.16 * carga;
        abL += (-0.42 + 0.5 * aljava - abL) * carga; abR += (-0.5 - abR) * carga; // mãos se juntam na frente do corpo
      }
    }
  }
  // corrida dos assassinos: passada larga, joelho e cotovelo dobrando, tronco inclinado, quique e giro dos ombros
  let jL = 0, jR = 0, cL = 0, cR = 0, giro = 0, ginga = 0;
  // sobreviventes: andar, correr e agachar (RM multiplica braços por 0.55 e pernas por 0.45: KA e KP compensam)
  const KA = 1 / 0.55, KP = 1 / 0.45;
  if (!k && !ac && a.st < 2 && !deitado) {
    const m = clamp(a.sp / 1.2, 0, 1), r = clamp((a.sp - 2.4) / 1.4, 0, 1), f = a.fase * 1.5, sn = Math.sin(f), cs = Math.cos(f);
    const agacha = a.in && a.in.agacha, fer = a.st === E.FER;
    const passo = m * (0.45 + 0.33 * r) * (agacha ? 0.7 : 1) * (fer ? 0.8 : 1);
    pL = sn * passo; pR = -pL;
    jL = m * (0.08 + (0.7 + 1.0 * r) * Math.max(0, -cs)); jR = m * (0.08 + (0.7 + 1.0 * r) * Math.max(0, cs));
    const braco = m * (0.42 + 0.55 * r);
    bL = -sn * braco; bR = sn * braco;
    cL = -(0.12 + m * (0.2 + 1.1 * r)); cR = cL; cL -= m * 0.25 * Math.max(0, sn); cR -= m * 0.25 * Math.max(0, -sn);
    incl = m * (0.05 + 0.22 * r); abL = abR = 0.06;
    yOff = m * (0.03 + 0.045 * r) * (Math.abs(cs) - 0.6);
    giro = 0.07 * sn * m; ginga = (0.025 + (fer ? 0.05 : 0)) * cs * m;
    if (agacha) { yOff += -0.34; pL -= 0.75; pR -= 0.75; jL += 1.25; jR += 1.25; incl += 0.45; bL -= 0.35; bR -= 0.35; cL = cR = -0.9; }
    if (fer) { incl += 0.22; bL = -0.55; cL = -1.5; abL = 0.15; } // mão no ferimento
    pL *= KP; pR *= KP; bL *= KA; bR *= KA;
  }
  // pular janela / palete: apoia as mãos, recolhe as pernas (uma de cada vez) e amortece a queda
  if (!k && ac === 'pular') {
    const f = clamp(ft / a.acao.dur, 0, 1), rap = a.acao.rap || a.acao.dur < 0.8;
    const apoio = suave(0, 0.2, f) * (1 - suave(0.5, 0.75, f)), v1 = suave(0.12, 0.4, f) * (1 - suave(0.62, 0.88, f)), v2 = suave(0.3, 0.55, f) * (1 - suave(0.72, 0.95, f)), queda = suave(0.7, 0.86, f) * (1 - suave(0.86, 1, f));
    incl = (rap ? 0.95 : 0.6) * Math.sin(Math.min(1, f * 1.15) * Math.PI) + 0.3 * queda;
    pR = (-1.4 * v1 - 0.45 * queda) * KP; pL = ((rap ? 0.55 : -1.25) * v2 - 0.45 * queda) * KP;
    jR = 1.7 * v1 + 0.9 * queda; jL = (rap ? 1.5 : 1.9) * v2 + 0.9 * queda;
    bL = bR = (-1.05 * apoio + 0.5 * suave(0.55, 0.8, f) * (1 - suave(0.85, 1, f))) * KA;
    cL = cR = -0.25 - 0.5 * suave(0.35, 0.55, f) * (1 - suave(0.8, 1, f)); abL = abR = 0.1 + 0.3 * queda;
    ginga = (rap ? 0.05 : 0.18) * v2; yOff = -0.14 * queda;
  }
  if (k) {
    const c = clamp((a.sp - 0.8) / 2.8, 0, 1), f = a.fase * 1.5, sn = Math.sin(f), cs = Math.cos(f);
    if (c > 0 && (!ac || ac === 'atacar') && !(a.atord > 0)) {
      pL = sn * (0.55 + 0.7 * c); pR = -pL;
      jL = c * (0.2 + 1.5 * Math.max(0, -cs)); jR = c * (0.2 + 1.5 * Math.max(0, cs)); // dobra na perna que vem para a frente
      yOff += c * (0.075 * Math.abs(cs) - 0.04); giro = 0.09 * sn * c; ginga = 0.035 * cs * c;
      if (!ac && !a.mira && !a.carregando && !carga && !(a.lento > 0 && a.cd > 1.6)) {
        const besta = ch.id === 'cacadora'; // o braço da besta balança menos
        incl += 0.26 * c;
        bL += ((besta ? -0.25 - 0.25 * sn : -0.95 * sn) - bL) * c; bR += (0.95 * sn - 0.15 - bR) * c;
        cL = -c * (besta ? 0.55 : 1.0 + 0.3 * sn); cR = -c * (1.0 - 0.3 * sn);
        abL = 0.1 * c; abR = 0.1 * c;
      }
    }
  }
  x.reset().t(a.x, a.y + yOff, a.z).ry(a.yaw + giro);
  if (ginga) x.rz(ginga);
  if (deitado) { x.t(0, 0.18 * deitado, -0.85 * deitado).rx(Math.PI / 2 * deitado); }
  if (a.queda > 0) x.rz(Math.sin(t * 20) * 0.1);
  x.s(S, S, S);
  if (k && ch.modelo === 'ghostface' && !cores && GF.pronto) { GF.poe(x, { jL, jR, cL, cR, incl, pL, pR, bL, bR, abL, abR }); return; }
  if (k && ch.modelo === 'cacadora' && !cores && CA.pronto) { CA.poe(x, { jL, jR, cL, cR, incl, pL, pR, bL, bR, abL, abR, yR, mira: a.mira, pit: (a.in && a.in.pitch) || 0, carga, ossos: ossosDaBesta(a) }); return; }
  if (!k && !cores && ch.modelo === 'rain' && RN.pronto) { RN.poe(x, { jL, jR, cL, cR, incl, pL, pR, bL, bR, abL, abR }, hex(ch.camisa || ch.faixa)); return; }
  if (!k && !cores && RM.pronto) { RM.poe(x, { jL, jR, cL, cR, incl, pL, pR, bL, bR, abL, abR }, hex(ch.faixa || ch.camisa)); return; }
  const P = (c, cx, cy, cz, hx, hy, hz, e = 0) => L.caixa(x.m, cx, cy, cz, hx, hy, hz, c, e + em * 0.6);
  // pernas
  for (const [sx, ang] of [[-0.11, pL], [0.11, pR]]) {
    x.push().t(sx, quad, 0).rx(ang);
    P(C.calca, 0, -0.43, 0, 0.085, 0.45, 0.1); P(k ? hex(0x111111) : hex(0x222222), 0, -0.86, 0.05, 0.09, 0.05, 0.14);
    x.pop();
  }
  // tronco
  x.push().t(0, quad, 0).rx(incl);
  P(C.camisa, 0, 0.3, 0, k ? 0.3 : 0.22, 0.32, k ? 0.18 : 0.13);
  if (k) P(hex(0x101218), 0, -0.05, 0.12, 0.28, 0.45, 0.06); // avental / sobretudo
  // cabeça
  x.push().t(0, 0.62, 0).rx(cab);
  P(C.pele, 0, 0.14, 0, 0.12, 0.14, 0.125);
  if (k) {
    P(C.mascara, 0, 0.14, 0.04, 0.135, 0.155, 0.11);
    P(C.olho, -0.05, 0.17, 0.15, 0.03, 0.015, 0.01, 1.2); P(C.olho, 0.05, 0.17, 0.15, 0.03, 0.015, 0.01, 1.2);
    P(hex(0x0c0c10), 0, 0.27, -0.02, 0.17, 0.06, 0.17);
  } else {
    const st = ch.estilo;
    P(C.cabelo, 0, 0.25, -0.01, 0.13, 0.05, 0.135);
    if (st === 'coque') P(C.cabelo, 0, 0.24, -0.15, 0.06, 0.06, 0.05);
    if (st === 'longo') P(C.cabelo, 0, 0.05, -0.1, 0.13, 0.18, 0.05);
    if (st === 'bone') { P(C.extra, 0, 0.28, 0, 0.135, 0.04, 0.135); P(C.extra, 0, 0.26, 0.16, 0.12, 0.015, 0.06); }
    if (st === 'capacete') P(C.extra, 0, 0.29, 0, 0.15, 0.06, 0.15);
    if (st === 'capuz') { P(C.camisa, 0, 0.18, -0.06, 0.145, 0.17, 0.1); }
    P(hex(0x111111), -0.045, 0.16, 0.126, 0.018, 0.018, 0.005); P(hex(0x111111), 0.045, 0.16, 0.126, 0.018, 0.018, 0.005);
  }
  x.pop();
  // braços
  const ombro = k ? 0.38 : 0.29;
  for (const [sx, ang, ab, lado] of [[-ombro, bL, abL, 0], [ombro, bR, abR, 1]]) {
    x.push().t(sx, 0.55, 0).rx(ang).rz(ab * (lado ? 1 : -1));
    P(C.camisa, 0, -0.27, 0, 0.065, 0.3, 0.07); P(C.pele, 0, -0.6, 0, 0.05, 0.05, 0.05);
    if (k && lado === 1) { // arma
      { P(hex(0x3a3a3a), 0, -0.62, 0.1, 0.02, 0.02, 0.1); P(hex(0x9a9a9a), 0, -0.62, 0.5, 0.012, 0.06, 0.32, 0.08); }
    }
    if (k && lado === 0 && ch.id === 'sentinela') P(hex(0xff2020), 0, -0.72, 0.05, 0.06, 0.09, 0.06, 1.4);
    x.pop();
  }
  x.pop();
}

