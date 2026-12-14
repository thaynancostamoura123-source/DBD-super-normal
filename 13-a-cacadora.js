// =====================================================================
// A CAÇADORA — mesma técnica do Ghostface: malha com textura, 5 "ossos"
// calculados e pesos nos vértices. A besta é uma peça separada, presa à
// mão (andando) ou ao peito (mirando). Dados em <script id="ca-dados">.
// =====================================================================
const CA = {
  META: {"subs": [{"nome": "body", "tex": 0, "em": 0.08, "vOff": 0, "nv": 15265, "iOff": 1393392, "ni": 77040}, {"nome": "coat", "tex": 1, "em": 0.08, "vOff": 427420, "nv": 7327, "iOff": 1547472, "ni": 36609}, {"nome": "hair", "tex": 2, "em": 0.08, "vOff": 632576, "nv": 13140, "iOff": 1620690, "ni": 39363}, {"nome": "acc", "tex": 3, "em": 0.08, "vOff": 1000496, "nv": 7333, "iOff": 1699416, "ni": 35898}, {"nome": "bottle", "tex": 4, "em": 0.08, "vOff": 1205820, "nv": 1432, "iOff": 1771212, "ni": 7008}], "besta": {"nome": "besta", "tex": 4, "em": 0.08, "vOff": 1245916, "nv": 5267, "iOff": 1785228, "ni": 21102}, "geoLen": 1827432, "texOff": [[0, 174449], [174449, 144065], [318514, 97700], [416214, 182926], [599140, 67242]], "quadril": 0.838, "ombro": [0.181, 1.252], "altura": 1.8, "mao": [0, 0, 0]},
  pronto: false, lista: [], B: new Float32Array(80), B0: new Float32Array(80), xf: new Xf(), kx: new Xf(),
  // A malha da besta vem sem pesos. Marca as peças que se mexem (índices dos vértices no modelo):
  // osso 0 = pontas do arco, osso 3 = meio da corda, osso 4 = virote.
  marcaBesta(geo) {
    const b = this.META.besta, P = new Float32Array(geo, b.vOff, b.nv * 7), W = new Uint8Array(geo, b.vOff, b.nv * 28);
    for (let i = 0; i < 5198; i++) { // braços do arco cedem um pouco quando a corda é puxada
      const ax = Math.abs(P[i * 7]), z = P[i * 7 + 2];
      if (ax > 0.045 && z > 0.17) W[i * 28 + 24] = Math.round(255 * Math.min(1, ((ax - 0.045) / 0.11) ** 2));
    }
    for (const i of [196, 365, 425, 427, 637, 1303, 1326, 3084]) W[i * 28 + 26] = 255;
    for (let i = 5198; i < b.nv; i++) W[i * 28 + 27] = 255;
  },
  // corda: 0 solta … 1 armada (negativa = vibrando após o tiro); vir: null = sem virote, [dx,dy,dz] = fora do encaixe
  ossos(corda, vir) {
    const B = this.B0.slice(), o = 4 * 16;
    B[14] = -0.014 * corda; B[3 * 16 + 14] = -PUXADA * corda;
    if (vir) { B[o + 12] = vir[0]; B[o + 13] = vir[1]; B[o + 14] = vir[2]; } else B[o] = B[o + 5] = B[o + 10] = 0;
    return B;
  },
  inicia(gl) {
    try {
      const el = document.getElementById('ca-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length), M = this.META;
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      for (let i = 0; i < 5; i++) { this.B0[i * 16] = this.B0[i * 16 + 5] = this.B0[i * 16 + 10] = this.B0[i * 16 + 15] = 1; }
      const geo = u8.buffer.slice(0, M.geoLen);
      this.marcaBesta(geo);
      this.montaSoco(gl, geo);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_GF)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_GF));
      ['p', 'n', 'uv', 'w'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'B', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'alfa', 'tx', 'em', 'bri', 'art', 'alt']) this.u[n] = gl.getUniformLocation(pr, n);
      this.tex = M.texOff.map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([50, 40, 36])); return t; });
      Promise.all(M.texOff.map(([o, l]) => new Promise((ok, no) => {
        const im = new Image(); im.onload = () => ok(im); im.onerror = no;
        im.src = URL.createObjectURL(new Blob([u8.subarray(M.geoLen + o, M.geoLen + o + l)], { type: 'image/jpeg' }));
      }))).then(ims => {
        ims.forEach((im, i) => {
          gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
          URL.revokeObjectURL(im.src);
        });
        this.pronto = true;
      }).catch(e => console.warn('Caçadora: texturas não carregaram, usando o boneco de caixas', e));
    } catch (e) { console.warn('Caçadora indisponível, usando o boneco de caixas', e); }
  },
  // braço esquerdo (lado +x) recortado da própria malha, para o soco em 1ª pessoa
  montaSoco(gl, geo) {
    const idx = [], partes = [], pts = [];
    for (const s of this.META.subs) {
      const P = new Float32Array(geo, s.vOff, s.nv * 7), W = new Uint8Array(geo, s.vOff, s.nv * 28), I = new Uint16Array(geo, s.iOff, s.ni);
      const braco = i => P[i * 7] > 0.1 && W[i * 28 + 25] > 127, ini /* x > 0.1: deixa de fora retalhos do casaco no tronco */ = idx.length;
      for (let t = 0; t < s.ni; t += 3) if (braco(I[t]) && braco(I[t + 1]) && braco(I[t + 2])) for (let k = 0; k < 3; k++) {
        const v = I[t + k]; idx.push(v); pts.push([P[v * 7], P[v * 7 + 1], P[v * 7 + 2]]);
      }
      if (idx.length > ini) partes.push({ tex: s.tex, em: s.em, vOff: s.vOff, iOff: ini * 2, ni: idx.length - ini });
    }
    pts.sort((a, b) => a[1] - b[1]);
    const media = l => [0, 1, 2].map(k => l.reduce((t, p) => t + p[k], 0) / l.length), n = Math.ceil(pts.length * 0.08);
    const mao = media(pts.slice(0, n)), ombro = media(pts.slice(-n)), d = mao.map((v, k) => v - ombro[k]), c = Math.hypot(...d);
    this.ibS = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibS); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.braco = { partes, mao, eixo: d.map(v => v / c) };
  },
  // x = posição da câmera; punho = onde a mão deve ficar; dir = para onde o braço aponta (do ombro à mão)
  soco1(x, punho, dir) {
    const b = this.braco; if (!b) return;
    const l = Math.hypot(...dir), [ax, ay, az] = b.eixo, [bx, by, bz] = dir.map(v => v / l);
    const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, co = ax * bx + ay * by + az * bz, h = 1 / (1 + co);
    const R = new Float32Array([co + h * vx * vx, h * vx * vy + vz, h * vx * vz - vy, 0, h * vx * vy - vz, co + h * vy * vy, h * vy * vz + vx, 0, h * vx * vz + vy, h * vy * vz - vx, co + h * vz * vz, 0, 0, 0, 0, 1]);
    const base = M4.mul(x.m, this.kx.reset().t(punho[0], punho[1], punho[2]).m);
    this.lista.push({ soco: M4.mul(M4.mul(base, R), this.kx.reset().t(-b.mao[0], -b.mao[1], -b.mao[2]).m) });
  },
  // x = pilha de transformações na posição/escala do assassino; p = pose
  cot(y, a) { return this.kx.reset().t(0, y, 0).rx(a).t(0, -y, 0).m.slice(); }, // cotovelo
  poe(x, p) {
    const yc = this.META.ombro[1] - 0.22, art = [p.jL || 0, p.jR || 0, p.cL || 0, p.cR || 0], alt = [this.META.quadril * 0.55, yc];
    const T = this.xf, B = this.B, M = this.META, hip = M.quadril, sx = M.ombro[0], sy = M.ombro[1];
    const coluna = () => T.reset().t(0, hip, 0).rx(p.incl).t(0, -hip, 0);
    const col = coluna().m.slice(); B.set(col, 0);
    const bE = coluna().t(-sx, sy, 0).rx(p.bL).rz(-p.abL).t(sx, -sy, 0).m.slice(); B.set(bE, 16);
    const bD = coluna().t(sx, sy, 0).ry(p.yR || 0).rx(p.bR).rz(p.abR).t(-sx, -sy, 0).m.slice(); B.set(bD, 32);
    B.set(T.reset().t(0, hip, 0).rx(p.pL * 0.6).t(0, -hip, 0).m, 48);
    B.set(T.reset().t(0, hip, 0).rx(p.pR * 0.6).t(0, -hip, 0).m, 64);
    let km;
    if (p.mira) km = M4.mul(x.m, M4.mul(col, this.kx.reset().t(0.02, sy + 0.03, 0.2).rx(-p.pit).m));       // apoiada à frente do peito
    else km = M4.mul(x.m, M4.mul(M4.mul(bE, this.cot(yc, art[2])), this.kx.reset().t(-0.22, 0.86, 0.17).rx(1.25).m));                     // pendurada na mão direita (lado -x)
    if (p.carga > 0) { // recarregando: segura à frente, com o bico para baixo
      const peito = M4.mul(x.m, M4.mul(col, this.kx.reset().t(-0.03, sy - 0.17, 0.23).rx(0.35).m));
      km = km.map((v, i) => v + (peito[i] - v) * p.carga);
    }
    this.lista.push({ m: x.m.slice(), b: B.slice(), km, bk: p.ossos, art, alt });
  },
  // besta vista em 1ª pessoa: x = posição já montada
  besta1(x, ossos) { this.lista.push({ km: x.m.slice(), bk: ossos }); },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, M = this.META, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.alfa, 1); gl.uniform1i(u.tx, 0); gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    const parte = (s, bri) => {
      gl.bindTexture(gl.TEXTURE_2D, this.tex[s.tex]); gl.uniform1f(u.em, s.em); gl.uniform1f(u.bri, bri);
      gl.vertexAttribPointer(0, 3, FL, false, 28, s.vOff); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, s.vOff + 12);
      gl.vertexAttribPointer(2, 2, FL, false, 28, s.vOff + 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, s.vOff + 24);
      gl.drawElements(gl.TRIANGLES, s.ni, gl.UNSIGNED_SHORT, s.iOff);
    };
    for (const e of this.lista) {
      gl.uniform4f(u.art, 0, 0, 0, 0); gl.uniform2f(u.alt, 0.46, 1.03);
      if (e.soco) { // braço do soco: todos os ossos parados, a matriz M posiciona a peça inteira
        const B = this.B0;
        gl.uniformMatrix4fv(u.M, false, e.soco); gl.uniformMatrix4fv(u.B, false, B);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibS); for (const s of this.braco.partes) parte(s, 1.9);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); continue;
      }
      if (e.m) { gl.uniformMatrix4fv(u.M, false, e.m); gl.uniformMatrix4fv(u.B, false, e.b); gl.uniform4fv(u.art, e.art); gl.uniform2fv(u.alt, e.alt); for (const s of M.subs) parte(s, 1.9); }
      gl.uniform4f(u.art, 0, 0, 0, 0); gl.uniformMatrix4fv(u.M, false, e.km); gl.uniformMatrix4fv(u.B, false, e.bk || this.B0); parte(M.besta, 1.7);
    }
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};


