// =====================================================================
// 5. BOTS — preenchem as vagas vazias. Rodam do lado do servidor e só
//    escrevem intenções (ator.in), exatamente como um jogador faria.
// =====================================================================
function botSegue(sv, a, alvo, dt, opt = {}) {
  const B = a.bot; B.rp -= dt;
  const mudou = !B.alvo || Math.hypot(B.alvo.x - alvo.x, B.alvo.z - alvo.z) > (opt.tol ?? 1.5);
  if (B.rp <= 0 || mudou || !B.cam) {
    B.cam = NAV.caminho(sv, a, alvo, opt); B.idx = 0; B.rp = opt.rp ?? 0.6; B.alvo = { x: alvo.x, y: alvo.y, z: alvo.z };
  }
  const P = B.cam, i = a.in;
  if (!P || !P.length) { const d = Math.hypot(alvo.x - a.x, alvo.z - a.z) || 1; i.mx = (alvo.x - a.x) / d; i.mz = (alvo.z - a.z) / d; return null; }
  while (B.idx < P.length - 1 && !P[B.idx].link && Math.hypot(P[B.idx].x - a.x, P[B.idx].z - a.z) < 0.5 && Math.abs(P[B.idx].y - a.y) < 1) B.idx++;
  let w = P[B.idx];
  if (w.link) {
    if (Math.hypot(w.x - a.x, w.z - a.z) < 1.1) {
      i.pref = { tipo: w.tipo, alvo: w.link }; i.acao = true;
      B.idx = Math.min(P.length - 1, B.idx + 1); return w.link;
    }
  } else { // suaviza: mira o ponto mais distante visível em linha reta (até 5 à frente)
    for (let k = Math.min(P.length - 1, B.idx + 5); k > B.idx; k--) {
      let ok = true; for (let q = B.idx; q < k; q++) if (P[q].link || Math.abs(P[q].y - a.y) > 0.3) { ok = false; break; }
      if (ok && linhaLivre(a.x, a.z, P[k].x, P[k].z, a.y)) { w = P[k]; break; }
    }
  }
  const d = Math.hypot(w.x - a.x, w.z - a.z);
  if (d > 0.05) { i.mx = (w.x - a.x) / d; i.mz = (w.z - a.z) / d; }
  // destravar se ficar preso
  if (a.sp < 0.3 && !a.acao) { B.preso = (B.preso || 0) + dt; if (B.preso > 1) { B.preso = 0; B.rp = 0; B.jit = 0.4; B.jx = rnd(-1, 1); B.jz = rnd(-1, 1); } } else B.preso = 0;
  if (B.jit > 0) { B.jit -= dt; i.mx = B.jx; i.mz = B.jz; }
  return null;
}
function linhaLivre(x0, z0, x1, z1, y) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.3);
  for (let k = 1; k <= n; k++) { const t = k / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); if (!livre(x, z, y, 0.32) || Math.abs(chao(x, z, y) - y) > 0.4) return false; }
  return true;
}

