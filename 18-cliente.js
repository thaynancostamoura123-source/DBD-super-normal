// =====================================================================
// 8. CLIENTE — telas, sala de espera, entrada (toque/teclado), câmera,
//    HUD, efeitos e laço principal. Só envia intenções ao servidor.
// =====================================================================
const $ = id => document.getElementById(id);
const cv = $('cv');
let R;
try { R = new Render(cv); GF.inicia(R.gl); RM.inicia(R.gl); RN.inicia(R.gl); CA.inicia(R.gl); GER.inicia(R.gl); AR.inicia(R.gl); PP.inicia(R.gl); HK.inicia(R.gl); } catch (e) { $('erro').style.display = 'grid'; $('erro').textContent = 'Este navegador não conseguiu iniciar o WebGL, necessário para o jogo 3D. Tente o Chrome ou o Safari atualizados.'; throw e; }
const J = { tela: 'menu', papel: 0, escS: 0, escK: 0, dif: 1, difs: [1, 1, 1, 1, 1, 1], kBot: 0, sv: null, eu: null, cam: { th: 0, ph: 0.3 }, pausa: false, vel: 1, notifs: [], flash: [], esp: null, fimT: -1, acc: 0, batT: 0, salaAtores: [], texto: {}, online: false, nomes: {} };
const IN = { jx: 0, jy: 0, tq: {}, acaoT: false, atkT: false, atkSeg: false, poderT: false, soltarT: false, ag: false, toque: false };
const AMB = { fog: [0.055, 0.08, 0.125], fogR: [10, 62], ceu: [0.42, 0.49, 0.64], solo: [0.19, 0.18, 0.17], lua: [0.38, 0.48, 0.72] };
const QUAL = { esc: Math.min(devicePixelRatio || 1, 1.5), media: 0.016, lento: 0 };
function tamanho() { cv.width = innerWidth * QUAL.esc | 0; cv.height = innerHeight * QUAL.esc | 0; }
addEventListener('resize', tamanho); tamanho();
const txt = (id, v) => { if (J.texto[id] !== v) { J.texto[id] = v; $(id).textContent = v; } };
const htm = (id, v) => { if (J.texto[id] !== v) { J.texto[id] = v; $(id).innerHTML = v; } };
const css = c => '#' + c.toString(16).padStart(6, '0');

// ---------------------------------------------------------- telas
function mostra(t) {
  for (const s of document.querySelectorAll('.tela')) s.classList.toggle('ativa', s.id === t);
}
function ajustaBotoes() {
  const jogo = J.tela === 'jogo' && !J.pausa;
  const e = J.eu, k = e && e.k;
  $('hud').classList.toggle('oculto', J.tela !== 'jogo');
  $('bPausa').style.display = jogo ? 'block' : 'none';
  const vivo = e && e.st < E.MORTO;
  $('bAcao').style.display = jogo && vivo ? 'block' : 'none';
  $('bAtk').style.display = jogo && k ? 'block' : 'none';
  $('bPoder').style.display = jogo && k ? 'block' : 'none';
  $('bAg').style.display = jogo && vivo && !k ? 'block' : 'none';
  $('bCorre').style.display = jogo && vivo && !k ? 'block' : 'none';
  $('bSoltar').style.display = jogo && k && e.carregando ? 'block' : 'none';
  if (!jogo) $('stick').style.display = 'none';
  $('bVel').style.display = J.online ? 'none' : '';
  $('pSair').textContent = J.online ? 'Sair da partida (um bot assume)' : 'Abandonar partida';
  if (!(J.tela === 'jogo' && J.online)) $('ping').style.display = 'none';
}
$('mJogar').onclick = () => { Som.inicia(); abreSala(); };
$('mAjuda').onclick = () => { J.volta = 'tMenu'; mostra('tAjuda'); };
$('ajOk').onclick = () => mostra(J.volta || 'tMenu');
const trocaSom = () => { Som.liga(!Som.on); $('mSom').textContent = $('pSom').textContent = 'Som: ' + (Som.on ? 'ligado' : 'desligado'); };
$('mSom').onclick = $('pSom').onclick = trocaSom;
$('sVoltar').onclick = () => { if (ON.sala) { ON.sai(); return; } J.tela = 'menu'; mostra('tMenu'); cenaSala(); };
$('pCont').onclick = () => pausa(false);
$('pAjuda').onclick = () => { J.volta = 'tPausa'; mostra('tAjuda'); };
$('pSair').onclick = () => { J.pausa = false; if (J.online) ON.sai(); else abreSala(); };
$('fNovo').onclick = () => iniciaPartida();
$('fSala').onclick = () => { if (ON.sala) ON.mostraSala(); else abreSala(); };
$('bVel').onclick = () => { J.vel = J.vel === 1 ? 4 : 1; $('bVel').textContent = J.vel === 1 ? 'Acelerar ×4' : 'Velocidade normal'; };
$('bSairEsp').onclick = () => { if (J.online) ON.sai(); else abreSala(); };
function pausa(v) { if (J.tela !== 'jogo') return; J.pausa = v; mostra(v ? 'tPausa' : ''); ajustaBotoes(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && J.tela === 'jogo' && !J.sv.fim) pausa(true); });

