// ---------------------------------------------------------- câmera
function camera(foco) {
  const e = J.eu, th = J.cam.th, ph = J.cam.ph;
  if (e.armario) { const m = e.armario; return { fov: 1.0, eye: [m.x + m.dx * 0.15, m.y + 1.6, m.z + m.dz * 0.15], alvo: [m.x + m.dx * 3, m.y + 1.4, m.z + m.dz * 3] }; }
  if (foco === e && e.k) { // assassino: 1ª pessoa
    const pit = clamp(0.3 - ph, -0.9, 0.65), fx = -Math.sin(th), fz = -Math.cos(th);
    const eye = [e.x + fx * 0.22, e.y + 1.9, e.z + fz * 0.22];
    J.fov = lerp(J.fov || 1.15, e.mira ? 0.6 : 1.15, 0.25);
    return { fov: J.fov, eye, alvo: [eye[0] + fx * Math.cos(pit), eye[1] + Math.sin(pit), eye[2] + fz * Math.cos(pit)] };
  }
  const alt = foco.k ? 1.95 : foco.st === E.CAIDO ? 0.7 : foco.in && foco.in.agacha ? 1.15 : 1.5;
  const tg = [foco.x, foco.y + alt, foco.z];
  const d = foco.k ? 4.3 : 3.7, rx = Math.cos(th), rz = -Math.sin(th), lado = 0.45;
  const dx = Math.sin(th) * Math.cos(ph) * d + rx * lado, dy = Math.sin(ph) * d, dz = Math.cos(th) * Math.cos(ph) * d + rz * lado;
  let f = 1; const n = 24;
  for (let k = 1; k <= n; k++) { const s = k / n, px = tg[0] + dx * s, py = tg[1] + dy * s, pz = tg[2] + dz * s; if (solido(ci(px), ci(pz), py - 0.25, py + 0.25)) { f = Math.max(0.12, (k - 1.6) / n); break; } }
  const eye = [tg[0] + dx * f, tg[1] + dy * f, tg[2] + dz * f];
  return { fov: 1.05, eye, alvo: [tg[0] + rx * lado * f, tg[1] - 0.1, tg[2] + rz * lado * f] };
}

