// =====================================================================
// 4. NAVEGAÇÃO — A* em grade multinível (térreo, 2º andar, túneis),
//    com quedas de beirada e "atalhos" por janelas e paletes caídos.
// =====================================================================
const NAV = (() => {
  const NN = NG * NG * 2;
  const sv = new Uint32Array(NG * NG), H = new Float32Array(NN), PW = new Uint8Array(NN);
  const g = new Float32Array(NN), st = new Uint32Array(NN), pai = new Int32Array(NN), fech = new Uint32Array(NN);
  const pLink = new Map(); let stamp = 0;
  const heapN = new Int32Array(NN), heapF = new Float32Array(NN); let hn = 0;
  const push = (n, f) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p; } heapN[i] = n; heapF[i] = f; };
  const pop = () => { const r = heapN[0], ln = heapN[--hn], lf = heapF[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= lf) break; heapN[i] = heapN[c]; heapF[i] = heapF[c]; i = c; } heapN[i] = ln; heapF[i] = lf; return r; };
  function surf(c) {
    if (sv[c] === VER[c] + 1) return;
    const i = c % NG, j = (c / NG) | 0, s = superficies(i, j);
    for (let k = 0; k < 2; k++) {
      const h = k < s.length ? s[k] : NaN; H[c * 2 + k] = h; PW[c * 2 + k] = 0;
      if (h === h) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && solido(i + a, j + b, h + PASSO, h + ALT_CORPO)) PW[c * 2 + k] = 1;
    }
    sv[c] = VER[c] + 1;
  }
  function no(x, y, z) {
    const i = ci(x), j = ci(z); if (i < 0 || j < 0 || i >= NG || j >= NG) return -1;
    const c = j * NG + i; surf(c);
    let m = -1, mh = -99;
    for (let k = 0; k < 2; k++) { const h = H[c * 2 + k]; if (h === h && h <= y + 0.6 && h > mh) { mh = h; m = c * 2 + k; } }
    return m;
  }
  const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  function links(sv2, killer) {
    const L = new Map(), add = (a, b, c, obj, tipo) => { if (a < 0 || b < 0) return; if (!L.has(a)) L.set(a, []); L.get(a).push({ b, c, obj, tipo }); };
    for (const w of sv2.jan) {
      if (!killer && w.bloq > 0) continue;
      const dA = distPouso(w, 1), dB = distPouso(w, -1);
      const A = no(w.x + w.nx * dA, w.y, w.z + w.nz * dA), B = no(w.x - w.nx * dB, w.y, w.z - w.nz * dB);
      if (dA < 0 || dB < 0 || A < 0 || B < 0) continue;
      const c = killer ? 8 : 2.2, hA = H[A], hB = H[B];
      if (Math.abs(hA - w.y) < 0.5) add(A, B, c, w, 'pular');
      if (Math.abs(hB - w.y) < 0.5) add(B, A, c, w, 'pular');
    }
    for (const p of sv2.pal) {
      if (p.st !== 1) continue;
      const dA = Math.max(0.85, distPouso(p, 1)), dB = Math.max(0.85, distPouso(p, -1));
      const A = no(p.x + p.nx * dA, p.y, p.z + p.nz * dA), B = no(p.x - p.nx * dB, p.y, p.z - p.nz * dB);
      const c = killer ? 11 : 2.2, t = killer ? 'quebrar' : 'pular';
      add(A, B, c, p, t); add(B, A, c, p, t);
    }
    return L;
  }
  // caminho de (x,y,z) até um alvo; para quando chegar a 'raio' dele
  function caminho(sv2, a, alvo, opt = {}) {
    const ini = no(a.x, a.y, a.z); if (ini < 0) return null;
    const raio = opt.raio ?? 0.6, extra = opt.extra, lim = opt.lim ?? 26000;
    const LK = links(sv2, a.k);
    stamp++; hn = 0; pLink.clear();
    g[ini] = 0; st[ini] = stamp; pai[ini] = -1;
    const hz = n => { const c = n >> 1; return Math.max(0, Math.hypot(cw(c % NG) - alvo.x, cw((c / NG) | 0) - alvo.z) - raio); };
    push(ini, hz(ini));
    let melhor = ini, mh = hz(ini), it = 0, fim = -1;
    while (hn > 0 && it++ < lim) {
      const n = pop(); if (fech[n] === stamp) continue; fech[n] = stamp;
      const c = n >> 1, i = c % NG, j = (c / NG) | 0, h = H[n];
      const dh = hz(n);
      if (dh < mh) { mh = dh; melhor = n; }
      if (dh <= 0 && Math.abs(h - alvo.y) < 1.3) { fim = n; break; }
      const gn = g[n];
      for (const [di, dj, dc] of D8) {
        const i2 = i + di, j2 = j + dj; if (i2 < 1 || j2 < 1 || i2 >= NG - 1 || j2 >= NG - 1) continue;
        if (di && dj && (solido(i + di, j, h + PASSO, h + ALT_CORPO) || solido(i, j + dj, h + PASSO, h + ALT_CORPO))) continue;
        const c2 = j2 * NG + i2; surf(c2);
        let alvoK = -1, custo = dc * CEL;
        for (let k = 0; k < 2; k++) { const h2 = H[c2 * 2 + k]; if (h2 === h2 && Math.abs(h2 - h) <= PASSO) alvoK = c2 * 2 + k; }
        if (alvoK < 0 && !solido(i2, j2, h + PASSO, h + ALT_CORPO)) { // queda
          let mk = -1, mhh = -99; for (let k = 0; k < 2; k++) { const h2 = H[c2 * 2 + k]; if (h2 === h2 && h2 < h && h2 > mhh) { mhh = h2; mk = c2 * 2 + k; } }
          if (mk >= 0 && h - mhh <= 3.7) { alvoK = mk; custo += 2; }
        }
        if (alvoK < 0) continue;
        if (PW[alvoK]) custo += 0.35;
        if (extra) custo += extra(cw(i2), cw(j2)) * CEL;
        const ng = gn + custo;
        if (st[alvoK] !== stamp || ng < g[alvoK]) { st[alvoK] = stamp; g[alvoK] = ng; pai[alvoK] = n; pLink.delete(alvoK); push(alvoK, ng + hz(alvoK)); }
      }
      const lk = LK.get(n);
      if (lk) for (const L of lk) {
        const ng = gn + L.c + (extra ? extra(cw((L.b >> 1) % NG), cw(((L.b >> 1) / NG) | 0)) : 0);
        if (st[L.b] !== stamp || ng < g[L.b]) { st[L.b] = stamp; g[L.b] = ng; pai[L.b] = n; pLink.set(L.b, L); push(L.b, ng + hz(L.b)); }
      }
    }
    const alvoN = fim >= 0 ? fim : melhor, out = [];
    for (let n = alvoN; n >= 0 && n !== ini; n = pai[n]) {
      const c = n >> 1, L = pLink.get(n);
      out.push({ x: cw(c % NG), y: H[n], z: cw((c / NG) | 0) });
      if (L) out.push({ x: cw((pai[n] >> 1) % NG), y: H[pai[n]], z: cw(((pai[n] >> 1) / NG) | 0), link: L.obj, tipo: L.tipo });
    }
    out.reverse();
    out.completo = fim >= 0;
    return out;
  }
  return { caminho, no };
})();