// ---------------------------------------------------------- sala de espera
function abreSala() {
  J.tela = 'sala'; J.sv = null; J.eu = null; J.kBot = 0;
  mostra('tSala'); ajustaBotoes(); montaSala(); cenaSala();
}
// online: as escolhas vão para o servidor, que confirma (personagens únicos, um só assassino)
const livreS = () => { const i = SOBREVIVENTES.findIndex((c, n) => !ON.sala.jog.some(j => j.id !== ON.sala.voce && j.papel === 0 && j.ch === n)); return i < 0 ? 0 : i; };
const escolheOnline = (papel, ch) => ON.envia({ t: 'escolha', papel, ch: ch ?? (papel ? 0 : livreS()) });
$('papS').onclick = () => { if (ON.sala) return escolheOnline(0); J.papel = 0; montaSala(); cenaSala(); };
$('papK').onclick = () => { if (ON.sala) return escolheOnline(1); J.papel = 1; montaSala(); cenaSala(); };
for (const b of document.querySelectorAll('#difs button')) b.onclick = () => { if (ON.sala) return ON.envia({ t: 'dif', d: +b.dataset.d }); J.dif = +b.dataset.d; J.difs.fill(J.dif); montaSala(); };
const NOME_DIF = ['Fácil', 'Normal', 'Difícil'];
// um seletor de dificuldade para cada bot da partida (vagas sem humano)
function montaBots(nHumS, temK) {
  const L = [];
  for (let n = 0; n < 5 - nHumS; n++) L.push({ i: n, k: false, rot: 'Sobrevivente bot ' + (n + 1) });
  if (!temK) L.push({ i: 5, k: true, rot: 'Assassino bot' });
  return L;
}
function pintaBots(L, difs, editavel, envia) {
  const el = $('botsDif');
  if (!L.length) { el.innerHTML = '<div class="tit">Sem bots nesta partida</div>'; return; }
  el.innerHTML = '<div class="tit">Dificuldade de cada bot (' + L.length + ')</div>' + L.map(b => `<div class="bl ${b.k ? 'k' : ''}"><span>${b.rot}</span><div class="seg">${NOME_DIF.map((n, d) => `<button data-i="${b.i}" data-d="${d}" class="${difs[b.i] === d ? 'on' : ''}" ${editavel ? '' : 'disabled style="opacity:.5"'}>${n}</button>`).join('')}</div></div>`).join('');
  for (const x of el.querySelectorAll('button')) x.onclick = () => envia(+x.dataset.i, +x.dataset.d);
  for (const x of document.querySelectorAll('#difs button')) x.classList.toggle('on', L.every(b => difs[b.i] === +x.dataset.d));
}
$('iniciar').onclick = () => { if (ON.sala) return ON.envia({ t: 'iniciar' }); iniciaPartida(); };
function ordemSobs() { const o = [J.escS]; for (let i = 0; i < 5; i++) if (i !== J.escS) o.push(i); return o; }
const NOME_FAIXA = ['Laranja', 'Verde', 'Azul', 'Amarela', 'Roxa']; // na ordem de SOBREVIVENTES
const corCarta = (c, k) => css(k ? c.mascara : c.faixa);
const descSala = (c, i, k) => k ? `<b>${c.nome}</b><br>${c.desc}` : `<b>Faixa ${NOME_FAIXA[i].toLowerCase()}</b><br>${c.nome}: ${c.desc}`;
function montaSalaOnline() {
  const S = ON.sala, eu = S.jog.find(j => j.id === S.voce) || { papel: 0, ch: 0 }, host = S.jog.find(j => j.host);
  const souHost = host && host.id === S.voce, emJogo = S.fase !== 'sala';
  const cod = $('codSala'); cod.style.display = 'block'; cod.textContent = S.codigo;
  const info = $('salaInfo'); info.style.display = 'block';
  info.innerHTML = `Sala <b style="color:var(--ambar)">${esc(S.codigo)}</b> · ${S.jog.length}/6 jogadores · passe o código e o endereço <b>${esc(location.host || $('oServ').value)}</b> para os amigos.`;
  $('papS').classList.toggle('on', eu.papel === 0); $('papK').classList.toggle('on', eu.papel === 1); $('papK').classList.toggle('k', eu.papel === 1);
  const lista = eu.papel ? ASSASSINOS : SOBREVIVENTES;
  $('cartas').innerHTML = lista.map((c, i) => {
    const dono = S.jog.find(j => j.id !== S.voce && j.papel === eu.papel && (eu.papel === 1 || j.ch === i));
    return `<button class="carta ${i === eu.ch ? 'on' : ''}" data-i="${i}" ${dono ? 'style="opacity:.45"' : ''}><i style="background:${corCarta(c, eu.papel)}"></i>${eu.papel ? c.nome : NOME_FAIXA[i]}${dono ? '<br><small>' + esc(dono.nome) + '</small>' : ''}</button>`;
  }).join('');
  for (const b of document.querySelectorAll('.carta')) b.onclick = () => escolheOnline(eu.papel, +b.dataset.i);
  const c = lista[eu.ch] || lista[0];
  $('desc').innerHTML = `${descSala(c, lista.indexOf(c), eu.papel)}${eu.papel ? `<br><b style="font-size:13px">Poder: ${c.poder}</b> — ${c.pdesc}` : ''}`;
  const vagas = [];
  const sobsH = S.jog.filter(j => j.papel === 0);
  const nm = j => `${esc(j.nome)}${j.host ? ' ★' : ''}`;
  for (const j of sobsH) vagas.push(`<span class="vaga ${j.id === S.voce ? 'eu' : ''}">${nm(j)} · ${SOBREVIVENTES[j.ch].nome}</span>`);
  if (sobsH.length < 5) vagas.push(`<span class="vaga bot">+${5 - sobsH.length} bot${5 - sobsH.length > 1 ? 's' : ''}</span>`);
  vagas.push('<span class="vs">×</span>');
  const k = S.jog.find(j => j.papel === 1);
  vagas.push(k ? `<span class="vaga k ${k.id === S.voce ? 'eu' : ''}">${nm(k)} · ${ASSASSINOS[k.ch].nome}</span>` : '<span class="vaga k bot">Assassino: bot</span>');
  $('vagas').innerHTML = vagas.join('');
  for (const b of document.querySelectorAll('#difs button')) { b.disabled = !souHost; b.style.opacity = souHost ? 1 : 0.5; }
  pintaBots(montaBots(sobsH.length, !!k), S.difs || [1, 1, 1, 1, 1, 1], souHost && !emJogo, (i, d) => ON.envia({ t: 'difbot', i, d }));
  const ini = $('iniciar');
  ini.disabled = !souHost || emJogo; ini.style.opacity = ini.disabled ? 0.5 : 1;
  ini.textContent = emJogo ? 'Partida em andamento…' : souHost ? `Iniciar partida (${S.jog.length} jogador${S.jog.length > 1 ? 'es' : ''} + ${6 - S.jog.length} bots)` : 'Aguardando o anfitrião iniciar…';
}
function montaSala() {
  if (ON.sala) return montaSalaOnline();
  $('codSala').style.display = 'none'; $('salaInfo').style.display = 'none';
  const ini = $('iniciar'); ini.disabled = false; ini.style.opacity = 1; ini.textContent = 'Iniciar partida';
  for (const b of document.querySelectorAll('#difs button')) { b.disabled = false; b.style.opacity = 1; }
  pintaBots(montaBots(J.papel === 0 ? 1 : 0, J.papel === 1), J.difs, true, (i, d) => { J.difs[i] = d; montaSala(); });
  $('papS').classList.toggle('on', J.papel === 0); $('papK').classList.toggle('on', J.papel === 1); $('papK').classList.toggle('k', J.papel === 1);
  const lista = J.papel ? ASSASSINOS : SOBREVIVENTES, esc = J.papel ? J.escK : J.escS;
  $('cartas').innerHTML = lista.map((c, i) => `<button class="carta ${i === esc ? 'on' : ''}" data-i="${i}"><i style="background:${corCarta(c, J.papel)}"></i>${J.papel ? c.nome : NOME_FAIXA[i]}</button>`).join('');
  for (const b of document.querySelectorAll('.carta')) b.onclick = () => { if (J.papel) J.escK = +b.dataset.i; else J.escS = +b.dataset.i; montaSala(); cenaSala(); };
  const c = lista[esc];
  $('desc').innerHTML = `${descSala(c, esc, J.papel)}${J.papel ? `<br><b style="font-size:13px">Poder: ${c.poder}</b> — ${c.pdesc}` : ''}`;
  const vagas = [];
  if (J.papel === 0) {
    ordemSobs().forEach((s, i) => vagas.push(`<span class="vaga ${i === 0 ? 'eu' : 'bot'}">${SOBREVIVENTES[s].nome}${i === 0 ? ' (você)' : ''}</span>`));
    vagas.push('<span class="vs">×</span>');
    vagas.push(`<span class="vaga k bot">${ASSASSINOS[J.kBot].nome}</span>`);
  } else {
    SOBREVIVENTES.forEach(s => vagas.push(`<span class="vaga bot">${s.nome}</span>`));
    vagas.push('<span class="vs">×</span>');
    vagas.push(`<span class="vaga k eu">${ASSASSINOS[J.escK].nome} (você)</span>`);
  }
  $('vagas').innerHTML = vagas.join('');
}
function atorFalso(ch, k, x, z, yaw) { return { ch, k, x, y: 0, z, yaw, sp: 0, fase: 0, st: 0, in: {}, acao: null, recup: 0, queda: 0, lento: 0, cd: 0, atord: 0, carregando: null }; }
function cenaSala() {
  RND = Math.random; gradeNova(8);
  const ex = [], B = (x0, y0, z0, x1, y1, z1, c, e = 0) => ex.push({ t: 'b', x0, y0, z0, x1, y1, z1, c, e });
  pinta(-9, -8, 9, -7, -3, 5, 3); pinta(-12, -8, -9, 6, -3, 4, 3); pinta(9, -8, 12, 6, -3, 4, 3);
  for (let i = 0; i < 7; i++) B(-8.5 + i * 2.6, 3.2, -7.05, -7.7 + i * 2.6, 3.4, -6.95, 0xffd9a0, i % 3 === 1 ? 0.1 : 0.7);
  B(-1.2, 0, -1.2, 1.2, 0.12, 1.2, 0x2a2c2e); B(-0.9, 0.12, -0.9, 0.9, 0.14, 0.9, 0x5a1a16, 0.2);
  B(-6, 0, -6, -4, 1.4, -5, 0x4a3a2a); B(4.5, 0, -6.5, 7.5, 2.6, -4, 0x2f4a5c); B(-7, 0, 1, -5, 1.0, 4, 0x5a3e2c);
  R.montaCenario(null, ex);
  // um boneco só: o sobrevivente (com a faixa escolhida) ou o assassino
  const A = [J.papel === 0 ? atorFalso(SOBREVIVENTES[J.escS], false, 0, 0, 0) : atorFalso(ASSASSINOS[J.escK], true, 0, 0, 0)];
  if (J.tela === 'menu') { A.length = 0; A.push(atorFalso(ASSASSINOS[0], true, 0.4, -1.2, -0.3)); A.push(atorFalso(SOBREVIVENTES[2], false, -2.4, 0.6, 0.6)); }
  J.salaAtores = A;
}
function desenhaSala(t) {
  R.din.limpa(); R.aura.limpa();
  J.salaAtores.forEach((a, i) => { a.fase = 0; a.yaw += Math.sin(t * 0.7 + i) * 0.0015; desenhaAtor(R.din, R.xf, a, t + i); });
  const k = J.salaAtores.find(a => a.k);
  const L = [{ x: 0, y: 4, z: 3.5, c: [1, 0.78, 0.55], r: 11 }, { x: -4, y: 3, z: -3, c: [0.35, 0.45, 0.7], r: 10 }, { x: 3.5, y: 2.8, z: 1, c: [0.5, 0.5, 0.6], r: 9 }];
  if (k) L.push({ x: k.x, y: 1.6, z: k.z + 0.8, c: [1, 0.15, 0.08], r: 6 + Math.sin(t * 3) * 0.5 });
  const por = innerWidth < innerHeight, menu = J.tela === 'menu';
  const asp = innerWidth / innerHeight, dx = (!menu && asp >= 1.25) ? Math.min(3.2, asp * 1.3) : 0;
  const eye = menu ? [Math.sin(t * 0.1) * 1.5 + 1.5, 1.7, 5.2] : [Math.sin(t * 0.15) * 0.6 + dx, 1.55, por ? 6.4 : 4.6];
  const alvo = menu ? [-0.5, 1.2, -0.6] : [dx, por ? 0.15 : 0.9, -0.6];
  R.luzes(L, eye);
  R.quadro({ fov: 0.95, eye, alvo }, { fog: [0.025, 0.03, 0.035], fogR: [5, 16], ceu: [0.16, 0.17, 0.2], solo: [0.06, 0.05, 0.05], lua: [0.1, 0.1, 0.14] });
}