// ---------------------------------------------------------- HUD
const ICONE = ['❤', '🩸', '⬇', '⤴', '⚓', '☠', '🚪'];
function hud(t) {
  const sv = J.sv, eu = J.eu;
  const feitos = sv.ger.filter(g => g.feito).length;
  htm('hGer', `<b>${sv.energia ? '⚡' : 5 - feitos}</b><small>${sv.energia ? 'Portões energizados' : 'Geradores restantes'}</small><span class="gs">${sv.ger.map(g => `<i class="${g.feito ? 'f' : ''}"><u style="height:${g.feito ? 100 : 0}%"></u></i>`).join('')}</span>`);
  htm('hSob', sv.S.map(s => {
    const pips = [1, 2].map(k => `<i class="${s.estagio >= k ? 'on' : ''}"></i>`).join('');
    const bar = s.st === E.GANCHO ? `<span class="tb" style="right:${10 + 92 * (1 - s.tg / T_GANCHO)}px"></span>` : '';
    return `<div class="sb ${s === eu ? 'eu' : ''} ${s.st >= E.MORTO ? 'm' : ''}"><span class="ic" style="background:${css(s.ch.camisa)}">${ICONE[s.st]}</span>${s.nome.split(' ')[0]}${s === eu ? ' (você)' : J.online && J.nomes[s.id] ? ' · ' + esc(J.nomes[s.id]) : ''}<span class="pips">${pips}</span>${bar}</div>`;
  }).join(''));
  // ação contextual
  let rot = '', pr = -1;
  const op = eu.st < E.MORTO ? sv.opcoes(eu) : null;
  const ac = eu.acao;
  if (ac && ac.cont) {
    const al = ac.alvo;
    pr = ac.tipo === 'consertar' ? al.p : ac.tipo === 'curar' ? al.cura : ac.tipo === 'levantar' ? al.levanta : al.p;
    rot = { consertar: 'Consertando', curar: 'Curando', levantar: 'Levantando', portao: 'Abrindo portão' }[ac.tipo] + ' · mova-se para parar';
  } else if (ac && ac.dur) { rot = { pular: 'Pulando', derrubar: 'Derrubando', resgatar: 'Resgatando', esconder: 'Escondendo', sair: 'Saindo', escapar: 'Tentando se soltar', pegar: 'Pegando', pendurar: 'Pendurando', quebrar: 'Quebrando palete', chutar: 'Danificando gerador', abrirArm: 'Abrindo armário', atordoado: 'Atordoado' }[ac.tipo] || ''; pr = ac.t / ac.dur; }
  else if (eu.st === E.CARR) { rot = 'Debata-se! Toque Ação repetidamente'; pr = eu.debate; }
  else if (eu.st === E.GANCHO) { rot = (eu.estagio === 2 ? 'Fase de luta — acerte os testes! ' : 'No gancho · estágio 1 · ') + Math.ceil(eu.tg) + 's'; pr = eu.tg / T_GANCHO; }
  else if (eu.st === E.CAIDO) { rot = 'Caído — levantando sozinho em ' + Math.ceil((1 - eu.levanta) * T_SOZINHO) + 's · um aliado pode te levantar mais rápido'; pr = eu.levanta; }
  else if (eu.armario) rot = 'Escondido no armário';
  else if (eu.k && eu.carregando) rot = op && op.tipo ? '' : 'Leve até um gancho (brancos)';
  txt('hRot', rot);
  $('hBarra').style.display = pr >= 0 ? 'block' : 'none'; if (pr >= 0) $('hBarra').firstChild.style.width = clamp(pr, 0, 1) * 100 + '%';
  const b = $('bAcao'), teste = eu.teste && sv.t >= eu.teste.ini - 0.55;
  const rb = teste ? 'TESTE!' : op && op.tipo ? op.rot : eu.st === E.CARR ? 'Debater-se!' : '—';
  txt('bAcao', rb); b.classList.toggle('vazio', rb === '—'); b.classList.toggle('teste', !!teste);
  if (eu.k) {
    let lbl, cd = eu.poderCd > 0 || !!eu.carregando;
    if (eu.ch.id === 'cacadora') { lbl = eu.mira ? 'Cancelar' : eu.balas ? 'Mirar' : 'Besta ' + Math.ceil(Math.max(0, eu.poderCd)) + 's'; cd = (!eu.mira && !eu.balas) || !!eu.carregando; }
    else lbl = eu.poderCd > 0 ? eu.ch.poder + ' ' + Math.ceil(eu.poderCd) + 's' : eu.ch.poder;
    txt('bPoder', lbl); $('bPoder').classList.toggle('cd', cd); txt('bAtk', eu.mira ? 'Atirar' : 'Atacar');
    $('bSoltar').style.display = eu.carregando && !J.pausa ? 'block' : 'none';
    $('bAtk').style.opacity = !eu.mira && (eu.cd > 0 || eu.carregando) ? 0.45 : 1;
  }
  $('mira').style.display = eu.k && eu.mira && !J.pausa && !sv.fim ? 'block' : 'none';
  $('bAg').style.display = !eu.k && eu.st < E.CAIDO && !J.pausa ? 'block' : 'none';
  $('bCorre').style.display = $('bAg').style.display;
  $('bAcao').style.display = eu.st < E.MORTO && !J.pausa ? 'block' : 'none';
  // teste de habilidade
  const tc = $('hTeste');
  if (teste) {
    tc.style.display = 'block'; const g = tc.getContext('2d'), T = eu.teste, a0 = -Math.PI / 2, A = f => a0 + f * Math.PI * 2;
    g.clearRect(0, 0, 300, 300); g.lineWidth = 14;
    g.strokeStyle = '#ffffff40'; g.beginPath(); g.arc(150, 150, 110, 0, 7); g.stroke();
    g.strokeStyle = '#f2eee4'; g.beginPath(); g.arc(150, 150, 110, A(T.z0), A(T.z0 + T.zl)); g.stroke();
    g.strokeStyle = '#e2b04a'; g.lineWidth = 20; g.beginPath(); g.arc(150, 150, 110, A(T.z0), A(T.z0 + T.gl)); g.stroke();
    if (sv.t >= T.ini) { const f = (sv.t - T.ini) / T.dur, a = A(f); g.strokeStyle = '#ff3b30'; g.lineWidth = 6; g.beginPath(); g.moveTo(150 + Math.cos(a) * 70, 150 + Math.sin(a) * 70); g.lineTo(150 + Math.cos(a) * 132, 150 + Math.sin(a) * 132); g.stroke(); }
    g.fillStyle = '#fff'; g.font = '700 30px Oswald,sans-serif'; g.textAlign = 'center'; g.fillText('AÇÃO', 150, 160);
  } else tc.style.display = 'none';
  // avisos
  const agora = performance.now(); J.notifs = J.notifs.filter(n => agora - n.t < 5000);
  htm('hNotif', J.notifs.map(n => `<div style="opacity:${agora - n.t > 4300 ? 0 : 1}">${n.m}</div>`).join(''));
  const col = $('hCol'); if (sv.colapso >= 0) { col.style.display = 'block'; txt('hCol', 'Colapso: ' + Math.ceil(sv.colapso) + 's'); } else col.style.display = 'none';
  // espectador
  const esp = eu.st >= E.MORTO && !sv.fim;
  $('hEspec').style.display = esp ? 'flex' : 'none';
  if (esp) txt('espTxt', (eu.st === E.FUGIU ? 'Você escapou! ' : 'Você morreu. ') + 'Assistindo: ' + (J.esp ? J.esp.nome : '—'));
}
function efeitos(dt, t) {
  const sv = J.sv, eu = J.eu, K = sv.K;
  J.medo = 0;
  if (!eu.k && eu.st < E.MORTO) {
    const d = Math.hypot(eu.x - K.x, eu.z - K.z, (eu.y - K.y) * 2), tr = K.ch.terror;
    if (d < tr) {
      const q = 1 - d / tr; J.batT -= dt;
      if (J.batT <= 0) { J.batT = lerp(1.25, 0.42, q); Som.toca('coracao'); J.pulso = t; }
      J.medo = q; // o coração no peito usa isto (sem tela vermelha)
    }
  }
  $('medo').style.opacity = 0;
  $('ferV').style.opacity = !eu.k && (eu.st === E.FER || eu.st === E.CAIDO) ? (0.5 + 0.2 * Math.sin(t * 3)).toFixed(2) : 0;
  const caca = eu.k ? !!K.caca : eu.emCaca;
  let gv = 0; for (const g of sv.ger) if (g.feito || g.ocup.some(Boolean)) gv = Math.max(gv, 1 - Math.hypot(g.x - eu.x, g.z - eu.z) / 14);
  Som.ambiente(caca, gv);
  // passos
  for (const a of sv.atores) {
    if (a.st >= E.CARR && a.st !== E.CAIDO || a.armario) continue;
    const st = Math.floor(a.fase / Math.PI);
    if (a._pf !== st) { a._pf = st; if (a.sp > 1.6 && Math.hypot(a.x - eu.x, a.z - eu.z) < 24) Som.toca(a.k ? 'passoK' : 'passo', { x: a.x, y: a.y, z: a.z, alc: a.k ? 30 : 20 }); }
  }
  for (const f of J.flash) f.t -= dt; J.flash = J.flash.filter(f => f.t > 0);
}