// ---------------------------------------------------------- sobrevivente
function botSobrevivente(sv, a, dt) {
  const B = a.bot || (a.bot = { rp: 0, pensa: 0, kt: -99 }), i = a.in, K = sv.K;
  i.mx = i.mz = 0; i.corre = true; i.agacha = false; i.pref = null; i.debateCont = false;
  if (a.st >= E.MORTO) return;
  if (a.st === E.CARR) { i.debateCont = true; return; }
  if (a.st === E.GANCHO) { if (a.estagio === 1 && a.tentativas > 0 && !a.acao && a.tg < 40 && RND() < dt * 0.02) i.acao = true; return; }
  const dK = dist2(a, K), dy = Math.abs(a.y - K.y);
  const veK = (dK < 10 && dy < 2) || (dK < 32 && visao(a.x, a.y + 1.5, a.z, K.x, K.y + 1.8, K.z));
  if (veK) { B.kx = K.x; B.kz = K.z; B.kt = sv.t; }
  const lembra = sv.t - B.kt < 3;
  const raioP = a.st === E.FER ? 14 : 10;
  const perigo = (veK && dK < raioP) || a.emCaca || (lembra && Math.hypot(a.x - B.kx, a.z - B.kz) < 6);
  if (a.armario) { if (!veK || dK > 13) { B.saiT = (B.saiT || 0) + dt; if (B.saiT > 2.5) { i.acao = true; B.saiT = 0; } } else B.saiT = 0; return; }
  if (a.st === E.CAIDO) { // rasteja para longe do assassino, em direção a um aliado
    const al = sv.S.filter(o => o !== a && o.st <= E.FER).sort((p, q) => dist2(p, a) - dist2(q, a))[0];
    const alvo = dK < 12 ? { x: a.x + (a.x - K.x) * 3, y: a.y, z: a.z + (a.z - K.z) * 3 } : al ? al : null;
    if (alvo) botSegue(sv, a, alvo, dt, { rp: 1 });
    return;
  }
  if (a.acao) {
    if (a.acao.cont && perigo && (dK < 8 || a.emCaca)) { i.mx = a.x - K.x; i.mz = a.z - K.z; }
    return;
  }
  if (a.recup > 0) return;
  if (perigo) return botFuga(sv, a, B, dt, K, dK);
  B.fuga = null;
  // objetivo
  B.pensa -= dt;
  if (B.pensa <= 0 || !B.obj || !valido(sv, a, B.obj)) { B.pensa = 0.7; B.obj = escolheObjetivo(sv, a, B); }
  const o = B.obj; if (!o) return;
  const pos = o.pos;
  const d = Math.hypot(pos.x - a.x, pos.z - a.z);
  if (d > o.raio) { botSegue(sv, a, pos, dt, { raio: o.raio * 0.7, extra: custoPerigo(a, B, sv) }); i.corre = d > 3; return; }
  if (o.tipo === 'fugir') { i.mx = pos.x - a.x; i.mz = pos.z - a.z; return; }
  if (o.tipo === 'aguardar') return;
  i.pref = { tipo: o.tipo, alvo: o.alvo }; i.acao = true;
  if (!sv.listaOpcoes(a).some(x => x.tipo === o.tipo && x.alvo === o.alvo)) { const dd = d || 1; i.mx = (pos.x - a.x) / dd; i.mz = (pos.z - a.z) / dd; i.corre = false; }
}
function custoPerigo(a, B, sv) {
  if (sv.t - B.kt > 8) return null;
  const kx = B.kx, kz = B.kz;
  return (x, z) => { const d = Math.hypot(x - kx, z - kz); return d < 9 ? (9 - d) * 1.5 : 0; };
}
function valido(sv, a, o) {
  switch (o.tipo) {
    case 'consertar': return !o.alvo.feito;
    case 'resgatar': return o.alvo.st === E.GANCHO;
    case 'levantar': return o.alvo.st === E.CAIDO;
    case 'curar': return o.alvo.st === E.FER && a.st === E.SAUD;
    case 'portao': return !o.alvo.aberto;
    case 'fugir': return true;
    default: return true;
  }
}
function escolheObjetivo(sv, a, B) {
  const K = sv.K, livres = sv.S.filter(o => o.st <= E.FER && !o.armario && o.bot);
  const maisPerto = (alvo) => livres.slice().sort((p, q) => dist2(p, alvo) - dist2(q, alvo))[0];
  // fim de jogo: portões
  if (sv.energia) {
    const ab = sv.por.find(g => g.aberto);
    if (ab) return { tipo: 'fugir', pos: { x: ab.x, y: 0, z: ab.sinal < 0 ? -51.5 * ESC : 51.5 * ESC }, raio: 0.6 };
    const g = sv.por.slice().sort((p, q) => Math.hypot(a.x - p.sx, a.z - p.sz) - Math.hypot(a.x - q.sx, a.z - q.sz))[0];
    if (!sv.S.some(o => o !== a && o.acao && o.acao.tipo === 'portao' && o.acao.alvo === g) || RND() < 0.5)
      return { tipo: 'portao', alvo: g, pos: { x: g.sx, y: 0, z: g.sz }, raio: 1.2 };
  }
  // resgate
  for (const o of sv.S) if (o.st === E.GANCHO && o.gancho) {
    const h = o.gancho, kLonge = dist2(K, h) > 12 || K.carregando || o.tg < 20;
    if (kLonge && maisPerto(h) === a) return { tipo: 'resgatar', alvo: o, pos: { x: h.hx, y: h.y, z: h.hz }, raio: 1.3 };
  }
  for (const o of sv.S) if (o.st === E.CAIDO && dist2(K, o) > 9 && maisPerto(o) === a) return { tipo: 'levantar', alvo: o, pos: o, raio: 1.2 };
  if (a.st === E.SAUD) for (const o of sv.S) if (o !== a && o.st === E.FER && dist2(o, a) < 12 && dist2(K, o) > 14 && !sv.S.some(q => q !== a && q.acao && q.acao.alvo === o)) return { tipo: 'curar', alvo: o, pos: o, raio: 1.2 };
  if (a.st === E.FER && sv.S.some(o => o.acao && o.acao.tipo === 'curar' && o.acao.alvo === a)) return { tipo: 'aguardar', pos: a, raio: 9 };
  // gerador: perto, com poucas pessoas, longe de onde o assassino foi visto
  let m = null, ms = 1e9;
  for (const g of sv.ger) {
    if (g.feito) continue;
    const n = g.ocup.filter(Boolean).length; if (n >= 4) continue;
    let s = dist2(a, g) + n * 8 - g.p * 15;
    if (sv.t - B.kt < 20 && Math.hypot(g.x - B.kx, g.z - B.kz) < 14) s += 40;
    if (dist2(K, g) < 10) s += 30;
    if (s < ms) { ms = s; m = g; }
  }
  if (m) {
    const k = sv.vagaGerador(m, a); const off = [[0.95, 0], [-0.95, 0], [0, 0.95], [0, -0.95]][Math.max(0, k)];
    return { tipo: 'consertar', alvo: m, pos: { x: m.x + off[0], y: m.y, z: m.z + off[1] }, raio: 1.1 };
  }
  return null;
}
function botFuga(sv, a, B, dt, K, dK) {
  const i = a.in;
  // 1) derrubar palete entre mim e o assassino
  for (const p of sv.pal) {
    if (p.st !== 0 || Math.abs(p.y - a.y) > 0.6 || dist2(a, p) > 2.4) continue;
    const c = sv.local(p, a), ck = sv.local(p, K), len = Math.max(p.x1 - p.x0, p.z1 - p.z0);
    if (Math.abs(c.l) > len / 2 + 0.3) continue;
    const ladoOposto = Math.sign(c.n || 0.01) !== Math.sign(ck.n || -0.01);
    if ((ladoOposto && Math.abs(ck.n) < 4.2 && Math.abs(ck.l) < 3.5 && dK < 5) || (Math.abs(c.n) < 0.6 && dK < 2.6)) { i.pref = { tipo: 'derrubar', alvo: p }; i.acao = true; return; }
  }
  // 2) pular janela / palete caído se o assassino estiver do mesmo lado e perto
  for (const o of [...sv.jan, ...sv.pal.filter(p => p.st === 1)]) {
    if (Math.abs(o.y - a.y) > 0.6 || dist2(a, o) > 1.6 || o.bloq > 0) continue;
    const c = sv.local(o, a), ck = sv.local(o, K);
    if (Math.sign(c.n) === Math.sign(ck.n) && dK < 5.5 && Math.abs(c.n) > 0.25) { i.pref = { tipo: 'pular', alvo: o }; i.acao = true; return; }
  }
  // 3) esconder em armário se o assassino não está me caçando
  if (!a.emCaca && dK > 7 && B.armT !== sv.t) {
    if (B.querArm === undefined) B.querArm = RND() < 0.3;
    if (B.querArm) {
      const m = sv.arm.filter(m => !m.ocup && Math.abs(m.y - a.y) < 1 && Math.hypot(a.x - m.fx, a.z - m.fz) < 7).sort((p, q) => Math.hypot(a.x - p.fx, a.z - p.fz) - Math.hypot(a.x - q.fx, a.z - q.fz))[0];
      if (m) {
        if (Math.hypot(a.x - m.fx, a.z - m.fz) < 0.9) { i.pref = { tipo: 'esconder', alvo: m }; i.acao = true; i.corre = false; B.querArm = undefined; return; }
        botSegue(sv, a, { x: m.fx, y: m.y, z: m.fz }, dt, { raio: 0.3 }); return;
      }
    }
  } else if (a.emCaca) B.querArm = undefined;
  // 4) correr para o recurso de loop mais seguro
  B.fT = (B.fT || 0) - dt;
  if (!B.fuga || B.fT <= 0 || Math.hypot(B.fuga.x - a.x, B.fuga.z - a.z) < 1.2) {
    B.fT = 1.2;
    let m = null, ms = 1e9;
    const rec = [...sv.pal.filter(p => p.st === 0), ...sv.jan.filter(w => !(w.bloq > 0)), ...sv.pal.filter(p => p.st === 1)];
    for (const o of rec) {
      if (Math.abs(o.y - a.y) > 1.5) continue;
      const da = dist2(a, o), dk = dist2(K, o); if (da > 26 || da < 1.5) continue;
      const s = da - dk * 1.25 + (o.st === 1 ? 4 : 0);
      if (dk < da * 0.9 + 1) continue;
      if (s < ms) { ms = s; m = o; }
    }
    if (m) {
      const ck = sv.local(m, K), lado = ck.n >= 0 ? -1 : 1, dist = m.st === 0 ? 1.4 : 0.9;
      B.fuga = { x: m.x + m.nx * lado * dist, y: m.y, z: m.z + m.nz * lado * dist };
    } else {
      let dx = a.x - K.x, dz = a.z - K.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      const ang = rnd(-0.7, 0.7), c = Math.cos(ang), s = Math.sin(ang);
      B.fuga = { x: clamp(a.x + (dx * c - dz * s) * 12, -46 * ESC, 46 * ESC), y: a.y, z: clamp(a.z + (dx * s + dz * c) * 12, -46 * ESC, 46 * ESC) };
    }
  }
  botSegue(sv, a, B.fuga, dt, { raio: 0.5, rp: 0.4, extra: (x, z) => { const d = Math.hypot(x - K.x, z - K.z); return d < 7 ? (7 - d) * 3 : 0; } });
}