// ---------------------------------------------------------- partida
function iniciaPartida() {
  J.online = false; ON.ativo = false;
  $('carregando').style.display = 'grid'; $('carregando').textContent = 'Entrando no Setor 09…'; mostra('');
  setTimeout(() => {
    RND = Math.random;
    const cfg = J.papel === 0 ? { sobs: ordemSobs(), assassino: J.kBot, jogador: 0, dif: J.dif, difs: J.difs.slice() } : { sobs: [0, 1, 2, 3, 4], assassino: J.escK, jogador: 5, dif: J.dif, difs: J.difs.slice() };
    const sv = J.sv = new Servidor(cfg); J.eu = sv.atores[cfg.jogador];
    R.montaCenario(sv);
    J.tela = 'jogo'; J.pausa = false; J.vel = 1; J.fimT = -1; J.esp = null; J.notifs = []; J.flash = []; J.acc = 0; J.texto = {};
    J.cam.th = J.eu.yaw + Math.PI; J.cam.ph = 0.3; IN.ag = false; IN.cor = false; $('bAg').classList.remove('on'); $('bCorre').classList.remove('on');
    $('bVel').textContent = 'Acelerar ×4';
    $('carregando').style.display = 'none'; ajustaBotoes();
    notifica(J.eu.k ? 'Cace os 5 sobreviventes. Pendure-os nos ganchos.' : 'Conserte 5 dos 7 geradores e fuja. O assassino está no setor.');
    $('dica').textContent = J.eu.k ? 'Siga as marcas vermelhas · Atacar = bote' : 'Toque em Ação perto de geradores, janelas e paletes';
    setTimeout(() => $('dica').textContent = '', 9000);
  }, 40);
}
function notifica(m) { J.notifs.push({ m, t: performance.now() }); if (J.notifs.length > 4) J.notifs.shift(); }

// ---------------------------------------------------------- entrada
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); IN.tq[k] = true; if (e.key === 'Shift') IN.tq.shift = true;
  if (J.tela !== 'jogo') return;
  if (k === 'escape') { pausa(!J.pausa); return; }
  if (e.repeat) return;
  if (k === 'e' || k === ' ') { IN.acaoT = true; e.preventDefault(); }
  if (k === 'f') { IN.atkT = true; IN.atkSeg = true; }
  if (k === 'q') IN.poderT = true;
  if (k === 'r') IN.soltarT = true;
  if (k === 'c') alternaAg();
  IN.toque = false;
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); IN.tq[k] = false; if (e.key === 'Shift') IN.tq.shift = false; if (k === 'f') IN.atkSeg = false; });
// correr fica ligado até apertar de novo ou agachar; agachar desliga o correr (e vice-versa)
function alternaAg() { IN.ag = !IN.ag; if (IN.ag) IN.cor = false; $('bAg').classList.toggle('on', IN.ag); $('bCorre').classList.toggle('on', IN.cor); }
function alternaCorre() { IN.cor = !IN.cor; if (IN.cor) IN.ag = false; $('bCorre').classList.toggle('on', IN.cor); $('bAg').classList.toggle('on', IN.ag); }
let pMov = null, pOlho = null;
cv.addEventListener('pointerdown', e => {
  if (J.tela !== 'jogo' || J.pausa) return;
  if (e.pointerType === 'mouse' && e.button === 2) { if (J.eu && J.eu.k) IN.poderT = true; return; } // botão direito = poder/mirar
  cv.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch') IN.toque = true;
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && !pMov) {
    pMov = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX - 60 + 'px'; s.style.top = e.clientY - 60 + 'px'; s.firstChild.style.transform = '';
  } else pOlho = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mouse: e.pointerType === 'mouse' };
});
cv.addEventListener('pointermove', e => {
  if (pMov && e.pointerId === pMov.id) {
    const dx = e.clientX - pMov.x, dy = e.clientY - pMov.y, l = Math.hypot(dx, dy), m = Math.min(l, 55);
    IN.jx = l ? dx / l * m / 55 : 0; IN.jy = l ? dy / l * m / 55 : 0;
    $('stick').firstChild.style.transform = `translate(${IN.jx * 38}px,${IN.jy * 38}px)`;
  }
  if (pOlho && e.pointerId === pOlho.id) {
    const sens = J.eu && J.eu.k && J.eu.mira ? 0.5 : 1; // mirando: câmera mais lenta e precisa
    J.cam.th -= (e.clientX - pOlho.x) * 0.0075 * sens; J.cam.ph = clamp(J.cam.ph + (e.clientY - pOlho.y) * 0.005 * sens, -0.35, 1.2);
    pOlho.x = e.clientX; pOlho.y = e.clientY;
  }
});
const soltaPonteiro = e => {
  if (pMov && e.pointerId === pMov.id) { pMov = null; IN.jx = IN.jy = 0; $('stick').style.display = 'none'; }
  if (pOlho && e.pointerId === pOlho.id) {
    if (pOlho.mouse && Math.hypot(e.clientX - pOlho.x0, e.clientY - pOlho.y0) < 6 && performance.now() - pOlho.t < 300 && J.eu && J.eu.k) { IN.atkT = true; IN.atkSeg = true; setTimeout(() => IN.atkSeg = false, 160); }
    pOlho = null;
  }
};
cv.addEventListener('pointerup', soltaPonteiro); cv.addEventListener('pointercancel', soltaPonteiro);
const botao = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); IN.toque = e.pointerType === 'touch'; down(); }); if (up) for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up); };
botao('bAcao', () => IN.acaoT = true);
botao('bAtk', () => { IN.atkT = true; IN.atkSeg = true; }, () => IN.atkSeg = false);
botao('bPoder', () => IN.poderT = true);
botao('bAg', alternaAg);
botao('bCorre', alternaCorre);
botao('bSoltar', () => IN.soltarT = true);
botao('bPausa', () => pausa(true));
document.addEventListener('contextmenu', e => e.preventDefault());