// ---------------------------------------------------------- laço principal
let ult = 0;
function laco(ms) {
  requestAnimationFrame(laco);
  const t = ms / 1000, dt = Math.min(0.05, t - ult || 0.016); ult = t;
  // qualidade automática: reduz a resolução se o aparelho não acompanhar
  QUAL.media = QUAL.media * 0.95 + dt * 0.05;
  if (QUAL.media > 0.042 && QUAL.esc > 0.75) { QUAL.lento += dt; if (QUAL.lento > 2.5) { QUAL.esc = Math.max(0.75, QUAL.esc - 0.25); QUAL.lento = 0; QUAL.media = 0.03; tamanho(); } } else QUAL.lento = 0;
  if (J.tela !== 'jogo') { desenhaSala(t); return; }
  const sv = J.sv, eu = J.eu;
  if (J.online) { ON.quadro(dt); if (ON.primeiro) return; processaEventos(); }
  else if (!J.pausa && !sv.fim) {
    entrada();
    J.acc += dt * J.vel; let n = 0;
    while (J.acc >= 1 / 60 && n < 6 * J.vel) { rodaBots(sv, 1 / 60); sv.passo(1 / 60); J.acc -= 1 / 60; n++; if (n === 1) { eu.in.acao = eu.in.atk = eu.in.poder = eu.in.soltar = false; } }
    if (J.acc > 0.2) J.acc = 0;
    processaEventos();
  }
  if (sv.fim && J.fimT < 0) { J.fimT = t; processaEventos(); }
  if (sv.fim && J.fimT > 0 && t - J.fimT > 2.2 && J.tela === 'jogo' && !J.telaFim) mostraFim();
  // foco da câmera
  let foco = eu;
  if (eu.st === E.CARR && eu.por) foco = eu.por;
  if (eu.st >= E.MORTO) { if (!J.esp || J.esp.st >= E.MORTO) J.esp = sv.S.find(s => s.st < E.MORTO) || sv.K; foco = J.esp; }
  Som.ouvinte = { x: foco.x, y: foco.y, z: foco.z, yaw: J.cam.th };
  montaDinamico(t);
  const cam = camera(foco);
  R.luzes(luzesQuadro(t, foco), cam.eye);
  R.quadro(cam, AMB);
  hud(t); efeitos(dt, t);
}
function mostraFim() {
  J.telaFim = true;
  const sv = J.sv, eu = J.eu, f = sv.fim;
  let tit, v;
  if (eu.k) { v = f.mortos >= 3; tit = f.mortos >= 4 ? 'Vitória implacável' : f.mortos === 3 ? 'Vitória' : f.mortos === 2 ? 'Empate' : 'Derrota'; if (f.mortos === 2) v = null; }
  else { v = eu.st === E.FUGIU; tit = v ? 'Você escapou' : 'Você foi sacrificado'; }
  const el = $('fimTit'); el.textContent = tit; el.className = v ? 'v' : 'd';
  const mm = Math.floor(f.tempo / 60), ss = Math.floor(f.tempo % 60).toString().padStart(2, '0');
  $('fimSub').textContent = `${f.fugiram} de 5 sobreviventes escaparam · ${f.geradores}/5 geradores · ${mm}:${ss}`;
  const quem = a => a === eu ? ' (você)' : J.online && J.nomes[a.id] ? ' · ' + esc(J.nomes[a.id]) : J.online ? ' · bot' : '';
  $('fNovo').style.display = J.online ? 'none' : ''; $('fSala').textContent = J.online ? 'Voltar à sala' : 'Sala de espera';
  $('fimRes').innerHTML = sv.S.map(s => `<span>${s.nome}${quem(s)}</span><span>${s.st === E.FUGIU ? 'Escapou' : 'Sacrificado'} · ${s.estagio > 2 ? 3 : s.estagio} gancho(s)</span>`).join('') + `<span>${sv.K.nome}${quem(sv.K)}</span><span>Assassino</span>`;
  J.tela = 'fim'; mostra('tFim'); ajustaBotoes();
  cenaSala();
}
const _ini = iniciaPartida;
iniciaPartida = function () { J.telaFim = false; _ini(); };
cenaSala();
requestAnimationFrame(laco);

