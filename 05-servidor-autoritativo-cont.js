  // disparo da besta: o virote sai do olho do assassino, na direção da mira (yaw + inclinação)
  atira(k) {
    if (!k.mira || !k.balas || k.acao || k.carregando) { k.mira = false; return; }
    k.balas = 0; k.mira = false; k.poderCd = T_BESTA; k.cd = 0.9; k.lento = 0.9; k.lentoV = 1.3;
    const yaw = typeof k.in.olhar === 'number' ? k.in.olhar : k.yaw, pit = clamp(k.in.pitch || 0, -1.3, 1.3), cp = Math.cos(pit);
    this.proj.push({ id: ++this.pid, x: k.x + Math.sin(yaw) * 0.22, y: k.y + 1.9, z: k.z + Math.cos(yaw) * 0.22,
      vx: Math.sin(yaw) * cp * V_QUADRELA, vy: Math.sin(pit) * V_QUADRELA, vz: Math.cos(yaw) * cp * V_QUADRELA, t: 0 });
    this.evento('besta', { x: k.x, y: k.y + 1.5, z: k.z });
  }
  atualizaProjeteis(dt) {
    if (!this.proj.length) return;
    const vivos = [];
    for (const p of this.proj) {
      const v = Math.hypot(p.vx, p.vy, p.vz), n = Math.max(1, Math.ceil(v * dt / 0.2)), h = dt / n;
      let fim = false;
      for (let q = 0; q < n && !fim; q++) {
        const ox = p.x, oy = p.y, oz = p.z;
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        if (solido(ci(p.x), ci(p.z), p.y - 0.04, p.y + 0.04)) { fim = true; this.evento('quadrelaParede', { x: ox, y: oy, z: oz }); break; }
        for (const s of this.S) { // só sobreviventes em pé/feridos e fora de armários
          if (s.st > E.FER || s.armario) continue;
          if (p.y < s.y - 0.05 || p.y > s.y + (s.in.agacha ? 1.4 : 2.0)) continue;
          if (Math.hypot(p.x - s.x, p.z - s.z) > 0.42) continue;
          this.evento('quadrela', { x: s.x, y: s.y + 1, z: s.z });
          this.acerta(s, this.K); fim = true; break;
        }
      }
      p.t += dt;
      if (!fim && p.t < 2.4) vivos.push(p);
    }
    this.proj = vivos;
  }

  // ------------------------------------------------------------ carregar e ganchos
  carrega(k, v) {
    if (v.acao) this.cancela(v);
    v.st = E.CARR; v.por = k; k.carregando = v; v.debate = 0; v.levanta = 0;
    for (const o of this.S) if (o.acao && o.acao.alvo === v) this.cancela(o);
    this.evento('carregado', { a: v.id, x: k.x, y: k.y, z: k.z });
  }
  libertaCarregado(k, porDebate) {
    const v = k.carregando; if (!v) return;
    k.carregando = null; v.por = null; v.st = E.FER; v.pressa = 1.5; v.cura = 0;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    const op = [[fx, fz], [-fz, fx], [fz, -fx], [-fx, -fz]];
    v.x = k.x; v.z = k.z; v.y = k.y;
    for (const [dx, dz] of op) if (livre(k.x + dx * 0.8, k.z + dz * 0.8, k.y)) { v.x = k.x + dx * 0.8; v.z = k.z + dz * 0.8; break; }
    if (porDebate) { this.cancela(k); k.acao = { tipo: 'atordoado', t: 0, dur: 3, trava: true }; k.atord = 3; this.evento('aviso', { msg: v.nome + ' se soltou!' }); }
    this.evento('libertou', { a: v.id });
  }
  solta(k) {
    const v = k.carregando; k.carregando = null; v.por = null; v.st = E.CAIDO; v.levanta = 0;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    v.x = k.x; v.z = k.z; v.y = k.y;
    if (livre(k.x + fx * 0.7, k.z + fz * 0.7, k.y)) { v.x += fx * 0.7; v.z += fz * 0.7; }
  }
  pendura(k, h) {
    const v = k.carregando; k.carregando = null; v.por = null;
    v.gancho = h; h.ocup = v; v.x = h.hx; v.z = h.hz; v.y = h.y; v.estagio++; v.teste = null;
    if (v.estagio >= 3) { this.sacrifica(v); }
    else { v.st = E.GANCHO; v.tg = T_GANCHO; v.lutaT = 3; this.evento('gancho', { a: v.id, x: h.x, y: h.y, z: h.z, msg: v.nome + ' foi pendurado (estágio ' + v.estagio + ')' }); }
    k.cd = 1.0;
  }
  avancaEstagio(v) {
    if (v.estagio === 1) { v.estagio = 2; v.tg = T_GANCHO; v.lutaT = 1.5; this.evento('estagio', { a: v.id, msg: v.nome + ' entrou na fase de luta!' }); }
    else this.sacrifica(v);
  }
  sacrifica(v) {
    if (v.gancho) { v.x = v.gancho.hx; v.z = v.gancho.hz; v.y = v.gancho.y; v.gancho.ocup = null; v.gancho.morte = this.t; }
    v.st = E.MORTO; v.teste = null; v.acao = null; v.estagio = 3;
    this.evento('sacrificio', { a: v.id, x: v.x, y: v.y, z: v.z, msg: v.nome + ' foi sacrificado.' });
  }
  desengancha(v, quem) {
    const h = v.gancho; h.ocup = null; v.gancho = null; v.st = E.FER; v.cura = 0; v.teste = null; v.acao = null; v.tentativas = 3;
    v.x = h.hx + h.dx * 0.4; v.z = h.hz + h.dz * 0.4; v.y = h.y;
    if (!livre(v.x, v.z, v.y)) { v.x = h.hx; v.z = h.hz; }
    v.recup = 0.6;
    this.evento('resgate', { a: v.id, msg: quem ? quem.nome + ' resgatou ' + v.nome : v.nome + ' escapou do gancho' });
  }

  // ------------------------------------------------------------ testes de habilidade
  criaTeste(a, tipo) {
    const z0 = rnd(0.35, 0.8), zl = tipo === 'luta' ? 0.09 : 0.13, gl = 0.035;
    a.teste = { tipo, ini: this.t + 0.55, dur: tipo === 'luta' ? 0.9 : 1.1, z0, zl, gl };
    if (a.bot) { const r = RND(), d = a.dif ?? this.dif; a.teste.bot = r < [0.18, 0.28, 0.4][d] ? 'otimo' : r < [0.8, 0.9, 0.96][d] ? 'bom' : 'falha'; }
    this.evento('teste', { a: a.id });
  }
  respondeTeste(a) {
    const T = a.teste; if (!T) return;
    const tt = this.t - Math.min(0.15, a.lat || 0); // compensa metade do ping (máx. 150 ms), validado aqui
    if (tt < T.ini) return;
    const f = (tt - T.ini) / T.dur;
    this.resolveTeste(a, f >= T.z0 && f <= T.z0 + T.gl ? 'otimo' : f >= T.z0 && f <= T.z0 + T.zl ? 'bom' : 'falha');
  }
  resolveTeste(a, r) {
    const T = a.teste; a.teste = null; a.testeCd = 2.5;
    const ac = a.acao;
    this.evento('testeRes', { a: a.id, r });
    if (T.tipo === 'luta') { if (r === 'falha') { a.tg -= 12; if (a.tg <= 0) this.sacrifica(a); } return; }
    if (!ac) return;
    const al = ac.alvo;
    if (ac.tipo === 'consertar') {
      if (r === 'otimo') al.p = Math.min(0.999, al.p + 0.02);
      if (r === 'falha') { al.p = Math.max(0, al.p - 0.08); al.erro = this.t + 4; this.ruido(al.x, al.y, al.z, 'explosao'); this.evento('explosao', { x: al.x, y: al.y, z: al.z }); this.cancela(a); a.queda = 0.6; }
    } else {
      const campo = ac.tipo === 'curar' ? 'cura' : 'levanta';
      if (r === 'otimo') al[campo] += 0.02;
      if (r === 'falha') { al[campo] = Math.max(0, al[campo] - 0.08); this.ruido(a.x, a.y, a.z, 'grito'); }
    }
  }
  atualizaTeste(a) {
    const T = a.teste; if (!T || this.t < T.ini) return;
    const f = (this.t - T.ini) / T.dur;
    if (T.bot) { if (f >= T.z0 + (T.bot === 'otimo' ? T.gl / 2 : T.zl * 0.6)) this.resolveTeste(a, T.bot); return; }
    if (f > T.z0 + T.zl + 0.03) this.resolveTeste(a, 'falha');
  }

  // ------------------------------------------------------------ geradores e portões
  atualizaGeradores(dt) {
    for (const g of this.ger) {
      if (g.feito) continue;
      const n = g.ocup.filter(o => o && o.acao && o.acao.tipo === 'consertar' && o.acao.alvo === g).length;
      g.ocup = g.ocup.map(o => o && o.acao && o.acao.tipo === 'consertar' && o.acao.alvo === g ? o : null);
      if (n > 0) { g.regr = false; g.p += dt / T_GER * n * [0, 1, 0.85, 0.75, 0.65][n]; }
      else if (g.regr) { g.p -= dt * 0.004; if (g.p <= 0) { g.p = 0; g.regr = false; } }
      if (g.p >= 1) {
        g.p = 1; g.feito = true; g.regr = false;
        for (const o of g.ocup) if (o) { o.acao = null; o.teste = null; }
        g.ocup = [null, null, null, null];
        this.ruido(g.x, g.y, g.z, 'gerador');
        const f = this.ger.filter(x => x.feito).length;
        this.evento('gerador', { x: g.x, y: g.y, z: g.z, msg: 'Gerador consertado (' + f + '/5)' });
        if (f >= 5 && !this.energia) { this.energia = true; this.evento('energia', { msg: 'Portões energizados! Abram uma saída!' }); }
      }
    }
  }
  abrePortao(g) {
    g.aberto = true; g.p = 1;
    escava(g.x0, g.z0, g.x1, g.z1, 0, 3.6);
    this.evento('portaoAberto', { x: g.x, y: 0, z: g.z, msg: 'Um portão de saída foi aberto!' });
    if (this.colapso < 0) { this.colapso = 120; this.evento('colapso', { msg: 'O distrito está desabando: 2 minutos!' }); }
  }

  // ------------------------------------------------------------ estados dos sobreviventes
  atualizaSobreviventes(dt) {
    for (const s of this.S) {
      if (s.st >= E.MORTO) continue;
      if (s.teste) this.atualizaTeste(s);
      if (s.st === E.FER && s.cura >= 1) { s.st = E.SAUD; s.cura = 0; this.evento('curado', { a: s.id, msg: s.nome + ' foi curado' }); for (const o of this.S) if (o.acao && o.acao.alvo === s) this.cancela(o); }
      if (s.st === E.CAIDO) {
        s.sangra -= dt;
        const ajudado = this.S.some(o => o.acao && o.acao.tipo === 'levantar' && o.acao.alvo === s);
        s.levanta += dt / T_SOZINHO; // se o assassino não pegar, levanta sozinho com o tempo
        if (s.levanta >= 1) { s.st = E.FER; s.levanta = 0; s.recup = 0.8; s.cura = 0; this.evento('levantado', { a: s.id, msg: s.nome + (ajudado ? ' foi levantado' : ' se levantou sozinho') }); for (const o of this.S) if (o.acao && o.acao.alvo === s) this.cancela(o); }
        else if (s.sangra <= 0) { s.st = E.MORTO; this.evento('sangrou', { a: s.id, msg: s.nome + ' sangrou até a morte' }); }
      }
      if (s.st === E.GANCHO) {
        s.tg -= dt;
        if (s.estagio === 2 && !s.teste) { s.lutaT -= dt; if (s.lutaT <= 0) { s.lutaT = rnd(2.5, 4.5); this.criaTeste(s, 'luta'); } }
        if (s.tg <= 0) this.avancaEstagio(s);
      }
      if (s.st === E.CARR && s.por) { const k = s.por; s.x = k.x; s.z = k.z; s.y = k.y; s.yaw = k.yaw; }
      // rastros: só deixam marcas (arranhões ao correr e sangue) os sobreviventes feridos; saudáveis não deixam nada
      if (s.st === E.FER && !s.armario && s.sp > 3.3) { s.marcaT -= dt; if (s.marcaT <= 0) { s.marcaT = 0.3; this.marcas.push({ x: s.x + rnd(-0.4, 0.4), y: s.y, z: s.z + rnd(-0.4, 0.4), t: this.t, r: RND() * 6.28 }); } }
      if ((s.st === E.FER || s.st === E.CAIDO) && !s.armario) {
        s.sangueT -= dt; if (s.sangueT <= 0) { s.sangueT = s.st === E.CAIDO ? 2 : 1.1; this.sangue.push({ x: s.x + rnd(-0.3, 0.3), y: s.y, z: s.z + rnd(-0.3, 0.3), t: this.t }); }
        s.gemT -= dt; if (s.gemT <= 0) { s.gemT = rnd(3.5, 6); this.evento('gemido', { a: s.id, x: s.x, y: s.y, z: s.z }); }
      }
      // fuga pelos portões
      if (s.st <= E.FER && this.energia) for (const g of this.por) if (g.aberto && (g.sinal < 0 ? s.z < -50.3 * ESC : s.z > 50.3 * ESC)) { this.cancela(s); s.st = E.FUGIU; this.evento('fuga', { a: s.id, msg: s.nome + ' escapou!' }); }
    }
  }

  // ------------------------------------------------------------ detecção e perseguição
  ve(k, s) {
    if (s.armario || s.st >= E.CARR) return false;
    const d = dist2(k, s); if (d > 30) return false;
    if (s.in.agacha && s.sp < 1.5 && d > 10) return false;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    if (d > 4.5 && ((s.x - k.x) * fx + (s.z - k.z) * fz) / d < Math.cos(1.15)) return false;
    return visao(k.x, k.y + 1.9, k.z, s.x, s.y + 1.1, s.z);
  }
  deteccao(dt) {
    const k = this.K; let melhor = null, md = 99;
    for (const s of this.S) {
      s.vistoK = s.st < E.MORTO && this.ve(k, s);
      if (s.vistoK || s.revelado > 0) k.mem[s.id] = { x: s.x, y: s.y, z: s.z, t: this.t, st: s.st };
      if (s.vistoK && s.st <= E.FER) { const d = dist2(k, s); if (d < md) { md = d; melhor = s; } }
    }
    const antes = k.caca;
    if (k.caca && (k.caca.st > E.FER || k.caca.armario)) k.caca = null;
    if (k.caca && k.caca.vistoK) k.semVer = 0; else k.semVer += dt;
    if (melhor && (!k.caca || md < 18) && md < 20 && !k.carregando) { if (!k.caca || !k.caca.vistoK) k.caca = melhor; k.semVer = 0; }
    if (k.semVer > 7 || k.carregando) k.caca = null;
    for (const s of this.S) s.emCaca = k.caca === s;
    if (antes !== k.caca) this.evento('caca', { a: k.caca ? k.caca.id : -1 });
  }

  // ------------------------------------------------------------ rede: estado enviado aos clientes
  serializa(paraK) {
    const ref = o => o ? [o._t, o.id] : null, r2 = v => Math.round(v * 100) / 100;
    const s = {
      tm: r2(this.t), en: this.energia ? 1 : 0, col: r2(this.colapso), fim: this.fim, kc: this.K.caca ? this.K.caca.id : -1,
      a: this.atores.map(a => {
        const ac = a.acao;
        return { x: r2(a.x), y: r2(a.y), z: r2(a.z), w: r2(a.yaw), vx: r2(a.vx), vz: r2(a.vz), sp: r2(a.sp), st: a.st,
          ac: ac ? { tipo: ac.tipo, t: r2(ac.t), dur: ac.dur, fase: ac.fase, t1: ac.t1, rap: ac.rap, pal: ac.pal, cont: ac.cont, trava: ac.trava, forca: ac.forca, al: ref(ac.alvo) } : null,
          ag: a.in.agacha ? 1 : 0, db: r2(a.debate), tg: r2(a.tg), es: a.estagio, tn: a.tentativas, sg: r2(a.sangra), cu: r2(a.cura), lv: r2(a.levanta),
          rc: r2(a.recup), qd: r2(a.queda), pr: r2(a.pressa), am: ref(a.armario), gh: ref(a.gancho), po: ref(a.por), ca: ref(a.carregando),
          te: a.teste ? { tipo: a.teste.tipo, ini: a.teste.ini, dur: a.teste.dur, z0: a.teste.z0, zl: a.teste.zl, gl: a.teste.gl } : null,
          rv: r2(a.revelado), pc: r2(a.poderCd), cd: r2(a.cd), le: r2(a.lento), lV: a.lentoV, at: r2(a.atord), ec: a.emCaca ? 1 : 0, mi: a.mira ? 1 : 0, ba: a.balas | 0, pt: r2(a.in.pitch || 0) };
      }),
      g: this.ger.map(g => [r2(g.p), g.feito ? 1 : 0, g.regr ? 1 : 0, g.ocup.map(o => o ? o.id : -1)]),
      p: this.pal.map(p => [p.st, r2(p.t)]), j: this.jan.map(w => w.bloq > 0 ? r2(w.bloq) : 0),
      o: this.por.map(g => [r2(g.p), g.aberto ? 1 : 0]), m: this.arm.map(m => [m.ocup ? m.ocup.id : -1, m.porta]),
      h: this.gan.map(h => [h.ocup ? h.ocup.id : -1, h.morte || 0]),
      bo: this.proj.map(p => [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), p.id])
    };
    if (paraK) { s.ge = this.ger.map(g => r2(g.erro || 0)); s.mc = this.marcas.map(m => [r2(m.x), r2(m.y), r2(m.z), r2(m.t), r2(m.r)]); s.sa = this.sangue.map(m => [r2(m.x), r2(m.y), r2(m.z), r2(m.t)]); }
    return s;
  }
  // aplicado no cliente sobre uma cópia local (mesma semente): só espelha o que o servidor decidiu
  aplica(s, eu) {
    const L = { a: this.atores, g: this.ger, p: this.pal, j: this.jan, h: this.gan, m: this.arm, o: this.por };
    const R = r => r ? L[r[0]][r[1]] : null;
    this.t = s.tm; this.energia = !!s.en; this.colapso = s.col; if (s.fim) this.fim = s.fim;
    this.K.caca = s.kc >= 0 ? this.atores[s.kc] : null;
    if (s.p) s.p.forEach(([st, t], i) => {
      const p = this.pal[i]; if (p.st === st) return;
      if (p.st === 0 && st >= 1) { pinta(p.x0, p.z0, p.x1, p.z1, p.y, p.y + 1.0, 5); p.t = t; }
      if (st === 2) escava(p.x0, p.z0, p.x1, p.z1, p.y, p.y + 1.05);
      p.st = st;
    });
    if (s.o) s.o.forEach(([pp, ab], i) => { const g = this.por[i]; g.p = pp; if (ab && !g.aberto) { g.aberto = true; escava(g.x0, g.z0, g.x1, g.z1, 0, 3.6); } });
    if (s.g) s.g.forEach(([pp, f, r, oc], i) => { const g = this.ger[i]; g.p = pp; g.feito = !!f; g.regr = !!r; g.ocup = oc.map(id => id >= 0 ? this.atores[id] : null); });
    if (s.j) s.j.forEach((b, i) => this.jan[i].bloq = b);
    if (s.m) s.m.forEach(([oc, po], i) => { const m = this.arm[i]; m.ocup = oc >= 0 ? this.atores[oc] : null; m.porta = po; });
    if (s.h) s.h.forEach(([oc, mo], i) => { const h = this.gan[i]; h.ocup = oc >= 0 ? this.atores[oc] : null; h.morte = mo; });
    s.a.forEach((d, i) => {
      const a = this.atores[i];
      a.sx = d.x; a.sy = d.y; a.sz = d.z; a.sw = d.w;
      if (a._novo === undefined) { a._novo = false; a.x = d.x; a.y = d.y; a.z = d.z; a.yaw = d.w; }
      a.vx = d.vx; a.vz = d.vz; a.sp = d.sp; a.st = d.st;
      a.acao = d.ac ? Object.assign(d.ac, { alvo: R(d.ac.al) }) : null;
      if (a !== eu) a.in.agacha = !!d.ag;
      a.debate = d.db; a.tg = d.tg; a.estagio = d.es; a.tentativas = d.tn; a.sangra = d.sg; a.cura = d.cu; a.levanta = d.lv;
      a.recup = d.rc; a.queda = d.qd; a.pressa = d.pr; a.armario = R(d.am); a.gancho = R(d.gh); a.por = R(d.po); a.carregando = R(d.ca);
      a.teste = d.te; a.revelado = d.rv; a.poderCd = d.pc; a.cd = d.cd; a.lento = d.le; a.lentoV = d.lV; a.atord = d.at; a.emCaca = !!d.ec;
      a.mira = !!d.mi; a.balas = d.ba | 0; if (a !== eu) a.in.pitch = d.pt || 0;
    });
    this.proj = (s.bo || []).map(b => ({ x: b[0], y: b[1], z: b[2], vx: b[3], vy: b[4], vz: b[5], id: b[6], t: 0 }));
    if (s.ge) s.ge.forEach((er, i) => this.ger[i].erro = er); // só o assassino recebe
    if (s.mc) this.marcas = s.mc.map(([x, y, z, t, r]) => ({ x, y, z, t, r }));
    if (s.sa) this.sangue = s.sa.map(([x, y, z, t]) => ({ x, y, z, t }));
  }

  fimDeJogo(dt) {
    if (this.colapso >= 0) {
      this.colapso -= dt;
      if (this.colapso <= 0) { for (const s of this.S) if (s.st < E.MORTO) { if (s.gancho) s.gancho.ocup = null; if (s.por) s.por.carregando = null; s.st = E.MORTO; } this.evento('aviso', { msg: 'O distrito engoliu quem ficou para trás.' }); }
    }
    if (this.S.every(s => s.st >= E.MORTO)) {
      const fug = this.S.filter(s => s.st === E.FUGIU).length;
      this.fim = { fugiram: fug, mortos: 5 - fug, tempo: this.t, geradores: this.ger.filter(g => g.feito).length };
      this.evento('fim', this.fim);
    }
  }
}