function entrada() {
  const e = J.eu, i = e.in, th = J.cam.th, T = IN.tq;
  let jx = IN.jx + (T.d || T.arrowright ? 1 : 0) - (T.a || T.arrowleft ? 1 : 0), jy = IN.jy + (T.s || T.arrowdown ? 1 : 0) - (T.w || T.arrowup ? 1 : 0);
  const l = Math.hypot(jx, jy); if (l > 1) { jx /= l; jy /= l; }
  const fx = -Math.sin(th), fz = -Math.cos(th), rx = Math.cos(th), rz = -Math.sin(th);
  i.mx = rx * jx - fx * jy; i.mz = rz * jx - fz * jy;
  i.corre = (IN.cor && !e.k) || (IN.toque ? Math.hypot(IN.jx, IN.jy) > 0.72 : !T.shift);
  i.agacha = IN.ag && !e.k; i.pref = null;
  i.olhar = e.k ? Math.atan2(-Math.sin(th), -Math.cos(th)) : undefined; // assassino em 1ª pessoa
  i.pitch = e.k ? clamp(0.3 - J.cam.ph, -0.9, 0.65) : 0;
  i.acao = IN.acaoT; i.atk = IN.atkT; i.atkSeg = IN.atkSeg; i.poder = IN.poderT; i.soltar = IN.soltarT;
  IN.acaoT = IN.atkT = IN.poderT = IN.soltarT = false;
}

// ---------------------------------------------------------- eventos do servidor -> som e avisos
function processaEventos() {
  const sv = J.sv, eu = J.eu;
  for (const ev of sv.ev) {
    const p = ev.x !== undefined ? { x: ev.x, y: ev.y, z: ev.z } : null;
    const meu = ev.a === eu.id;
    switch (ev.tipo) {
      case 'pulo': Som.toca('pulo', p); break;
      case 'palete': Som.toca('palete', p); if (ev.atordoou) { Som.toca('atordoado', sv.K); notifica('Assassino atordoado pela palete!'); } break;
      case 'palQuebrada': Som.toca('palQuebrada', p); break;
      case 'quebrando': Som.toca('quebrando', p); break;
      case 'swing': Som.toca('swing', p); break;
      case 'golpe': { Som.toca(J.sv.K.ch.soco ? 'tapa' : 'golpe', p); const s = sv.atores[ev.a]; Som.grito(p, 0.4, s.ch.estilo === 'longo' || s.ch.estilo === 'coque' || s.ch.estilo === 'capuz' ? 620 : 380); if (ev.msg) notifica(ev.msg); if (meu) J.flash.push({ x: ev.x, y: ev.y + 1, z: ev.z, c: [1, 0, 0], t: 0.4, r: 6 }); break; }
      case 'gancho': Som.toca('gancho', p); Som.grito(p, 0.45, 450); notifica(ev.msg); break;
      case 'sacrificio': Som.toca('sino'); Som.grito(p, 0.5, 300); notifica(ev.msg); J.flash.push({ x: ev.x, y: ev.y + 2, z: ev.z, c: [1, 0.1, 0.05], t: 2.5, r: 14 }); break;
      case 'gerador': Som.toca('gerador', p); notifica(ev.msg); J.flash.push({ x: ev.x, y: ev.y + 3, z: ev.z, c: [1, 0.8, 0.4], t: 1.2, r: 16 }); break;
      case 'energia': Som.toca('energia'); notifica(ev.msg); break;
      case 'portaoAberto': Som.toca('portao', p); notifica(ev.msg); break;
      case 'colapso': notifica(ev.msg); break;
      case 'teste': if (meu) Som.toca('teste'); break;
      case 'testeRes': if (meu && ev.r !== 'falha') Som.toca(ev.r); if (meu && ev.r === 'falha' && eu.st === E.GANCHO) notifica('Você perdeu forças no gancho!'); break;
      case 'explosao': Som.toca('explosao', p); J.flash.push({ x: ev.x, y: ev.y + 1.2, z: ev.z, c: [1, 0.6, 0.2], t: 0.6, r: 10 }); break;
      case 'chute': Som.toca('chute', p); if (!eu.k) notifica('Um gerador foi danificado'); break;
      case 'armario': Som.toca('armario', p); break;
      case 'atordoado': break;
      case 'pulso': Som.toca('pulso'); if (eu.k) notifica(ev.msg); else if (eu.revelado > 0) notifica('A Sentinela revelou você!'); break;
      case 'besta': Som.toca('besta', p); break;
      case 'quadrelaParede': Som.toca('quadrelaParede', p); break;
      case 'recarregou': if (eu.k) { Som.toca('recarga'); notifica('Besta carregada — Poder para mirar'); } break;
      case 'colisao': Som.toca('chute', p); if (eu.k) notifica('Você bateu na parede!'); break;
      case 'gemido': if (!meu) Som.tom(rnd(180, 240), 0.5, 0.12, 'sawtooth', 140, { x: ev.x, y: ev.y, z: ev.z, alc: 16 }, 0.1); break;
      case 'janelaBloq': notifica('A janela foi bloqueada por 15 s'); break;
      case 'queda': break;
      case 'caca': break;
      case 'aviso': case 'curado': case 'levantado': case 'resgate': case 'fuga': case 'estagio': case 'sangrou': if (ev.msg) notifica(ev.msg); break;
      case 'ruido': if (eu.k) J.flash.push({ x: ev.x, y: ev.y + 1.5, z: ev.z, c: [1, 0.85, 0.2], t: 3, r: 0, ruido: true }); break;
    }
  }
  sv.ev.length = 0;
}