// ---------------------------------------------------------- assassino
// besta da Caçadora: mira no sobrevivente visível (com antecipação), espera um tempo de reação e atira
function botBesta(sv, k, dt) {
  const B = k.bot, i = k.in, dif = k.dif ?? sv.dif;
  const s = k.caca, vis = !!s && s.vistoK && s.st <= E.FER && !s.armario;
  const d = vis ? dist2(k, s) : 0;
  const los = vis && Math.abs(s.y - k.y) < 3 && visao(k.x, k.y + 1.9, k.z, s.x, s.y + 1.1, s.z);
  if (k.mira) {
    i.mx = i.mz = 0;
    if (!los || d < 3 || d > 38) { B.perde = (B.perde || 0) + dt; if (B.perde > 0.7 || d < 3) { i.poder = true; B.perde = 0; B.miraT = 0; } return true; }
    B.perde = 0;
    const t = d / V_QUADRELA, px = s.x + s.vx * t * 0.9, pz = s.z + s.vz * t * 0.9, py = s.y + 1.15;
    k.yaw = Math.atan2(px - k.x, pz - k.z) + (B.err || 0);
    i.pitch = Math.atan2(py - (k.y + 1.9), Math.hypot(px - k.x, pz - k.z));
    B.miraT = (B.miraT || 0) + dt;
    if (B.miraT > [0.9, 0.6, 0.4][dif]) { i.atk = true; B.miraT = 0; }
    return true;
  }
  B.miraT = 0;
  if (k.balas > 0 && los && d > 6.5 && d < 30 && k.cd <= 0 && k.lento <= 0 && !k.acao) { B.err = (RND() - 0.5) * [0.1, 0.06, 0.025][dif]; i.poder = true; return true; }
  return false;
}
function botAssassino(sv, k, dt) {
  const B = k.bot || (k.bot = { rp: 0, pensa: 0, patrulha: null }), i = k.in;
  i.mx = i.mz = 0; i.atkSeg = false; i.pref = null;
  if (k.atord > 0 || (k.acao && k.acao.trava)) return;
  if (k.acao && k.acao.tipo === 'atacar') { const s = k.caca; i.atkSeg = !!s && dist2(s, k) > 1.1; if (s) { i.mx = s.x - k.x; i.mz = s.z - k.z; } return; }
  const dif = k.dif ?? sv.dif;
  if (k.ch.id === 'cacadora' && !k.carregando && botBesta(sv, k, dt)) return;
  if (k.mira) { i.poder = true; return; }
  // carregando: ir ao gancho livre mais próximo
  if (k.carregando) {
    const h = sv.gan.filter(h => !h.ocup).sort((p, q) => dist2(p, k) + Math.abs(p.y - k.y) * 6 - dist2(q, k) - Math.abs(q.y - k.y) * 6)[0];
    if (!h) { i.soltar = true; return; }
    if (sv.listaOpcoes(k).some(o => o.tipo === 'pendurar')) { i.pref = { tipo: 'pendurar' }; i.acao = true; return; }
    const l = botSegue(sv, k, { x: h.x, y: h.y, z: h.z }, dt, { raio: 1.4, rp: 1 });
    return;
  }
  // perseguição
  const s = k.caca;
  if (s && s.vistoK) {
    B.ultimo = { x: s.x, y: s.y, z: s.z, t: sv.t, id: s.id };
    const d = dist2(k, s), dy = Math.abs(s.y - k.y);
    const lv = d < 7 && dy < 0.8 && linhaLivre(k.x, k.z, s.x, s.z, k.y);
    if (lv) {
      const px = s.x + s.vx * 0.25 * (dif + 1) / 2, pz = s.z + s.vz * 0.25 * (dif + 1) / 2;
      i.mx = px - k.x; i.mz = pz - k.z;
      const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), cosA = ((s.x - k.x) * fx + (s.z - k.z) * fz) / (d || 1);
      if (d < (k.ch.soco ? [1.6, 1.9, 2.1] : [2.0, 2.4, 2.7])[dif] && cosA > 0.75 && k.cd <= 0 && k.lento <= 0 && !(s.acao && s.acao.tipo === 'pular' && !s.acao.rap && d > 2)) { i.atk = true; i.atkSeg = true; }
    } else {
      const l = botSegue(sv, k, s, dt, { raio: 0.8, rp: 0.35, tol: 0.8 });
    }
    return;
  }
  // sobrevivente caído conhecido
  const caido = sv.S.filter(o => o.st === E.CAIDO && (o.vistoK || (k.mem[o.id] && sv.t - k.mem[o.id].t < 20))).sort((p, q) => dist2(p, k) - dist2(q, k))[0];
  if (caido) {
    if (sv.listaOpcoes(k).some(o => o.tipo === 'pegar' && o.alvo === caido)) { i.pref = { tipo: 'pegar', alvo: caido }; i.acao = true; return; }
    botSegue(sv, k, caido, dt, { raio: 0.9, rp: 0.5, tol: 0.8 }); return;
  }
  if (k.ch.id === 'sentinela' && k.poderCd <= 0 && k.semVer > 6) i.poder = true;
  // revelados pelo Pulso
  const rev = sv.S.filter(o => o.revelado > 0 && o.st <= E.FER).sort((p, q) => dist2(p, k) - dist2(q, k))[0];
  if (rev) { botSegue(sv, k, rev, dt, { raio: 1, rp: 0.5 }); return; }
  // perdeu de vista: ir ao último ponto, seguir rastros e checar armários
  if (B.ultimo && sv.t - B.ultimo.t < 12) {
    const U = B.ultimo;
    if (Math.hypot(U.x - k.x, U.z - k.z) < 1.5) {
      const rastro = [...sv.marcas, ...sv.sangue].filter(m => m.t > U.t - 1 && Math.hypot(m.x - k.x, m.z - k.z) < 9 && Math.abs(m.y - k.y) < 1).sort((p, q) => q.t - p.t)[0];
      if (rastro && dif > 0) { B.ultimo = { x: rastro.x, y: rastro.y, z: rastro.z, t: rastro.t, id: U.id }; }
      else {
        const m = sv.arm.filter(m => Math.hypot(m.fx - k.x, m.fz - k.z) < 7 && Math.abs(m.y - k.y) < 1 && m.checado !== U.t).sort((p, q) => dist2(p, k) - dist2(q, k))[0];
        if (m && RND() < 0.6 + dif * 0.15) B.armario = { m, t: U.t };
        B.ultimo = null;
      }
    } else { botSegue(sv, k, U, dt, { raio: 1, rp: 0.5 }); return; }
  }
  if (B.armario) {
    const m = B.armario.m;
    if (sv.listaOpcoes(k).some(o => o.tipo === 'abrirArm' && o.alvo === m)) { i.pref = { tipo: 'abrirArm', alvo: m }; i.acao = true; m.checado = B.armario.t; B.armario = null; return; }
    botSegue(sv, k, { x: m.fx, y: m.y, z: m.fz }, dt, { raio: 0.5 }); B.armT = (B.armT || 0) + dt; if (B.armT > 6) { B.armario = null; B.armT = 0; } return;
  }
  // barulhos altos (pulo rápido, palete, explosão de gerador...)
  const r = sv.ruidos.filter(r => sv.t - r.t < 3 && Math.hypot(r.x - k.x, r.z - k.z) < 45).sort((p, q) => q.t - p.t)[0];
  if (r && (!B.ruido || r.t > B.ruido.t)) B.ruido = r;
  if (B.ruido && sv.t - B.ruido.t < 10) {
    if (Math.hypot(B.ruido.x - k.x, B.ruido.z - k.z) < 2) B.ruido = null;
    else { botSegue(sv, k, B.ruido, dt, { raio: 1.5, rp: 0.8 }); return; }
  }
  // gemidos de feridos ouvidos de perto
  for (const o of sv.S) if (o.st === E.FER && !o.armario && dist2(o, k) < 11 && Math.abs(o.y - k.y) < 2) { botSegue(sv, k, o, dt, { raio: 1, rp: 0.6 }); return; }
  // patrulha: geradores com mais progresso, chutando os que estiverem avançados
  B.pensa -= dt;
  if (!B.patrulha || B.pensa <= 0) {
    B.pensa = 14;
    const gs = sv.ger.filter(g => !g.feito);
    if (sv.energia || !gs.length) { const g = pick(sv.por); B.patrulha = { x: g.sx, y: 0, z: g.sz, por: true }; }
    else B.patrulha = gs.map(g => ({ g, s: g.p * 60 - dist2(g, k) * 0.6 + rnd(0, 12) })).sort((p, q) => q.s - p.s)[0].g;
  }
  const P = B.patrulha;
  if (P.ocup && sv.listaOpcoes(k).some(o => o.tipo === 'chutar' && o.alvo === P)) { i.pref = { tipo: 'chutar', alvo: P }; i.acao = true; B.pensa = 0; return; }
  if (dist2(P, k) < 2.2 && Math.abs(P.y - k.y) < 1) { B.pensa = Math.min(B.pensa, 0.3); }
  botSegue(sv, k, { x: P.x, y: P.y, z: P.z }, dt, { raio: P.ocup ? 1.6 : 1.5, rp: 1 });
}

function rodaBots(sv, dt) {
  for (const a of sv.atores) if (a.bot !== undefined || a.ehBot) { a.ehBot = true; if (a.k) botAssassino(sv, a, dt); else botSobrevivente(sv, a, dt); }
}

/*COMPARTILHADO>>*/
