// =====================================================================
// 3. SERVIDOR AUTORITATIVO
//    Os clientes (jogador humano ou bot) só enviam INTENÇÕES em ator.in
//    (direção, correr, tocar ação, atacar...). Todo resultado — acertos,
//    reparos, capturas, resgates, estados de objetos — é decidido aqui.
//    Em rede, esta classe roda no servidor e recebe as intenções por socket.
// =====================================================================
// distância do centro da janela/palete até o primeiro ponto livre de cada lado (-1 se não há: ex. janela de frente para uma parede)
function distPouso(o, sg) {
  const k = sg > 0 ? '_dA' : '_dB';
  if (o.st === undefined && o[k] !== undefined) return o[k];
  let r = -1;
  for (let d = 0.75; d <= 1.9; d += 0.05) if (livre(o.x + o.nx * sg * d, o.z + o.nz * sg * d, o.y)) { r = d + 0.1; break; }
  if (o.st === undefined) o[k] = r; // paletes mudam de estado: não cachear
  return r;
}
const E = { SAUD: 0, FER: 1, CAIDO: 2, CARR: 3, GANCHO: 4, MORTO: 5, FUGIU: 6 };
const NOME_EST = ['Saudável', 'Ferido', 'Caído', 'Carregado', 'No gancho', 'Sacrificado', 'Escapou'];
const SOBREVIVENTES = [
  { id: 'bia', modelo: 'rain', faixa: 0xd9702a, nome: 'Bia Rocha', desc: 'Mecânica da antiga fundição. Conhece cada gerador do setor.', pele: 0xa8714f, cabelo: 0x1a120c, camisa: 0xc0662a, calca: 0xa0521f, estilo: 'coque' },
  { id: 'caio', modelo: 'rain', faixa: 0x3f8a3a, nome: 'Caio Duarte', desc: 'Entregador que cortou caminho pelo distrito na noite errada.', pele: 0xd2a07a, cabelo: 0x3a2414, camisa: 0x3f6b3a, calca: 0x2c3442, estilo: 'bone', extra: 0xa02a22 },
  { id: 'lucia', modelo: 'rain', faixa: 0x4a90c8, nome: 'Lúcia Ferraz', desc: 'Enfermeira do posto fechado. Mãos firmes sob pressão.', pele: 0xe8c0a0, cabelo: 0x8a3a1a, camisa: 0x9fb7c4, calca: 0x5d6f7a, estilo: 'longo' },
  { id: 'teo', modelo: 'rain', faixa: 0xe0b820, nome: 'Téo Martins', desc: 'Eletricista da subestação. Ainda usa o capacete da empresa.', pele: 0x6b4630, cabelo: 0x0d0d0d, camisa: 0xd6b030, calca: 0x3a3a40, estilo: 'capacete', extra: 0xe0c020 },
  { id: 'nara', modelo: 'rain', faixa: 0x8a4ab8, nome: 'Nara Sol', desc: 'Estudante que veio fotografar ruínas. Não devia ter vindo.', pele: 0x8a5a3c, cabelo: 0x251610, camisa: 0x6a3f8a, calca: 0x2a2a35, estilo: 'capuz' }];
const ASSASSINOS = [
  { id: 'sentinela', modelo: 'ghostface', nome: 'Ghostface', desc: 'Capuz negro, máscara pálida e uma faca de caça. Ele sempre sabe onde você está.', poder: 'Pulso', pdesc: 'Revela todos os sobreviventes num raio de 32 m por 5 s.', vel: 5.4, terror: 24, cor: 0x1c1f2a, mascara: 0xd8d2c4, olho: 0xff1a1a },
  { id: 'cacadora', modelo: 'cacadora', nome: 'A Caçadora', desc: 'Médica da peste armada com uma besta. Dá tapas de perto e atira de longe.', poder: 'Besta', pdesc: 'Um virote a cada 30 s. Aperte o poder para mirar, mova a câmera e use Atacar para atirar. Só fere sobreviventes.', vel: 5.4, terror: 24, cor: 0x3a1f1c, mascara: 0xcfc6b0, olho: 0xff9a30, esc: 1.1, soco: true }];
const T_GER = 90, T_CURA = 12, T_LEVANTA = 8, T_PORTAO = 12, T_GANCHO = 60, T_SANGRA = 240;
const T_BESTA = 30, V_QUADRELA = 48; // recarga da besta (s) e velocidade do virote (m/s)
const GOLPE = { v0: 5.4, t0: 0.12, v1: 7.2, alc: 1.55, tmax: 0.5, tr: 0.12, lh: 2.7, lm: 1.5, lvh: 2.3, lvm: 2.6 };
const PUNHO = { v0: 4.6, t0: 0.08, v1: 6.4, alc: 1.4, tmax: 0.34, tr: 0.1, lh: 2.1, lm: 1.0, lvh: 2.3, lvm: 2.8 };
const T_SOZINHO = 35; // segundos no chão até se levantar sozinho (aliados aceleram)