// ---------------------------------------------------------- cena dinâmica
const COR = { madeira: hex(0x6a4a2a), madeiraE: hex(0x3e2a18), metal: hex(0x4a4c4e), ferrugem: hex(0x5a3a22) };
function desenhaPose(L, x, a, t, sv, cores) {
  if (a.st === E.CARR && a.por) {
    const k = a.por, S = 1.22, w = Math.sin(t * 13) * 0.25 * Math.min(1, a.debate * 4 + 0.15);
    const tmp = Object.assign({}, a, { st: 0, acao: null, sp: 0, recup: 0, queda: 0, x: 0, y: 0, z: 0, yaw: 0, in: {} });
    x.reset().t(k.x, k.y, k.z).ry(k.yaw).t(0.32 * S, 1.62 * S, 0.1).rz(w).rx(-1.45).t(0, -0.95, 0);
    desenhaCorpo(L, x, tmp, t, { pL: 0.2 + w, pR: -0.1 - w, bL: 0.3 - w * 2, bR: 0.2 + w * 2, incl: -0.2 }, cores); return;
  }
  if (a.st === E.GANCHO && a.gancho) {
    const h = a.gancho, luta = a.estagio === 2, w = luta ? Math.sin(t * 9) : Math.sin(t * 1.5) * 0.3;
    const tmp = Object.assign({}, a, { st: 0, acao: null, sp: 0, recup: 0, queda: 0, in: {} });
    x.reset().t(h.hx, h.y + 0.55 + Math.sin(t * 2) * 0.02, h.hz).ry(Math.atan2(-h.dx, -h.dz) + Math.PI).rz(w * 0.08);
    desenhaCorpo(L, x, tmp, t, { pL: w * 0.4, pR: -w * 0.4 + 0.1, bL: luta ? -1.5 + w * 0.8 : 0.15, bR: -3.0, incl: 0.1, abL: luta ? 0.4 : 0.1 }, cores); return;
  }
  desenhaAtor(L, x, a, t, sv, cores);
}
// corpo com pose explícita (usado para carregado e no gancho)
function desenhaCorpo(L, x, a, t, p, cores) {
  const ch = a.ch, C = cores || { pele: hex(ch.pele), cabelo: hex(ch.cabelo), camisa: hex(ch.camisa), calca: hex(ch.calca), extra: ch.extra ? hex(ch.extra) : null };
  const em = cores ? 0.6 : 0, P = (c, cx, cy, cz, hx, hy, hz, e = 0) => L.caixa(x.m, cx, cy, cz, hx, hy, hz, c, e + em);
  for (const [sx, ang] of [[-0.11, p.pL], [0.11, p.pR]]) { x.push().t(sx, 0.92, 0).rx(ang); P(C.calca, 0, -0.43, 0, 0.085, 0.45, 0.1); P(hex(0x222222), 0, -0.86, 0.05, 0.09, 0.05, 0.14); x.pop(); }
  x.push().t(0, 0.92, 0).rx(p.incl || 0);
  P(C.camisa, 0, 0.3, 0, 0.22, 0.32, 0.13);
  x.push().t(0, 0.62, 0).rx(0.25); P(C.pele, 0, 0.14, 0, 0.12, 0.14, 0.125); P(C.cabelo, 0, 0.25, -0.01, 0.13, 0.05, 0.135);
  if (ch.estilo === 'capacete' || ch.estilo === 'bone') P(C.extra, 0, 0.28, 0, 0.14, 0.05, 0.14);
  x.pop();
  for (const [sx, ang, ab] of [[-0.29, p.bL, p.abL || 0], [0.29, p.bR, 0]]) { x.push().t(sx, 0.55, 0).rx(ang).rz(sx < 0 ? -ab : ab); P(C.camisa, 0, -0.27, 0, 0.065, 0.3, 0.07); P(C.pele, 0, -0.6, 0, 0.05, 0.05, 0.05); x.pop(); }
  x.pop();
}
function montaDinamico(t) {
  const sv = J.sv, eu = J.eu, L = R.din, A = R.aura, x = R.xf;
  L.limpa(); A.limpa();
  const souK = eu.k;
  const ass = sv.K; if (ass && !ass.armario && !eu.k) R.cone = x.reset().t(ass.x, ass.y, ass.z).ry(ass.yaw).m.slice();
  // atores
  for (const a of sv.atores) {
    if (a.st === E.FUGIU || a.armario) continue;
    if (souK && (a === eu || (a.st === E.CARR && a.por === eu))) continue; // 1ª pessoa
    if (a.st === E.MORTO) { // a Entidade do distrito leva o corpo
      const h = a.gancho0 || (a.gancho0 = { t: t }); const f = t - h.t; if (f > 3) continue;
      x.reset().t(a.x, a.y, a.z); for (let k = 0; k < 6; k++) { const an = k * 1.05; L.caixa(x.m, Math.sin(an) * 0.5, Math.min(f, 1) * 1.6, Math.cos(an) * 0.5, 0.06, Math.min(f, 1) * 1.6, 0.06, [0.25, 0.02, 0.02], 0.4); }
      if (f < 1.5) { const tmp = Object.assign({}, a, { st: 0, y: a.y + 0.55 + f * 1.5, acao: null, sp: 0, in: {} }); desenhaAtor(L, x, tmp, t, sv); }
      continue;
    }
    desenhaPose(L, x, a, t, sv);
  }
  if (souK && eu.st !== E.MORTO) armaPrimeiraPessoa(L, x, eu, t);
  for (const q of sv.proj) { // virotes em voo
    if (souK && Math.hypot(q.x - eu.x, q.z - eu.z) < 1.2) continue;
    x.reset().t(q.x, q.y, q.z).ry(Math.atan2(q.vx, q.vz)).rx(-Math.atan2(q.vy, Math.hypot(q.vx, q.vz)));
    L.caixa(x.m, 0, 0, 0, 0.02, 0.02, 0.4, [0.55, 0.42, 0.28], 0.6); L.caixa(x.m, 0, 0, 0.42, 0.03, 0.03, 0.08, [0.85, 0.85, 0.8], 0.9);
  }
  // ganchos
  if (HK.pronto) for (const h of sv.gan) HK.lista.push(new Xf().t(h.x, h.y, h.z).ry(Math.atan2(h.dx, h.dz)).m.slice());
  // paletes
  for (const p of sv.pal) {
    const len = Math.max(p.x1 - p.x0, p.z1 - p.z0), ang = Math.atan2(p.nx, p.nz);
    if (p.st === 2) { x.reset().t(p.x, p.y, p.z).ry(ang); for (let k = 0; k < 4; k++) L.caixa(x.m, (k - 1.5) * 0.4, 0.04, (k % 2 - 0.5) * 0.5, 0.15, 0.04, 0.3 + k * 0.05, COR.madeiraE); continue; }
    const f = p.st === 1 ? Math.min(1, (sv.t - p.t) / 0.25) : 0;
    if (PP.pronto) { // modelo 3D: gira na quina de baixo e cai atravessando o vão
      const T = PP.META.esp / 2;
      x.reset().t(p.x, p.y, p.z).ry(ang).t(len / 2 - 0.03 - 2 * T, 0, 0).rz(0.06 + f * 1.19).t(T, 0, 0);
      PP.lista.push(x.m.slice()); continue;
    }
    x.reset().t(p.x, p.y, p.z).ry(ang).t(len / 2 - 0.15, 0, 0).rz(f * 1.25).t(0, 0.65, 0).rz(0.12 * (1 - f));
    // tábua em pé encostada na lateral; ao cair gira sobre o vão
    x.push().t(0, 0, 0); L.caixa(x.m, -0.05, 0, 0, 0.06, 0.65, 0.72, COR.madeira); for (let k = -1; k <= 1; k++) L.caixa(x.m, 0.03, k * 0.45, 0, 0.04, 0.08, 0.74, COR.madeiraE); x.pop();
  }
  // geradores
  for (const g of sv.ger) {
    x.reset().t(g.x, g.y, g.z);
    const ativo = g.ocup.some(Boolean), pis = ativo ? Math.abs(Math.sin(t * 12)) * 0.12 : 0;
    if (GER.pronto) {
      const c = g.feito ? [1, 0.85, 0.4] : g.regr ? [1, 0.15, 0.1] : [0.25, 0.22, 0.15], e = g.feito ? 1.2 : g.regr ? (Math.sin(t * 15) > 0 ? 1 : 0.2) : 0.1;
      const G = GER.info(g), tr = ativo ? Math.sin(t * 58) * 0.004 : 0; // trepida enquanto alguém conserta
      x.reset().t(g.x + tr, g.y + Math.abs(tr), g.z - tr).ry(G.yaw);
      GER.lista.push({ m: x.m.slice(), hs: G.hs, e: [c[0] * e * 1.4, c[1] * e * 1.4, c[2] * e * 1.4] });
      GER.anel(L, x, g.p, g.feito);
      if (g.regr && Math.random() < 0.3) L.caixa(x.m, rnd(-0.3, 0.3), rnd(0.5, 1.1), rnd(-0.3, 0.3), 0.02, 0.02, 0.02, [1, 0.5, 0.1], 2);
      continue;
    }
    L.caixa(x.m, 0.25, 0.95 + pis, -0.15, 0.06, 0.12, 0.06, COR.metal); L.caixa(x.m, 0.25, 0.95 + (ativo ? 0.12 - pis : 0), 0.15, 0.06, 0.12, 0.06, COR.metal);
    const c = g.feito ? [1, 0.85, 0.4] : g.regr ? [1, 0.15, 0.1] : [0.25, 0.22, 0.15], e = g.feito ? 1.2 : g.regr ? (Math.sin(t * 15) > 0 ? 1 : 0.2) : 0.1;
    L.caixa(x.m, 0.38, 2.5, 0.38, 0.16, 0.1, 0.16, c, e);
    for (let k = 0; k < 5; k++) L.caixa(x.m, -0.51, 0.3 + k * 0.1, -0.2 + 0, 0.01, 0.035, 0.025 + 0.2 * clamp(g.p * 5 - k, 0, 1) * 0, [0.2, 0.2, 0.2], 0);
    L.caixa(x.m, -0.505, 0.62, 0, 0.012, 0.035, 0.36, [0.1, 0.1, 0.1]); L.caixa(x.m, -0.51, 0.62, -0.36 + 0.36 * g.p, 0.012, 0.03, 0.36 * g.p + 0.001, g.feito ? [1, 0.85, 0.4] : [0.9, 0.6, 0.2], 0.8);
    if (g.regr && Math.random() < 0.3) L.caixa(x.m, rnd(-0.4, 0.4), rnd(0.8, 1.3), rnd(-0.4, 0.4), 0.02, 0.02, 0.02, [1, 0.5, 0.1], 2);
  }
  // portões e alavancas
  for (const g of sv.por) {
    g.anim = g.aberto ? Math.min(1, g.anim + 0.01) : 0;
    x.reset().t(g.x, 0, g.z);
    L.caixa(x.m, 0, 1.8 + g.anim * 3.2, 0, (g.x1 - g.x0) / 2, 1.8, 0.2, COR.ferrugem, 0, 0.6);
    for (let k = -3; k <= 3; k++) L.caixa(x.m, k * 0.55, 1.8 + g.anim * 3.2, g.sinal * 0.22, 0.05, 1.75, 0.03, [0.25, 0.18, 0.12]);
    const sz = (g.sinal < 0 ? -47.85 : 47.85) * ESC;
    x.reset().t(g.sx, 0, sz);
    for (let k = 0; k < 3; k++) { const on = sv.energia && g.p * 3 > k; L.caixa(x.m, -0.2 + k * 0.2, 1.85, -g.sinal * 0.05, 0.06, 0.06, 0.04, on ? [1, 0.2, 0.15] : [0.15, 0.05, 0.05], on ? 1.4 : 0); }
    L.caixa(x.m, 0.25, 1.3 + (g.aberto ? -0.25 : 0), -g.sinal * 0.12, 0.03, 0.18, 0.03, [0.6, 0.1, 0.1], 0.3);
    x.reset().t(g.x, 4.5, g.z);
    L.caixa(x.m, 0, 0, -g.sinal * 0.5, 0.3, 0.15, 0.1, g.aberto ? [0.3, 1, 0.4] : sv.energia ? [1, 0.75, 0.2] : [0.6, 0.08, 0.05], 1.3);
  }
  // armários (porta)
  for (const m of sv.arm) {
    if (AR.pronto) { AR.poe(m, t); continue; }
    x.reset().t(m.x, m.y, m.z).ry(Math.atan2(m.dx, m.dz)).t(-0.45, 0, 0.24).ry(m.porta ? -1.6 : 0);
    L.caixa(x.m, 0.45, 1.05, 0.02, 0.45, 1.0, 0.02, [0.36, 0.4, 0.39]); L.caixa(x.m, 0.82, 1.05, 0.05, 0.03, 0.1, 0.02, [0.15, 0.15, 0.15]);
  }
  // janelas bloqueadas
  for (const w of sv.jan) if (w.bloq > 0) { x.reset().t(w.x, w.y, w.z).ry(Math.atan2(w.nx, w.nz)); for (let k = -2; k <= 2; k++) L.caixa(x.m, k * 0.32, 1.5, 0, 0.03, 0.6, 0.03, [0.8, 0.05, 0.05], 1.2 + Math.sin(t * 8 + k) * 0.4); }
  // rastros: marcas vermelhas e sangue (só o assassino vê)
  if (souK) {
    for (const m of sv.marcas) { const f = 1 - (sv.t - m.t) / 10; x.reset().t(m.x, m.y + 0.03, m.z).ry(m.r); L.caixa(x.m, 0, 0, 0, 0.32, 0.01, 0.03, [0.9, 0.1, 0.06], 0.9 * f); L.caixa(x.m, 0.1, 0, 0.12, 0.25, 0.01, 0.025, [0.9, 0.1, 0.06], 0.9 * f); }
    for (const m of sv.sangue) { x.reset().t(m.x, m.y + 0.02, m.z); L.caixa(x.m, 0, 0, 0, 0.12, 0.01, 0.1, [0.45, 0.02, 0.02], 0.3); }
  }
  // auras (visíveis através das paredes)
  if (!souK) {
    for (const o of sv.S) {
      if (o === eu || o.st < E.CAIDO || o.st > E.GANCHO) continue;
      desenhaPose(A, x, o, t, sv, o.st === E.GANCHO ? { pele: [1, 0.15, 0.1], cabelo: [1, 0.15, 0.1], camisa: [1, 0.15, 0.1], calca: [1, 0.15, 0.1], extra: [1, 0.15, 0.1] } : { pele: [1, 0.8, 0.2], cabelo: [1, 0.8, 0.2], camisa: [1, 0.8, 0.2], calca: [1, 0.8, 0.2], extra: [1, 0.8, 0.2] });
      if (o.st === E.CAIDO) { // aliado caído: coluna de luz amarela + marcador pulsante, visíveis através das paredes
        const pu = 0.8 + 0.2 * Math.sin(t * 5);
        x.reset().t(o.x, o.y, o.z);
        A.caixa(x.m, 0, 1.6, 0, 0.1, 1.6, 0.1, [1, 0.85, 0.25], 1);
        x.reset().t(o.x, o.y + 3.5 + Math.sin(t * 3) * 0.12, o.z).ry(t * 2);
        A.caixa(x.m, 0, 0, 0, 0.2 * pu, 0.2 * pu, 0.2 * pu, [1, 0.9, 0.3], 1);
      }
    }
    if (sv.energia) for (const g of sv.por) if (!g.aberto) { x.reset().t(g.sx, 0, g.sz); A.caixa(x.m, 0, 1.4, 0, 0.3, 1.4, 0.3, [1, 0.8, 0.2], 1); }
    if (eu.revelado > 0) { x.reset().t(eu.x, eu.y, eu.z); A.caixa(x.m, 0, 1, 0, 0.5, 1, 0.5, [1, 0.1, 0.1], 1); }
    if (J.medo > 0 && eu.st <= E.CAIDO) coracaoNoPeito(A, x, eu, t);
  } else {
    if (sv.energia) for (const g of sv.por) if (!g.aberto) { x.reset().t(g.sx, 0, g.sz); A.caixa(x.m, 0, 1.4, 0, 0.3, 1.4, 0.3, [1, 0.8, 0.2], 1); } // portões energizados: aura para todos
    // geradores: aura amarela; vermelha por 4 s quando um sobrevivente erra o teste
    for (const g of sv.ger) if (!g.feito) {
      const c = g.erro && sv.t < g.erro ? [1, 0.12, 0.08] : [1, 0.8, 0.15];
      x.reset().t(g.x, g.y, g.z); A.caixa(x.m, 0, 0.5, 0, 0.5, 0.5, 0.5, c, 1);
      if (GER.pronto) { const G = GER.info(g); A.caixa(x.m, G.lx, G.ly / 2, G.lz, 0.06, G.ly / 2, 0.06, c, 1); } else A.caixa(x.m, 0.38, 1.25, 0.38, 0.06, 1.25, 0.06, c, 1);
    }
    if (eu.carregando) for (const h of sv.gan) if (!h.ocup) { x.reset().t(h.x, h.y, h.z); A.caixa(x.m, 0, 1.6, 0, 0.15, 1.6, 0.15, [0.9, 0.9, 1], 1); }
    for (const o of sv.S) if (o.revelado > 0 && o.st <= E.CAIDO && !o.armario) desenhaAtor(A, x, o, t, sv, { pele: [1, 0.1, 0.1], cabelo: [1, 0.1, 0.1], camisa: [1, 0.1, 0.1], calca: [1, 0.1, 0.1], extra: [1, 0.1, 0.1] });
    for (const f of J.flash) if (f.ruido) { x.reset().t(f.x, f.y, f.z).ry(t * 3); const s = 0.4 + (3 - f.t) * 0.2; A.caixa(x.m, 0, 0, 0, s, s, s, [1, 0.8, 0.15], 1); }
  }
}
// coração vermelho no peito do sobrevivente (aura): só aparece no raio de terror e bate mais rápido quanto mais perto o assassino
const CORACAO = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
function coracaoNoPeito(A, x, eu, t) {
  const b = Math.max(0, 1 - (t - (J.pulso || 0)) * 4);              // 1 no instante da batida, cai em 0,25 s
  const tam = 0.04 * (0.85 + 0.35 * b) * (0.8 + 0.4 * J.medo);      // cresce a cada batida e com a proximidade
  const alt = eu.st === E.CAIDO ? 0.4 : eu.in && eu.in.agacha ? 0.95 : 1.25;
  const cor = [1, 0.06 + 0.25 * b, 0.06 + 0.1 * b], em = Math.min(1, 0.55 + 0.25 * J.medo + 0.45 * b);
  x.reset().t(eu.x + Math.sin(eu.yaw) * 0.06, eu.y + alt, eu.z + Math.cos(eu.yaw) * 0.06).ry(J.cam.th); // sempre de frente para a câmera
  for (let r = 0; r < CORACAO.length; r++) for (let c = 0; c < 7; c++) if (CORACAO[r][c] === 'X')
    A.caixa(x.m, (c - 3) * tam * 2, (2.5 - r) * tam * 2, 0, tam, tam, tam * 0.5, cor, em);
}
// ---------------------------------------------------------- recarga da besta (só visual)
// Usa o que o jogo já tem (balas e poderCd): a animação ocupa os últimos T_CARREGA segundos
// da recarga, e a besta fica pronta no instante em que ela termina. As regras não mudam.
const T_CARREGA = 3.0, PUXADA = 0.058; // duração (s) e quanto a corda recua no modelo (m)
const suave = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
// 0…1 enquanto carrega; null fora disso (ou com um sobrevivente no ombro)
const recargaBesta = a => a.balas || a.carregando || a.poderCd >= T_CARREGA ? null : clamp(1 - a.poderCd / T_CARREGA, 0, 1);
// caminho da mão que carrega, nas coordenadas da besta: [instante, x, y, z]
const MAO_BESTA = [
  [0.08, 0.30, -0.16, 0.02],   // fora da tela
  [0.24, 0.012, 0.108, 0.19],  // alcança a corda
  [0.44, 0.012, 0.108, 0.132], // puxa até o gatilho
  [0.48, 0.012, 0.108, 0.132],
  [0.57, 0.26, -0.22, -0.02],  // busca o virote
  [0.69, 0.05, 0.19, 0.15],    // traz por cima do trilho
  [0.76, 0.012, 0.108, 0.15],  // assenta o virote
  [0.81, 0.012, 0.108, 0.15],
  [0.93, 0.30, -0.16, 0.02]];
