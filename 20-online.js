// =====================================================================
// 9. ONLINE — conexão com o servidor.js, sala online, envio de intenções,
//    espelho do estado, previsão do próprio movimento e suavização dos outros.
//    O cliente nunca decide resultado: só mostra o que o servidor manda.
// =====================================================================
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ON = {
  ws: null, sala: null, ativo: false, pronto: false, seq: 0, taps: { a: 0, k: 0, p: 0, r: 0 }, envT: 0, ultEnv: '',
  rtt: 0, tsv: 0, lt: 0, hist: [], enviados: new Map(), acc: 0, prevendo: false, primeiro: false, ultMsg: 0,

  guarda(k, v) { try { localStorage.setItem('ds_' + k, v); } catch (e) { } },
  le(k) { try { return localStorage.getItem('ds_' + k) || ''; } catch (e) { return ''; } },
  status(m, erro) { const s = $('oStatus'); s.textContent = m; s.classList.toggle('erro', !!erro); },
  envia(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },

  abreTela() {
    J.tela = 'online'; mostra('tOnline'); ajustaBotoes();
    $('oNome').value = this.le('nome');
    const salvo = this.le('serv'), aqui = /^https?:$/.test(location.protocol) ? location.host : '';
    $('oServ').value = aqui || salvo;
    this.status(aqui ? '' : 'Digite o endereço do servidor (ex.: distrito-sombrio.onrender.com).');
    if (this.ws && this.ws.readyState <= 1) this.ws.close();
  },
  url() {
    let s = $('oServ').value.trim().replace(/\/+$/, '');
    if (!s) return null;
    if (/^wss?:\/\//.test(s)) return s;
    if (/^https:\/\//.test(s)) return 'wss://' + s.slice(8);
    if (/^http:\/\//.test(s)) return 'ws://' + s.slice(7);
    const local = /^(localhost|\d+\.\d+\.\d+\.\d+)(:\d+)?$/.test(s); // IP da rede de casa
    if (location.protocol === 'https:' || !local) return 'wss://' + s;    // ex.: meu-jogo.onrender.com
    if (!/:\d+$/.test(s) && !/^https?:$/.test(location.protocol)) s += ':8080';
    return 'ws://' + s;
  },
  conecta(acao) {
    const nome = $('oNome').value.trim(), cod = $('oCod').value.trim().toUpperCase();
    if (acao === 'entrar' && cod.length !== 4) return this.status('Digite o código de 4 letras da sala.', true);
    const url = this.url(); if (!url) return this.status('Digite o endereço do servidor (ex.: 192.168.0.10:8080).', true);
    this.guarda('nome', nome); this.guarda('serv', $('oServ').value.trim());
    if (location.protocol === 'https:' && url.startsWith('ws://')) return this.status('Esta página está em HTTPS e o navegador bloqueia conexões sem criptografia. Abra o jogo pelo endereço http://… mostrado no terminal do servidor.', true);
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.status('Conectando a ' + url.replace(/^wss?:\/\//, '') + '…');
    let ws;
    try { ws = new WebSocket(url); } catch (e) { return this.status('Endereço inválido.', true); }
    this.ws = ws; let abriu = false;
    ws.onopen = () => { abriu = true; this.envia(acao === 'criar' ? { t: 'criar', nome } : { t: 'entrar', nome, sala: cod }); this.status('Conectado.'); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.ultMsg = performance.now(); this.recebe(m); };
    ws.onerror = () => { };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null; this.sala = null;
      if (!abriu) { this.status('Não foi possível conectar. Confira o endereço. No Render gratuito, o servidor pode estar dormindo: abra o link do jogo, espere carregar (cerca de 1 minuto) e tente de novo.', true); return; }
      const estava = J.online || J.tela === 'sala';
      this.encerra();
      if (estava) { this.abreTela(); this.status('A conexão com o servidor caiu.', true); }
    };
  },
  encerra() {
    J.online = false; this.ativo = false; this.pronto = false; this.sala = null;
    $('ping').style.display = 'none'; $('carregando').style.display = 'none';
  },
  sai() { this.envia({ t: 'sair' }); if (this.ws) { const w = this.ws; this.ws = null; w.onclose = null; setTimeout(() => w.close(), 50); } this.encerra(); J.pausa = false; J.tela = 'menu'; mostra('tMenu'); ajustaBotoes(); cenaSala(); },

  recebe(m) {
    switch (m.t) {
      case 'sala': {
        const novo = !this.sala; this.sala = m;
        const eu = m.jog.find(j => j.id === m.voce);
        if (eu) { J.papel = eu.papel; if (eu.papel) J.escK = eu.ch; else J.escS = eu.ch; }
        J.dif = m.dif;
        const k = m.jog.find(j => j.papel === 1); J.kBot = k ? k.ch : 0;
        if (J.tela === 'online' || J.tela === 'sala' || (novo && J.tela !== 'jogo' && J.tela !== 'fim')) this.mostraSala();
        break;
      }
      case 'erro': if (J.tela === 'online') this.status(m.msg, true); else notificaSala(m.msg); break;
      case 'aviso': if (J.tela === 'jogo') notifica(esc(m.msg)); else notificaSala(m.msg); break;
      case 'saiu': break;
      case 'inicio': this.inicia(m); break;
      case 'est': this.estado(m); break;
      case 'ping': this.rtt = m.rtt; this.envia({ t: 'pong', c: m.c }); break;
    }
  },
  mostraSala() {
    J.tela = 'sala'; J.sv = null; J.eu = null; J.online = false; this.ativo = false;
    mostra('tSala'); ajustaBotoes(); montaSala(); cenaSala();
  },

  // ------------------------------------------------ início da partida: espelho com a mesma semente
  inicia(m) {
    $('carregando').style.display = 'grid'; $('carregando').textContent = 'Entrando no Setor 09…'; mostra('');
    this.ativo = false; this.pronto = false;
    setTimeout(() => {
      const sv = J.sv = new Servidor(Object.assign({}, m.cfg, { jogador: m.ator }));
      sv.online = true; J.eu = sv.atores[m.ator]; J.nomes = m.nomes || {};
      if (m.hash && hashMapa() !== m.hash) setTimeout(() => notifica('Aviso: o mapa deste aparelho saiu diferente do servidor (navegador incompatível?). Colisões podem divergir.'), 3000);
      R.montaCenario(sv);
      J.online = true; J.telaFim = false;
      J.tela = 'jogo'; J.pausa = false; J.vel = 1; J.fimT = -1; J.esp = null; J.notifs = []; J.flash = []; J.acc = 0; J.texto = {};
      J.cam.th = J.eu.yaw + Math.PI; J.cam.ph = 0.3; IN.ag = false; IN.cor = false; $('bAg').classList.remove('on'); $('bCorre').classList.remove('on');
      Object.assign(this, { seq: 0, envT: 0, ultEnv: '', tsv: 0, lt: 0, hist: [], acc: 0, prevendo: false, primeiro: true, ativo: true });
      this.taps = { a: 0, k: 0, p: 0, r: 0 }; this.enviados.clear();
      this.pronto = true;
      $('carregando').textContent = 'Aguardando os outros jogadores…';
      this.envia({ t: 'pronto' });
      ajustaBotoes();
    }, 40);
  },

  // ------------------------------------------------ estado vindo do servidor
  estado(s) {
    if (!this.pronto || !J.sv) return;
    const sv = J.sv, eu = J.eu;
    if (this.primeiro) {
      this.primeiro = false; this.tsv = s.tm; $('carregando').style.display = 'none';
      notifica(eu.k ? 'Cace os 5 sobreviventes. Pendure-os nos ganchos.' : 'Conserte 5 dos 7 geradores e fuja. O assassino está no setor.');
      $('dica').textContent = eu.k ? 'Siga as marcas vermelhas · Atacar = bote' : 'Toque em Ação perto de geradores, janelas e paletes';
      setTimeout(() => $('dica').textContent = '', 9000);
      ajustaBotoes();
    }
    const velhas = sv.atores.map(a => a.acao);
    const ex = eu.x, ey = eu.y, ez = eu.z, ew = eu.yaw;
    sv.aplica(s, eu);
    const agora = performance.now();
    sv.atores.forEach((a, i) => {
      a.rcv = agora;
      const v = velhas[i], n = a.acao; // mantém o relógio local da animação para não "pular" a cada pacote
      if (v && n && v.tipo === n.tipo && v.alvo === n.alvo) n.t = v.t + (n.t - v.t) * 0.35;
    });
    if (this.prevendo) { eu.x = ex; eu.y = ey; eu.z = ez; eu.yaw = ew; this.reconcilia(s); }
    // relógio do servidor estimado (para os testes de habilidade e animações)
    const est = s.tm + (this.rtt || 0) / 2000, err = est - this.tsv;
    this.tsv = Math.abs(err) > 0.4 ? est : this.tsv + err * 0.1;
    if (s.ev) for (const e of s.ev) sv.ev.push(e);
  },
  // compara onde o servidor diz que eu estava com onde eu previ estar no mesmo instante
  reconcilia(s) {
    const eu = J.eu, ltEnv = this.enviados.get(s.sq);
    if (ltEnv === undefined) return;
    for (const k of this.enviados.keys()) if (k < s.sq) this.enviados.delete(k);
    const alvo = ltEnv + (s.se || 0);
    let h = null; for (const e of this.hist) { if (e.lt <= alvo) h = e; else break; }
    if (!h) return;
    const dx = eu.sx - h.x, dz = eu.sz - h.z, dy = eu.sy - h.y, d = Math.hypot(dx, dz);
    if (d > 2 || Math.abs(dy) > 1.2) { // divergiu demais: assume o servidor
      eu.x = eu.sx; eu.y = eu.sy; eu.z = eu.sz; this.hist.length = 0; return;
    }
    if (d < 0.02) return;
    const f = d > 0.6 ? 0.5 : 0.2, cx = dx * f, cz = dz * f;
    if (livre(eu.x + cx, eu.z + cz, eu.y)) { eu.x += cx; eu.z += cz; for (const e of this.hist) { e.x += cx; e.z += cz; } }
  },

  // ------------------------------------------------ a cada quadro
  quadro(dt) {
    const sv = J.sv, eu = J.eu;
    if (!this.ativo || this.primeiro) return;
    this.tsv += dt; sv.t = this.tsv; this.lt += dt;
    const i = eu.in;
    if (!J.pausa && !sv.fim) entrada(); else { i.mx = i.mz = 0; i.acao = i.atk = i.poder = i.soltar = i.atkSeg = false; }
    if (i.acao) this.taps.a++; if (i.atk) this.taps.k++; if (i.poder) this.taps.p++; if (i.soltar) this.taps.r++;
    i.acao = i.atk = i.poder = i.soltar = false;
    this.preve(dt);
    // intenção: manda quando muda (até 30/s), na hora em caso de toque, e um "estou aqui" a cada 0,25 s
    this.envT -= dt;
    const r = v => Math.round(v * 100) / 100;
    const msg = { mx: r(i.mx), mz: r(i.mz), c: i.corre ? 1 : 0, g: i.agacha ? 1 : 0, s: i.atkSeg ? 1 : 0 };
    if (eu.k && typeof i.olhar === 'number') { msg.o = r(i.olhar); msg.q = r(i.pitch || 0); }
    const chave = JSON.stringify(msg), T = this.taps, toque = T.a || T.k || T.p || T.r;
    if (toque || (this.envT <= 0 && chave !== this.ultEnv) || this.envT < -0.22) {
      msg.t = 'in'; msg.n = ++this.seq; msg.a = T.a; msg.k = T.k; msg.p = T.p; msg.r = T.r;
      this.envia(msg); this.enviados.set(this.seq, this.lt);
      this.ultEnv = chave; this.envT = 1 / 30; T.a = T.k = T.p = T.r = 0;
    }
    // os outros (e eu, quando uma ação me move): seguem o servidor com suavização
    for (const a of sv.atores) {
      if (a === eu && this.prevendo) continue;
      this.suaviza(a, dt);
    }
    for (const a of sv.atores) if (a.acao && a.acao.dur) a.acao.t = Math.min(a.acao.dur, a.acao.t + dt);
    for (const a of sv.atores) if (a.k) a.poderCd -= dt;
    for (const q of sv.proj) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } // virotes entre um pacote e outro
    const p = $('ping'); p.style.display = 'block'; p.textContent = Math.round(this.rtt) + ' ms';
    if (performance.now() - this.ultMsg > 5000) { p.textContent = 'sem resposta do servidor…'; }
  },
  preve(dt) {
    const sv = J.sv, eu = J.eu;
    const pode = eu.st < E.CARR && !eu.armario && !(eu.acao && (eu.acao.trava || eu.acao.forca)) && !(eu.k && eu.atord > 0) && !sv.fim;
    if (!pode) { this.prevendo = false; this.acc = 0; this.hist.length = 0; return; }
    if (!this.prevendo) { this.prevendo = true; eu.x = eu.sx; eu.y = eu.sy; eu.z = eu.sz; this.hist.length = 0; }
    this.acc += dt;
    while (this.acc >= 1 / 60) { sv.move(eu, 1 / 60); this.acc -= 1 / 60; }
    this.hist.push({ lt: this.lt, x: eu.x, y: eu.y, z: eu.z });
    if (this.hist.length > 240) this.hist.splice(0, this.hist.length - 240);
  },
  suaviza(a, dt) {
    if (a.sx === undefined) return;
    const idade = Math.min(0.1, (performance.now() - (a.rcv || 0)) / 1000);
    const parado = a.st >= E.CARR || a.armario || (a.acao && a.acao.trava && a.acao.tipo !== 'pular');
    const tx = a.sx + (parado ? 0 : a.vx * idade), tz = a.sz + (parado ? 0 : a.vz * idade);
    const d = Math.hypot(tx - a.x, tz - a.z), k = Math.min(1, dt * 14);
    if (d > 3 || Math.abs(a.sy - a.y) > 2) { a.x = tx; a.y = a.sy; a.z = tz; }
    else { a.x += (tx - a.x) * k; a.z += (tz - a.z) * k; a.y += (a.sy - a.y) * Math.min(1, dt * 18); }
    let dw = a.sw - a.yaw; dw = Math.atan2(Math.sin(dw), Math.cos(dw)); a.yaw += dw * Math.min(1, dt * 12);
    a.fase += a.sp * dt * 1.6;
  }
};

function notificaSala(m) { const d = $('salaInfo'); d.style.display = 'block'; d.innerHTML = '<b style="color:#ff7a6e">' + esc(m) + '</b>'; clearTimeout(notificaSala.t); notificaSala.t = setTimeout(() => montaSala(), 3500); }

$('mOnline').onclick = () => { Som.inicia(); ON.abreTela(); };
$('oCriar').onclick = () => ON.conecta('criar');
$('oEntrar').onclick = () => ON.conecta('entrar');
$('oVoltar').onclick = () => { if (ON.ws) ON.sai(); else { J.tela = 'menu'; mostra('tMenu'); cenaSala(); } };
$('oCod').addEventListener('keydown', e => { if (e.key === 'Enter') ON.conecta('entrar'); });

// ---------------------------------------------------------- tela cheia automática
// Os navegadores só permitem tela cheia após um toque/tecla do jogador: o primeiro toque em qualquer lugar ativa.
const TC = { ok: false };
function telaCheia() {
  if (TC.ok) return;
  const d = document.documentElement, fs = d.requestFullscreen || d.webkitRequestFullscreen;
  if (!fs || document.fullscreenElement || document.webkitFullscreenElement) { TC.ok = true; return; }
  try {
    const p = fs.call(d, { navigationUI: 'hide' });
    const bom = () => { TC.ok = true; try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } };
    if (p && p.then) p.then(bom, () => { }); else bom();
  } catch (e) { }
}
addEventListener('pointerup', telaCheia, true);
addEventListener('keydown', e => { if (e.key !== 'Escape') telaCheia(); }, true);