class Servidor {
  constructor(cfg) {
    this.cfg = cfg; this.dif = cfg.dif ?? 1;
    if (cfg.seed) RND = semente(cfg.seed); // mesma semente = mesmo mapa/spawns no servidor e nos clientes
    this.M = construirMapa();
    this.t = 0; this.ev = []; this.fim = null; this.energia = false; this.colapso = -1;
    this.marcas = []; this.sangue = []; this.ruidos = []; this.proj = []; this.pid = 0;
    const c = this.M.cand.slice();
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(RND() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    // todos os 7 geradores ficam no mapa (5 precisam ser consertados)
    this.ger = c.map((g, i) => ({ id: i, x: g.x, z: g.z, y: g.y, nome: g.nome, p: 0, feito: false, regr: false, erro: 0, ocup: [null, null, null, null] }));
    for (const g of this.ger) pinta(g.x - 0.5, g.z - 0.5, g.x + 0.5, g.z + 0.5, g.y, g.y + 1.0, 4);
    this.jan = this.M.janelas; this.pal = this.M.paletes; this.gan = this.M.ganchos; this.arm = this.M.armarios; this.por = this.M.portoes;
    this.atores = [];
    const grupos = this.M.spawnS.slice(); const g1 = Math.floor(RND() * 5) * 2;
    for (let i = 0; i < 5; i++) {
      const sp = grupos[(g1 + (i < 3 ? 0 : 1)) % grupos.length];
      this.atores.push(this.novoAtor(i, false, SOBREVIVENTES[cfg.sobs[i]], sp[0] + (i % 3 - 1) * 0.9, sp[1] + (i % 2) * 0.9));
    }
    const mx = this.atores.reduce((s, a) => s + a.x, 0) / 5, mz = this.atores.reduce((s, a) => s + a.z, 0) / 5;
    const ks = this.M.spawnK.slice().sort((p, q) => Math.hypot(q[0] - mx, q[1] - mz) - Math.hypot(p[0] - mx, p[1] - mz))[0];
    this.K = this.novoAtor(5, true, ASSASSINOS[cfg.assassino], ks[0], ks[1]);
    this.atores.push(this.K);
    this.S = this.atores.slice(0, 5);
    this.K.mem = {}; this.K.caca = null; this.K.semVer = 99;
    if (this.K.ch.id === 'cacadora') this.K.poderCd = T_BESTA;
    const humanos = cfg.humanos || [cfg.jogador];
    for (const a of this.atores) if (!humanos.includes(a.id)) a.bot = { rp: 0, pensa: 0, kt: -99 };
    // dificuldade por bot: cfg.difs[0..4] = sobreviventes-bot na ordem, cfg.difs[5] = assassino-bot
    { const dd = cfg.difs || []; let bi = 0; for (const a of this.atores) if (a.bot) { const v = a.k ? dd[5] : dd[bi++]; a.dif = (v === 0 || v === 1 || v === 2) ? v : this.dif; } }
    const tag = (l, t) => l.forEach(o => o._t = t);
    tag(this.atores, 'a'); tag(this.ger, 'g'); tag(this.pal, 'p'); tag(this.jan, 'j'); tag(this.gan, 'h'); tag(this.arm, 'm'); tag(this.por, 'o');
  }
  novoAtor(id, k, ch, x, z) {
    return { id, k, ch, nome: ch.nome, x, z, y: 0, vy: 0, yaw: RND() * 6.28, vx: 0, vz: 0, sp: 0, st: 0, acao: null,
      cd: 0, lento: 0, lentoV: 0, atord: 0, pressa: 0, corre: 0, queda: 0, recup: 0, cura: 0, levanta: 0, sangra: T_SANGRA,
      estagio: 0, tg: 0, tentativas: 3, carregando: null, por: null, gancho: null, armario: null, debate: 0, teste: null, testeCd: 3,
      revelado: 0, poderCd: 6, mira: false, balas: 0, fase: 0, marcaT: 0, sangueT: 0, gemT: 3, lutaT: 3, vistoK: false, emCaca: false,
      in: { mx: 0, mz: 0, corre: true, agacha: false, acao: false, atk: false, atkSeg: false, poder: false, soltar: false, pitch: 0 } };
  }
  evento(tipo, o = {}) { this.ev.push(Object.assign({ tipo, t: this.t }, o)); }
  ruido(x, y, z, tipo) { this.ruidos.push({ x, y, z, tipo, t: this.t }); this.evento('ruido', { x, y, z, sub: tipo }); }
  livreParaAtor(a) { return a.st < 2 && !a.armario; }

  // ------------------------------------------------------------ passo
  passo(dt) {
    if (this.fim) return;
    this.t += dt;
    for (const a of this.atores) {
      a.cd -= dt; a.lento -= dt; a.atord -= dt; a.pressa -= dt; a.queda -= dt; a.recup -= dt; a.revelado -= dt; a.poderCd -= dt; a.testeCd -= dt;
      if (a.in.fila > 0 && !a.in.acao) { a.in.acao = true; a.in.fila--; } // toques recebidos pela rede, um por passo
      if (a.k && a.ch.id === 'cacadora' && !a.balas && a.poderCd <= 0) { a.balas = 1; this.evento('recarregou'); }
      this.atualizaAtor(a, dt);
    }
    for (const w of this.jan) w.bloq -= dt;
    this.separa();
    this.atualizaProjeteis(dt);
    this.atualizaGeradores(dt);
    this.atualizaSobreviventes(dt);
    this.deteccao(dt);
    this.fimDeJogo(dt);
    for (const a of this.atores) { const i = a.in; i.acao = i.atk = i.poder = i.soltar = false; }
    const lim = this.t - 10;
    if (this.marcas.length && this.marcas[0].t < lim) this.marcas = this.marcas.filter(m => m.t > lim);
    if (this.sangue.length && this.sangue[0].t < this.t - 14) this.sangue = this.sangue.filter(m => m.t > this.t - 14);
    if (this.ruidos.length && this.ruidos[0].t < this.t - 4) this.ruidos = this.ruidos.filter(m => m.t > this.t - 4);
  }

  atualizaAtor(a, dt) {
    if (a.st >= E.MORTO) return;
    const i = a.in;
    if (a.st === E.CARR) { // debatendo-se no ombro
      if (i.acao) a.debate += 0.045;
      if (i.debateCont) a.debate += dt * 0.06;
      if (a.debate >= 1) this.libertaCarregado(a.por, true);
      return;
    }
    if (a.st === E.GANCHO) {
      if (a.acao) this.processaAcao(a, dt);
      else if (i.acao && a.teste) this.respondeTeste(a);
      else if (i.acao && a.estagio === 1 && a.tentativas > 0) a.acao = { tipo: 'escapar', t: 0, dur: 1.0, trava: true };
      return;
    }
    if (a.acao) {
      if (i.acao && a.teste) this.respondeTeste(a);
      this.processaAcao(a, dt);
      if (a.acao && a.acao.trava) { this.fisica(a, dt, 0, 0, 0); return; }
    } else if (i.acao && !a.teste) this.iniciaAcao(a);
    if (a.mira && (a.acao || a.carregando || a.atord > 0)) a.mira = false;
    if (a.k && a.atord <= 0) {
      if (i.atk) this.ataque(a);
      if (i.poder) this.usaPoder(a);
      if (i.soltar && a.carregando && !a.acao) this.solta(a);
    }
    if (a.acao && a.acao.forca) return; // ataque/investida movem o ator sozinhos
    this.move(a, dt);
  }

  // ------------------------------------------------------------ movimento
  velocidade(a) {
    if (a.k) {
      if (a.atord > 0) return 0;
      if (a.lento > 0) return a.lentoV;
      if (a.mira) return 2.4;
      return a.carregando ? 4.6 : a.ch.vel;
    }
    if (a.recup > 0 || a.queda > 0) return 0.6;
    if (a.st === E.CAIDO) return this.K.acao && this.K.acao.tipo === 'pegar' && this.K.acao.alvo === a ? 0 : 0.7; // preso enquanto o assassino o pega
    if (a.pressa > 0) return 6.0;
    if (a.in.agacha) return 1.15;
    return a.in.corre ? 4.0 : 2.26;
  }
  move(a, dt) {
    let mx = a.in.mx, mz = a.in.mz, l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; l = 1; }
    if (l > 0.15 && !a.armario && !livre(a.x, a.z, a.y)) this.desprende(a); // preso dentro de parede/objeto (ex.: vaga do gerador): empurra para fora
    const v = this.velocidade(a) * (l > 0.15 ? 1 : 0);
    const vx = l > 0.01 ? mx / l * v : 0, vz = l > 0.01 ? mz / l * v : 0;
    if (a.k && typeof a.in.olhar === 'number') a.yaw = a.in.olhar; // 1ª pessoa: corpo segue a mira
    else if (l > 0.15) {
      const alvo = Math.atan2(mx, mz); let d = alvo - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      a.yaw += clamp(d, -dt * (a.k ? 9 : 14), dt * (a.k ? 9 : 14));
    }
    this.fisica(a, dt, vx, vz, v);
  }
  desprende(a) {
    for (let r = 0.05; r <= 1.5; r += 0.05) for (let k = 0; k < 16; k++) {
      const an = k * Math.PI / 8, x = a.x + Math.cos(an) * r, z = a.z + Math.sin(an) * r;
      if (livre(x, z, a.y) && Math.abs(chao(x, z, a.y) - a.y) < 0.4) { a.x = x; a.z = z; return true; }
    }
    return false;
  }
  fisica(a, dt, vx, vz, v) {
    const x0 = a.x, z0 = a.z, n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.2));
    for (let k = 0; k < n; k++) {
      const nx = a.x + vx * dt / n, nz = a.z + vz * dt / n;
      if (livre(nx, a.z, a.y)) a.x = nx;
      if (livre(a.x, nz, a.y)) a.z = nz;
    }
    a.vx = (a.x - x0) / dt; a.vz = (a.z - z0) / dt; a.sp = Math.hypot(a.vx, a.vz);
    a.fase += a.sp * dt * 1.6;
    a.corre = a.sp > 3.4 ? a.corre + dt : 0;
    const g = chao(a.x, a.z, a.y);
    if (a.y > g + 0.5 || a.vy > 0) {
      a.vy -= G * dt; a.y += a.vy * dt;
      if (a.y <= g) { if (a.vy < -6.5) { a.queda = a.k ? 0.6 : 0.4; this.evento('queda', { a: a.id }); } a.y = g; a.vy = 0; }
    } else { a.y = g; a.vy = 0; }
    return Math.hypot(a.x - x0, a.z - z0);
  }
  separa() {
    const L = this.atores.filter(a => a.st < E.CARR && !a.armario && !(a.acao && a.acao.tipo === 'pular') && a.st < 5);
    for (let p = 0; p < L.length; p++) for (let q = p + 1; q < L.length; q++) {
      const a = L[p], b = L[q]; if (Math.abs(a.y - b.y) > 1) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = (a.k || b.k) ? 0.75 : 0.6;
      if (d < m && d > 1e-4) {
        const e = (m - d) / 2, ux = dx / d, uz = dz / d;
        if (livre(a.x - ux * e, a.z - uz * e, a.y)) { a.x -= ux * e; a.z -= uz * e; }
        if (livre(b.x + ux * e, b.z + uz * e, b.y)) { b.x += ux * e; b.z += uz * e; }
      }
    }
  }

  // ------------------------------------------------------------ objetos próximos
  local(o, a) { // coordenadas do ator no referencial de uma janela/palete
    const dx = a.x - o.x, dz = a.z - o.z;
    return { n: dx * o.nx + dz * o.nz, l: dx * o.nz + dz * o.nx };
  }
  janelaPerto(a) {
    let m = null, md = 9;
    for (const w of this.jan) {
      if (Math.abs(a.y - w.y) > 0.6) continue;
      const c = this.local(w, a);
      if (Math.abs(c.l) < w.w / 2 + 0.25 && Math.abs(c.n) > 0.2 && Math.abs(c.n) < 1.4 && Math.abs(c.n) < md && distPouso(w, c.n >= 0 ? -1 : 1) >= 0) { md = Math.abs(c.n); m = w; }
    }
    return m;
  }
  paletePerto(a, estado) {
    let m = null, md = 9;
    for (const p of this.pal) {
      if (p.st !== estado || Math.abs(a.y - p.y) > 0.6) continue;
      const c = this.local(p, a), len = Math.max(p.x1 - p.x0, p.z1 - p.z0);
      if (Math.abs(c.l) < len / 2 + 0.35 && Math.abs(c.n) < 1.45 && Math.abs(c.n) < md) { md = Math.abs(c.n); m = p; }
    }
    return m;
  }
  vagaGerador(g, a) {
    let m = -1, md = 9;
    for (let k = 0; k < 4; k++) {
      if (g.ocup[k] && g.ocup[k] !== a) continue;
      const sx = g.x + [0.95, -0.95, 0, 0][k], sz = g.z + [0, 0, 0.95, -0.95][k];
      if (!livre(sx, sz, g.y, 0.2)) continue;
      const d = Math.hypot(a.x - sx, a.z - sz); if (d < md) { md = d; m = k; }
    }
    return m;
  }

  // Opções de interação contextual (usadas pela interface E pela validação)
  listaOpcoes(a) {
    if (a.st >= E.MORTO) return [];
    const L = []; a.k ? this.opcoesK(a, L) : this.opcoesS(a, L); return L;
  }
  opcoes(a) { return this.listaOpcoes(a)[0] || null; }
  opcoesS(a, L) {
    if (a.st === E.GANCHO) { if (a.teste) L.push({ tipo: 'teste', rot: 'Lutar!' }); else if (a.estagio === 1 && a.tentativas > 0) L.push({ tipo: 'escapar', rot: 'Tentar se soltar (' + a.tentativas + ')' }); return; }
    if (a.st === E.CARR) { L.push({ tipo: 'debater', rot: 'Debater-se!' }); if (L.length > 6) return; }
    if (a.armario) { L.push({ tipo: 'sair', rot: 'Sair do armário' }); if (L.length > 6) return; }
    if (a.st >= E.CAIDO) return;
    for (const o of this.S) if (o !== a && o.st === E.GANCHO && Math.hypot(a.x - o.gancho.hx, a.z - o.gancho.hz) < 1.7 && Math.abs(a.y - o.gancho.y) < 1) { L.push({ tipo: 'resgatar', alvo: o, rot: 'Resgatar ' + o.nome.split(' ')[0] }); if (L.length > 6) return; }
    for (const o of this.S) if (o !== a && o.st === E.CAIDO && dist2(a, o) < 1.5 && Math.abs(a.y - o.y) < 1) { L.push({ tipo: 'levantar', alvo: o, rot: 'Levantar ' + o.nome.split(' ')[0] }); if (L.length > 6) return; }
    const p = this.paletePerto(a, 0); if (p) { L.push({ tipo: 'derrubar', alvo: p, rot: 'Derrubar palete' }); if (L.length > 6) return; }
    const w = this.janelaPerto(a); if (w && !(w.bloq > 0)) { L.push({ tipo: 'pular', alvo: w, rot: 'Pular janela' }); if (L.length > 6) return; }
    const p2 = this.paletePerto(a, 1); if (p2 && Math.abs(this.local(p2, a).n) > 0.3) { L.push({ tipo: 'pular', alvo: p2, rot: 'Pular palete', pal: true }); if (L.length > 6) return; }
    if (this.energia) for (const g of this.por) if (!g.aberto && Math.hypot(a.x - g.sx, a.z - g.sz) < 1.5) { L.push({ tipo: 'portao', alvo: g, rot: 'Abrir portão' }); if (L.length > 6) return; }
    for (const g of this.ger) if (!g.feito && dist2(a, g) < 1.7 && Math.abs(a.y - g.y) < 1 && this.vagaGerador(g, a) >= 0) { L.push({ tipo: 'consertar', alvo: g, rot: 'Consertar gerador' }); if (L.length > 6) return; }
    for (const o of this.S) if (o !== a && o.st === E.FER && dist2(a, o) < 1.5 && Math.abs(a.y - o.y) < 1) { L.push({ tipo: 'curar', alvo: o, rot: 'Curar ' + o.nome.split(' ')[0] }); if (L.length > 6) return; }
    for (const m of this.arm) if (!m.ocup && Math.hypot(a.x - m.fx, a.z - m.fz) < 1.0 && Math.abs(a.y - m.y) < 1) { L.push({ tipo: 'esconder', alvo: m, rot: 'Esconder no armário' }); if (L.length > 6) return; }
    return;
  }
  opcoesK(k, L) {
    if (k.carregando) {
      for (const h of this.gan) if (!h.ocup && Math.hypot(k.x - h.x, k.z - h.z) < 2.0 && Math.abs(k.y - h.y) < 1.2) { L.push({ tipo: 'pendurar', alvo: h, rot: 'Pendurar no gancho' }); if (L.length > 6) return; }
      L.push({ tipo: null, rot: 'Leve até um gancho' }); return;
    }
    for (const o of this.S) if (o.st === E.CAIDO && dist2(k, o) < 1.7 && Math.abs(k.y - o.y) < 1) { L.push({ tipo: 'pegar', alvo: o, rot: 'Pegar ' + o.nome.split(' ')[0] }); if (L.length > 6) return; }
    for (const m of this.arm) if (Math.hypot(k.x - m.fx, k.z - m.fz) < 1.2 && Math.abs(k.y - m.y) < 1) { L.push({ tipo: 'abrirArm', alvo: m, rot: 'Abrir armário' }); if (L.length > 6) return; }
    const p = this.paletePerto(k, 1); if (p) { L.push({ tipo: 'quebrar', alvo: p, rot: 'Quebrar palete' }); if (L.length > 6) return; }
    const w = this.janelaPerto(k); if (w) { L.push({ tipo: 'pular', alvo: w, rot: 'Pular janela' }); if (L.length > 6) return; }
    for (const g of this.ger) if (!g.feito && !g.regr && g.p > 0 && dist2(k, g) < 1.9 && Math.abs(k.y - g.y) < 1 && !g.ocup.some(Boolean)) { L.push({ tipo: 'chutar', alvo: g, rot: 'Danificar gerador' }); if (L.length > 6) return; }
    return;
  }

  iniciaAcao(a) {
    const L = this.listaOpcoes(a), pf = a.in.pref;
    const o = pf ? L.find(x => x.tipo === pf.tipo && (!pf.alvo || x.alvo === pf.alvo)) : L[0];
    if (!o || !o.tipo) return false;
    const al = o.alvo;
    switch (o.tipo) {
      case 'resgatar': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 1.2, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); break;
      case 'levantar': case 'curar': a.acao = { tipo: o.tipo, alvo: al, t: 0, cont: true, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); break;
      case 'consertar': {
        const k = this.vagaGerador(al, a); if (k < 0) return false;
        al.ocup[k] = a; a.x = al.x + [0.95, -0.95, 0, 0][k]; a.z = al.z + [0, 0, 0.95, -0.95][k]; a.yaw = Math.atan2(al.x - a.x, al.z - a.z);
        a.acao = { tipo: o.tipo, alvo: al, vaga: k, t: 0, cont: true, trava: true }; break;
      }
      case 'portao': a.acao = { tipo: o.tipo, alvo: al, t: 0, cont: true, trava: true }; a.yaw = al.sinal < 0 ? Math.PI : 0; break;
      case 'derrubar': {
        const c = this.local(al, a), lado = c.n >= 0 ? 1 : -1;
        if (Math.abs(c.n) < 0.55) { const ax = al.x + al.nx * lado * 0.6, az = al.z + al.nz * lado * 0.6; if (livre(ax, az, a.y)) { a.x = ax; a.z = az; } }
        a.yaw = Math.atan2(-al.nx * lado, -al.nz * lado);
        a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 0.35, trava: true, feito: false }; break;
      }
      case 'pular': {
        const c = this.local(al, a), lado = c.n >= 0 ? 1 : -1, lat = clamp(c.l, -0.4, 0.4);
        const tx = al.nz, tz = al.nx;
        const poso = (sg, f) => { // ponto livre mais próximo do vão naquele lado (a parede ampliada/em células pode ser mais grossa que 0,75 m)
          for (let d = 0.75; d <= 1.9; d += 0.05) for (const l of [lat, 0]) { const x = al.x + al.nx * sg * d + tx * l, z = al.z + al.nz * sg * d + tz * l; if (livre(x, z, al.y)) return { x, z }; }
          return f;
        };
        const de = poso(lado, { x: al.x + al.nx * lado * 0.75 + tx * lat, z: al.z + al.nz * lado * 0.75 + tz * lat });
        const para = poso(-lado, { x: al.x - al.nx * lado * 0.8 + tx * lat, z: al.z - al.nz * lado * 0.8 + tz * lat });
        let dur, rap = false;
        if (a.k) dur = 1.7;
        else {
          const vn = -(a.vx * al.nx + a.vz * al.nz) * lado;
          rap = a.corre > 0.35 && vn > 2.6;
          dur = rap ? (o.pal ? 0.55 : 0.5) : (o.pal ? 1.0 : 1.15);
        }
        a.acao = { tipo: 'pular', alvo: al, pal: !!o.pal, de, para, y0: a.y, t: 0, dur, rap, trava: true };
        a.yaw = Math.atan2(para.x - de.x, para.z - de.z);
        if (rap) this.ruido(al.x, al.y, al.z, 'pulo');
        this.evento('pulo', { a: a.id, rap, pal: !!o.pal, x: al.x, y: al.y, z: al.z });
        if (!a.k && !o.pal) this.registraUsoJanela(al, a);
        break;
      }
      case 'esconder': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 0.8, trava: true }; al.ocup = a; al.porta = 1; this.evento('armario', { x: al.x, y: al.y, z: al.z }); if (a.corre > 0.3) this.ruido(al.x, al.y, al.z, 'armario'); break;
      case 'sair': a.acao = { tipo: o.tipo, alvo: a.armario, t: 0, dur: 0.7, trava: true }; a.armario.porta = 1; this.evento('armario', { x: a.x, y: a.y, z: a.z }); break;
      case 'escapar': a.acao = { tipo: o.tipo, t: 0, dur: 1.0, trava: true }; break;
      case 'pegar': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 1.2, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); break;
      case 'pendurar': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 1.0, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); break;
      case 'abrirArm': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 1.0, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); al.porta = 1; this.evento('armario', { x: al.x, y: al.y, z: al.z }); break;
      case 'quebrar': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 2.4, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); this.evento('quebrando', { x: al.x, y: al.y, z: al.z }); break;
      case 'chutar': a.acao = { tipo: o.tipo, alvo: al, t: 0, dur: 1.8, trava: true }; a.yaw = Math.atan2(al.x - a.x, al.z - a.z); break;
      default: return false;
    }
    return true;
  }

  cancela(a) {
    const ac = a.acao; if (!ac) return;
    if (ac.tipo === 'pular') { a.x = ac.para.x; a.z = ac.para.z; a.y = ac.y0; if (!livre(a.x, a.z, a.y)) { a.x = ac.de.x; a.z = ac.de.z; } }
    if (ac.tipo === 'consertar') ac.alvo.ocup[ac.vaga] = null;
    if (ac.tipo === 'esconder' && ac.alvo.ocup === a && !a.armario) ac.alvo.ocup = null;
    a.acao = null; a.teste = null;
  }

  processaAcao(a, dt) {
    const ac = a.acao; if (!ac) return; // a ação pode ter sido cancelada (ex.: errou o teste do gerador)
    ac.t += dt;
    const fimT = ac.dur && ac.t >= ac.dur;
    const mov = Math.hypot(a.in.mx, a.in.mz) > 0.35;
    switch (ac.tipo) {
      case 'consertar': case 'curar': case 'levantar': case 'portao': {
        const al = ac.alvo;
        let ok = !mov && a.st < E.CAIDO;
        if (ac.tipo === 'consertar') ok = ok && !al.feito;
        if (ac.tipo === 'curar') ok = ok && al.st === E.FER && dist2(a, al) < 1.8;
        if (ac.tipo === 'levantar') ok = ok && al.st === E.CAIDO && dist2(a, al) < 1.8;
        if (ac.tipo === 'portao') ok = ok && !al.aberto;
        if (!ok) { this.cancela(a); return; }
        if (ac.tipo === 'curar') al.cura += dt / T_CURA * this.eficiencia(al, 'curar');
        if (ac.tipo === 'levantar') al.levanta += dt / T_LEVANTA * this.eficiencia(al, 'levantar');
        if (ac.tipo === 'portao') { al.p += dt / T_PORTAO; if (al.p >= 1) this.abrePortao(al); }
        if (ac.tipo !== 'portao' && !a.teste && a.testeCd <= 0 && RND() < dt * 0.09) this.criaTeste(a, ac.tipo === 'consertar' ? 'ger' : 'cura');
        return;
      }
      case 'pular': {
        const f = clamp(ac.t / ac.dur, 0, 1);
        a.x = lerp(ac.de.x, ac.para.x, f); a.z = lerp(ac.de.z, ac.para.z, f);
        a.y = ac.y0 + Math.sin(f * Math.PI) * (ac.pal ? 0.6 : 0.95);
        if (fimT) {
          a.x = ac.para.x; a.z = ac.para.z; a.y = ac.y0; a.acao = null;
          if (!livre(a.x, a.z, a.y)) { a.x = ac.de.x; a.z = ac.de.z; }
        }
        return;
      }
      case 'derrubar':
        if (!ac.feito && ac.t > 0.15) { ac.feito = true; this.derrubaPalete(ac.alvo, a); }
        if (fimT) a.acao = null;
        return;
      case 'atacar': return this.processaAtaque(a, dt);
    }
    if (!fimT) return;
    a.acao = null;
    const al = ac.alvo;
    switch (ac.tipo) {
      case 'resgatar': if (al.st === E.GANCHO) this.desengancha(al, a); break;
      case 'esconder': if (a.st < E.CAIDO) { a.armario = al; a.x = al.x; a.z = al.z; } else al.ocup = null; al.porta = 0; break;
      case 'sair': { a.armario = null; al.ocup = null; a.x = al.fx; a.z = al.fz; al.porta = 0; break; }
      case 'escapar':
        a.tentativas--;
        if (RND() < 0.04) { this.desengancha(a, null); this.evento('aviso', { msg: a.nome + ' se soltou sozinho!' }); }
        else { a.tg -= 10; this.evento('falhaEscape', { a: a.id }); if (a.tg <= 0) this.avancaEstagio(a); }
        break;
      case 'pegar': if (al.st === E.CAIDO && dist2(a, al) < 2.6) this.carrega(a, al); break;
      case 'pendurar': if (a.carregando && !al.ocup) this.pendura(a, al); break;
      case 'abrirArm': {
        al.porta = 0;
        const v = al.ocup;
        if (v && v.armario === al) { v.armario = null; al.ocup = null; v.x = al.fx; v.z = al.fz; this.carrega(a, v); this.evento('aviso', { msg: v.nome + ' foi arrancado do armário!' }); }
        break;
      }
      case 'quebrar': if (al.st === 1) { al.st = 2; escava(al.x0, al.z0, al.x1, al.z1, al.y, al.y + 1.05); this.evento('palQuebrada', { x: al.x, y: al.y, z: al.z }); } break;
      case 'chutar': if (!al.feito && al.p > 0) { al.p = Math.max(0, al.p - 0.05); al.regr = true; this.evento('chute', { x: al.x, y: al.y, z: al.z }); } break;
    }
  }
  eficiencia(alvo, tipo) {
    let n = 0; for (const o of this.S) if (o.acao && o.acao.tipo === tipo && o.acao.alvo === alvo) n++;
    return n <= 1 ? 1 : [1, 1, 0.85, 0.75, 0.65][Math.min(4, n)];
  }

  // ------------------------------------------------------------ janelas e paletes
  registraUsoJanela(w, a) {
    if (!(this.K.caca === a || dist2(this.K, a) < 16)) return;
    w.usos = w.usos.filter(u => this.t - u.t < 25);
    w.usos.push({ t: this.t, a: a.id });
    if (w.usos.filter(u => u.a === a.id).length >= 3) { w.bloq = 15; w.usos = []; this.evento('janelaBloq', { x: w.x, y: w.y, z: w.z }); }
  }
  derrubaPalete(p, quem) {
    p.st = 1; p.t = this.t;
    const len = Math.max(p.x1 - p.x0, p.z1 - p.z0);
    const k = this.K, c = this.local(p, k);
    let atordoou = false;
    if (Math.abs(c.l) < len / 2 + 0.3 && Math.abs(c.n) < 0.85 && Math.abs(k.y - p.y) < 1 && !(k.acao && k.acao.tipo === 'pular')) {
      atordoou = true;
      if (k.carregando) this.libertaCarregado(k, false);
      this.cancela(k); k.acao = { tipo: 'atordoado', t: 0, dur: 2.0, trava: true }; k.atord = 2.0;
      this.evento('atordoado', { x: k.x, y: k.y, z: k.z, msg: 'Assassino atordoado pela palete!' });
    }
    pinta(p.x0, p.z0, p.x1, p.z1, p.y, p.y + 1.0, 5);
    // empurra quem ficou dentro da faixa da palete para o próprio lado
    const ql = this.local(p, quem).n >= 0 ? 1 : -1;
    for (const a of this.atores) {
      if (a.st >= E.CARR || a.armario || Math.abs(a.y - p.y) > 1) continue;
      const cc = this.local(p, a); if (Math.abs(cc.l) > len / 2 + 0.35 || Math.abs(cc.n) > 0.6) continue;
      const lado = a === k ? -ql : (cc.n >= 0 ? 1 : -1) * (a === quem ? 0 : 1) || ql;
      a.x = p.x + p.nx * lado * 0.65 + p.nz * cc.l; a.z = p.z + p.nz * lado * 0.65 + p.nx * cc.l;
    }
    this.ruido(p.x, p.y, p.z, 'palete');
    this.evento('palete', { x: p.x, y: p.y, z: p.z, atordoou });
  }

  // ------------------------------------------------------------ ataque e poder
  ataque(k) {
    if (k.mira) return this.atira(k);
    if (k.cd > 0 || k.acao || k.carregando || k.lento > 0) return;
    k.acao = { tipo: 'atacar', t: 0, fase: 0, forca: true };
    this.evento('swing', { x: k.x, y: k.y, z: k.z });
  }
  alvoAtaque(k, alc, cone) {
    let m = null, md = 9;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    for (const s of this.S) {
      if (s.st > E.FER || s.armario || Math.abs(s.y - k.y) > 1.3) continue;
      const dx = s.x - k.x, dz = s.z - k.z, d = Math.hypot(dx, dz);
      if (d > alc || d < 0.01) continue;
      if ((dx * fx + dz * fz) / d < Math.cos(cone) && d > 0.7) continue;
      if (!visao(k.x, k.y + 1.2, k.z, s.x, s.y + 1.0, s.z)) continue;
      if (d < md) { md = d; m = s; }
    }
    return m;
  }
  processaAtaque(k, dt) {
    const ac = k.acao, segura = k.in.atkSeg;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    // pequena correção de mira durante a investida
    const l = Math.hypot(k.in.mx, k.in.mz);
    if (typeof k.in.olhar === 'number') { let d = k.in.olhar - k.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); k.yaw += clamp(d, -dt * 3, dt * 3); }
    else if (l > 0.2) { let d = Math.atan2(k.in.mx, k.in.mz) - k.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); k.yaw += clamp(d, -dt * 3, dt * 3); }
    const P = k.ch.soco ? PUNHO : GOLPE;
    if (ac.fase === 0) { this.fisica(k, dt, fx * P.v0, fz * P.v0, P.v0); if (ac.t > P.t0) { ac.fase = 1; ac.t1 = ac.t; } return; }
    const lt = ac.t - ac.t1;
    this.fisica(k, dt, fx * P.v1, fz * P.v1, P.v1);
    const s = this.alvoAtaque(k, P.alc, 0.85);
    if (s) { this.acerta(s, k); k.acao = null; k.lento = P.lh; k.lentoV = P.lvh; k.cd = P.lh; return; }
    if (lt > P.tmax || (!segura && lt > P.tr)) { k.acao = null; k.lento = P.lm; k.lentoV = P.lvm; k.cd = P.lm; this.evento('erro', { x: k.x, y: k.y, z: k.z }); }
  }
  acerta(s, k) {
    if (s.acao) this.cancela(s);
    s.teste = null;
    if (s.st === E.SAUD) { s.st = E.FER; s.pressa = 2.0; s.cura = 0; this.evento('golpe', { a: s.id, x: s.x, y: s.y, z: s.z, st: 1 }); }
    else { s.st = E.CAIDO; s.levanta = 0; s.pressa = 0; this.evento('golpe', { a: s.id, x: s.x, y: s.y, z: s.z, st: 2, msg: s.nome + ' caiu!' }); }
  }
  usaPoder(k) {
    if (k.ch.id === 'cacadora') { // besta: aperta para entrar/sair da mira
      if (k.mira) { k.mira = false; return; }
      if (!k.balas || k.acao || k.carregando || k.lento > 0) return;
      k.mira = true; return;
    }
    if (k.poderCd > 0 || k.acao || k.carregando || k.lento > 0) return;
    {
      k.poderCd = 22; let n = 0;
      for (const s of this.S) if (s.st < E.MORTO && s.st !== E.FUGIU && dist2(s, k) < 32) { s.revelado = 5; n++; }
      this.evento('pulso', { x: k.x, y: k.y, z: k.z, msg: 'Pulso: ' + n + ' revelado(s)' });
    }
  }