function maoNaBesta(p) {
  let i = 1; while (i < MAO_BESTA.length - 1 && p > MAO_BESTA[i][0]) i++;
  const a = MAO_BESTA[i - 1], b = MAO_BESTA[i], u = suave(a[0], b[0], p);
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u);
}
function ossosDaBesta(a) {
  if (a.balas) return CA.ossos(1, [0, 0, 0]);
  const p = recargaBesta(a);
  if (p === null) { // descarregada; logo após o tiro a corda ainda vibra
    const d = T_BESTA - a.poderCd;
    return CA.ossos(d >= 0 && d < 0.35 ? 0.3 * Math.sin(d * 75) * (1 - d / 0.35) : 0, null);
  }
  let vir = null;
  if (p >= 0.76) vir = [0, 0, 0];
  else if (p >= 0.57) { const h = maoNaBesta(p), fim = maoNaBesta(0.76); vir = h.map((v, k) => v - fim[k]); }
  return CA.ossos(suave(0.24, 0.44, p), vir);
}
// mão enluvada com manga; ry gira a mão (os dedos apontam para o lado oposto ao braço), rx inclina o antebraço
function maoCacadora(L, x, px, py, pz, ry, rx) {
  const luva = hex(0x33241c), dedo = hex(0x4a362a), manga = hex(0x3a1f1c);
  const c = (cx, cy, cz, hx, hy, hz, cor, em = 0.08) => L.caixa(x.m, cx, cy, cz, hx, hy, hz, cor, em, 0.72, false);
  x.push().t(px, py, pz).ry(ry);
  c(0, 0.004, -0.018, 0.022, 0.009, 0.022, luva); // dorso da mão
  for (let i = 0; i < 4; i++) { // quatro dedos curvados sobre a corda / virote
    const dx = (i - 1.5) * 0.0115;
    c(dx, 0.002, 0.012, 0.0045, 0.0055, 0.012, dedo);
    c(dx, -0.009, 0.025, 0.0044, 0.009, 0.0048, dedo);
  }
  x.push().t(-0.024, -0.008, -0.012).ry(-0.5); c(0, 0, 0.012, 0.0055, 0.006, 0.018, dedo); x.pop(); // polegar
  x.t(0, 0.004, -0.038).rx(rx);
  c(0, 0, -0.016, 0.021, 0.017, 0.018, hex(0x181010), 0.05);  // punho da luva
  c(0, 0, -0.085, 0.024, 0.022, 0.052, manga);
  c(0, 0, -0.245, 0.03, 0.027, 0.11, manga);                  // antebraço, mais grosso perto do cotovelo
  x.pop();
}
function sonsRecarga(p) {
  const ant = CA.ultP; CA.ultP = p;
  if (p === null || ant === undefined || ant === null) return;
  const passou = v => ant < v && p >= v;
  if (passou(0.24)) Som.tom(110, 0.55, 0.14, 'sawtooth', 210);  // corda esticando
  if (passou(0.44)) Som.tom(900, 0.04, 0.22, 'square', 500);    // trava do gatilho
  if (passou(0.76)) Som.tom(520, 0.05, 0.2, 'square', 380);     // virote no trilho
}
function armaCacadora(L, x, eu, t) { // besta, soco, mira e recarga da Caçadora em 1ª pessoa
  const th = J.cam.th, pit = clamp(0.3 - J.cam.ph, -0.9, 0.65), fx = -Math.sin(th), fz = -Math.cos(th);
  const ac = eu.acao, soco = ac && ac.tipo === 'atacar', g = soco ? Math.min(1, ac.t / 0.28) : 0;
  const anda = (Math.abs(Math.cos(eu.fase * 1.5)) - 0.6) * Math.min(1, eu.sp / 4) * 0.06, lado = Math.sin(eu.fase * 1.5) * Math.min(1, eu.sp / 4) * 0.03;
  // coice do tiro: a besta dá o tranco ainda na posição de mira e só depois abaixa
  // (sv.t > T_BESTA descarta o começo da partida, quando a recarga também está cheia)
  const d = T_BESTA - eu.poderCd, atirou = !eu.balas && J.sv.t > T_BESTA && d < 0.6;
  const coice = atirou ? suave(0, 0.05, d) * (1 - suave(0.07, 0.4, d)) : 0;
  const mira = eu.mira ? 1 : atirou ? 1 - suave(0.22, 0.55, d) : 0; // 1 = posição de mira, 0 = descanso
  x.reset().t(eu.x + fx * 0.22, eu.y + 1.9, eu.z + fz * 0.22).ry(th + Math.PI).rx(-pit);
  const p = recargaBesta(eu), maos = p !== null && !ac && !(eu.atord > 0);
  sonsRecarga(maos ? p : null);
  const e = maos ? suave(0, 0.18, p) * (1 - suave(0.86, 1, p)) : 0; // 0 = posição normal, 1 = posição de recarga
  const tranco = maos ? Math.sin(clamp((p - 0.44) / 0.07, 0, 1) * Math.PI) + 0.6 * Math.sin(clamp((p - 0.76) / 0.06, 0, 1) * Math.PI) : 0;
  const mix = (a, b) => a + (b - a) * e;
  x.push();
  if (!mira) x.t(lado, 0, 0);
  const rep = (a, b) => a + (b - a) * mira; // do descanso para a mira
  if (mira) x.t(rep(-0.3, -0.01), rep(-0.38 - (soco ? 0.2 : 0) + anda, -0.2) + coice * 0.035, rep(0.52 - (soco ? 0.1 : 0), 0.5) - coice * 0.14)
    .ry(rep(0.2, 0)).rx(rep(0.1 + (soco ? 0.5 : 0), 0) - coice * 0.3);
  else x.t(mix(-0.3, -0.1), mix(-0.38 - (soco ? 0.2 : 0) + anda, -0.27) - tranco * 0.012, mix(0.52 - (soco ? 0.1 : 0), 0.5) - tranco * 0.015)
    .ry(mix(0.2, 0.7)).rx(mix(0.1 + (soco ? 0.5 : 0), -0.3)).rz(mix(0, -0.5));
  CA.besta1(x, ossosDaBesta(eu));
  if (maos) {
    const h = maoNaBesta(p);
    maoCacadora(L, x, h[0], h[1], h[2], -1.45, -0.3);           // mão que puxa a corda e põe o virote
    maoCacadora(L, x, -0.014, -0.05, -0.05, 0.7, -0.6);         // mão que segura o punho
  }
  x.pop();
  if (soco && !eu.tapaOn) eu.tapaT = J.sv.t;
  eu.tapaOn = soco;
  const u = (J.sv.t - (eu.tapaT ?? -9)) / T_TAPA;
  if (u >= 0 && u < 1) tapa1(x, u);
}
// quadros do tapa: [instante, mão x, y, z, direção do braço x, y, z]  (+x = lado esquerdo da tela)
const T_TAPA = 0.5, TAPA = [
  [0,    0.34, -0.5,  0.4,   0.1,  0.5, 1],
  [0.26, 0.46, -0.08, 0.55,  0.35, 0.45, 1],   // arma o tapa, mão aberta à esquerda
  [0.5,  0.04, -0.09, 0.78, -0.5,  0.25, 1],   // impacto no meio da tela
  [0.7, -0.26, -0.2,  0.62, -1.1,  0.1, 0.8],  // segue para a direita
  [1,    0.1,  -0.62, 0.35, -0.3,  0.3, 1],
];
function tapa1(x, u) {
  let i = 1; while (i < TAPA.length - 1 && u > TAPA[i][0]) i++;
  const a = TAPA[i - 1], b = TAPA[i], f = suave(a[0], b[0], u), v = [1, 2, 3, 4, 5, 6].map(k => a[k] + (b[k] - a[k]) * f);
  CA.soco1(x, v.slice(0, 3), v.slice(3));
}
function armaPrimeiraPessoa(L, x, eu, t) { // arma do assassino vista em 1ª pessoa
  if (eu.ch.modelo === 'cacadora' && CA.pronto) return armaCacadora(L, x, eu, t);
  const th = J.cam.th, pit = clamp(0.3 - J.cam.ph, -0.9, 0.65), fx = -Math.sin(th), fz = -Math.cos(th);
  const ac = eu.acao, at = ac && ac.tipo === 'atacar';
  const g = at ? Math.min(1, ac.t / 0.35) : 0, anda = (Math.abs(Math.cos(eu.fase * 1.5)) - 0.6) * Math.min(1, eu.sp / 4) * 0.065, lado = Math.sin(eu.fase * 1.5) * Math.min(1, eu.sp / 4) * 0.032;
  x.reset().t(eu.x + fx * 0.22, eu.y + 1.9, eu.z + fz * 0.22).ry(th + Math.PI).rx(-pit)
    .t(-0.3 + lado, -0.33 + anda, 0.42).ry(0.45 - g * 1.1).rx(-0.15 + g * 0.7).rz(-0.25).s(0.6, 0.6, 0.6);
  L.caixa(x.m, 0, -0.05, 0, 0.055, 0.055, 0.07, hex(eu.ch.modelo === 'ghostface' ? 0x141414 : 0x5a4a44)); // mão (luva preta no Ghostface)
  if (eu.ch.modelo === 'ghostface' && GF.pronto) { GF.faca1(x); return; }
  else { L.caixa(x.m, 0, 0, 0.1, 0.02, 0.02, 0.1, hex(0x3a3a3a)); L.caixa(x.m, 0, 0, 0.42, 0.012, 0.05, 0.24, hex(0x9a9a9a), 0.08); }
}
function luzesQuadro(t, foco) {
  const sv = J.sv, L = [];
  for (const l of sv.M.luzes) {
    let i = 1;
    if (l.fl === 1) { const n = Math.sin(t * 23 + l.x * 3) * Math.sin(t * 7.3 + l.z); i = n > 0.8 ? 0.12 : 0.85 + 0.15 * Math.sin(t * 40 + l.x); }
    if (l.fl === 2) i = Math.sin(t * 3 + l.x) > 0 ? 1 : 0.05;
    L.push({ x: l.x, y: l.y, z: l.z, c: l.c, r: l.r * 1.1, i: i * 1.3 });
  }
  for (const g of sv.ger) if (g.feito) { if (GER.pronto) { const G = GER.info(g); L.push({ x: g.x + G.lx, y: g.y + G.ly, z: g.z + G.lz, c: [1, 0.82, 0.45], r: 11 }); } else L.push({ x: g.x + 0.38, y: g.y + 2.7, z: g.z + 0.38, c: [1, 0.82, 0.45], r: 11 }); }
  for (const g of sv.por) if (sv.energia) L.push({ x: g.x, y: 4.2, z: g.z - g.sinal, c: g.aberto ? [0.3, 1, 0.4] : [1, 0.7, 0.2], r: 10 });
  const K = sv.K, fx = Math.sin(K.yaw), fz = Math.cos(K.yaw);
  if (K.ch.id === 'sentinela') L.push({ x: K.x + fx * 0.6, y: K.y + 1.3, z: K.z + fz * 0.6, c: K.ch.modelo === 'ghostface' ? [0.36, 0.4, 0.58] : [1, 0.08, 0.05], r: 9 });
  else L.push({ x: K.x + fx * 0.7, y: K.y + 2.0, z: K.z + fz * 0.7, c: [1, 0.35, 0.05], r: 5 });
  if (!J.eu.k) L.push({ x: K.x + fx * 2.6, y: K.y + 0.8, z: K.z + fz * 2.6, c: [1, 0.04, 0.02], r: 4.5 }); // brilho vermelho à frente
  L.push({ x: foco.x, y: foco.y + 2.8, z: foco.z, c: J.eu.k ? [0.45, 0.4, 0.42] : [0.34, 0.38, 0.46], r: 9 });
  for (const f of J.flash) if (f.r > 0) L.push({ x: f.x, y: f.y, z: f.z, c: f.c, r: f.r, i: Math.min(1, f.t) });
  return L;
}

