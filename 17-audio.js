// =====================================================================
// 7. ÁUDIO — todos os sons são sintetizados (WebAudio), com posição 3D
//    simples: volume pela distância e panorâmica pela direção da câmera.
// =====================================================================
const Som = {
  ctx: null, on: true, mestre: null, ruidoBuf: null, ouvinte: { x: 0, y: 0, z: 0, yaw: 0 },
  inicia() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(), sr = c.sampleRate;
    this.mestre = c.createGain(); this.mestre.gain.value = this.on ? 0.85 : 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    this.mestre.connect(comp).connect(c.destination);
    // eco do distrito: resposta de impulso gerada (cauda de ~1,6 s que vai ficando abafada)
    const ir = c.createBuffer(2, Math.floor(sr * 1.6), sr);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; l += (Math.random() * 2 - 1 - l) * (0.7 - 0.55 * u); d[i] = l * (1 - u) ** 3; } }
    this.eco = c.createConvolver(); this.eco.buffer = ir; const ev = c.createGain(); ev.gain.value = 0.5; this.eco.connect(ev).connect(this.mestre);
    const b = this.ruidoBuf = c.createBuffer(1, sr * 2, sr), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = (tipo, f, destino) => { const o = c.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(destino); o.start(); return o; };
    const ganho = (v, destino) => { const g = c.createGain(); g.gain.value = v; g.connect(destino); return g; };
    const filtro = (tipo, f, q, destino) => { const x = c.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; x.connect(destino); return x; };
    const chiado = destino => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(destino); s.start(0, Math.random()); };
    // vento: rajadas graves + assobio fino, cada um no seu ritmo
    const v1 = filtro('lowpass', 340, 0.7, ganho(0.07, this.mestre)); chiado(v1); osc('sine', 0.07, ganho(170, v1.frequency));
    const vg = ganho(0.008, this.mestre), v2 = filtro('bandpass', 760, 9, vg); chiado(v2); osc('sine', 0.11, ganho(220, v2.frequency)); osc('sine', 0.05, ganho(0.007, vg.gain));
    // zumbido grave e desafinado
    const z = filtro('lowpass', 130, 0.7, ganho(0.022, this.mestre)); osc('sawtooth', 41, z); osc('sawtooth', 41.4, z);
    // trilha de perseguição: cordas tensas (os tambores são marcados em ambiente())
    this.caca = ganho(0, this.mestre);
    const cf = filtro('lowpass', 520, 2, this.caca);
    for (const f of [73.4, 74.1, 110, 155.6]) osc('sawtooth', f, ganho(0.3, cf));
    osc('sine', 0.23, ganho(190, cf.frequency));
    // gerador: motor com "engasgos" de pistão e um chiado metálico
    this.gerG = ganho(0, this.mestre);
    const pist = ganho(0.6, this.gerG); osc('square', 11, ganho(0.4, pist.gain));
    const mf = filtro('lowpass', 420, 1, pist); osc('sawtooth', 55, mf); osc('square', 82.6, ganho(0.4, mf));
    chiado(filtro('bandpass', 1500, 4, ganho(0.25, pist)));
    this.prox = { caca: 0, noite: c.currentTime + 4 };
  },
  liga(v) { this.on = v; if (this.mestre) this.mestre.gain.value = v ? 0.85 : 0; },
  saida(p, vol) { // ganho + abafamento pela distância + pan + eco
    const c = this.ctx; let pan = 0, k = 1, longe = 0;
    if (p) {
      const dx = p.x - this.ouvinte.x, dz = p.z - this.ouvinte.z, d = Math.hypot(dx, dz, (p.y || 0) - this.ouvinte.y), alc = p.alc || 40;
      k = Math.max(0, 1 - d / alc) ** 1.6; longe = Math.min(1, d / alc);
      const yw = this.ouvinte.yaw, rx = Math.cos(yw), rz = -Math.sin(yw);
      pan = d > 0.5 ? clamp((dx * rx + dz * rz) / d, -1, 1) * 0.85 : 0;
    }
    if (k <= 0.003) return null;
    const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = vol * k; f.type = 'lowpass'; f.frequency.value = 16000 * (1 - longe) ** 2 + 700;
    let fim = g.connect(f);
    if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = pan; fim = fim.connect(s); }
    fim.connect(this.mestre);
    const m = c.createGain(); m.gain.value = p ? 0.18 + 0.5 * longe : 0.08; fim.connect(m).connect(this.eco);
    return g;
  },
  // atraso (em s) permite montar sons em camadas sem setTimeout
  tom(f, dur, vol, tipo = 'sine', f2 = f, p = null, atk = 0.005, atraso = 0) {
    if (!this.ctx || !this.on) return; const c = this.ctx, g = this.saida(p, vol); if (!g) return;
    const o = c.createOscillator(), e = c.createGain(), t = c.currentTime + atraso, v = 0.96 + Math.random() * 0.08;
    o.type = tipo; o.frequency.setValueAtTime(f * v, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2 * v), t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(1, t + atk); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(g); o.start(t); o.stop(t + dur + 0.05);
  },
  ruido(dur, vol, tipo = 'lowpass', f = 800, p = null, q = 1, f2 = f, atraso = 0, atk = 0.003) {
    if (!this.ctx || !this.on) return; const c = this.ctx, g = this.saida(p, vol); if (!g) return;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), e = c.createGain(), t = c.currentTime + atraso;
    s.buffer = this.ruidoBuf; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; fl.type = tipo; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur); fl.Q.value = q;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(1, t + atk); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(e).connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  // grito com voz: dente de serra tremido passando por "formantes" de um A aberto
  grito(p, vol = 0.35, base = 520) {
    if (!this.ctx || !this.on) return; const c = this.ctx, g = this.saida(p, vol); if (!g) return;
    const t = c.currentTime, dur = 0.85, o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), e = c.createGain(), f0 = base * (0.92 + Math.random() * 0.16);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 0.8, t); o.frequency.linearRampToValueAtTime(f0 * 1.25, t + 0.09); o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + dur);
    vib.frequency.value = 7 + Math.random() * 3; vg.gain.value = f0 * 0.05; vib.connect(vg).connect(o.frequency);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(1, t + 0.04); e.gain.setValueAtTime(0.8, t + dur * 0.5); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [ff, q, a] of [[850, 6, 1.6], [1350, 8, 1.1], [2800, 9, 0.6]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; bg.gain.value = a; o.connect(b).connect(bg).connect(e); }
    e.connect(g); o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    this.ruido(0.5, vol * 0.25, 'bandpass', 2200, p, 2, 1100);
  },
  // batida metálica: parciais desafinados que somem em tempos diferentes
  metal(f, dur, vol, p, atraso = 0) { [1, 1.51, 2.27, 3.42, 4.93].forEach((m, i) => this.tom(f * m, dur / (1 + i * 0.5), vol / (1 + i * 0.6), 'sine', f * m * 0.995, p, 0.002, atraso)); },
  madeira(p, vol, atraso = 0) { this.ruido(0.07, vol, 'bandpass', 1900, p, 1.2, 700, atraso); this.tom(175, 0.14, vol * 0.7, 'triangle', 90, p, 0.002, atraso); this.tom(410, 0.07, vol * 0.3, 'square', 260, p, 0.002, atraso); },
  toca(nome, p) {
    if (!this.ctx || !this.on) return;
    const T = (...a) => this.tom(...a), R = (...a) => this.ruido(...a);
    switch (nome) {
      case 'passo': R(0.07, 0.11, 'lowpass', 500 + Math.random() * 500, p); R(0.05, 0.04, 'bandpass', 2600, p, 1, 1500, 0.025); break;
      case 'passoK': R(0.11, 0.24, 'lowpass', 380, p); T(78, 0.11, 0.2, 'sine', 42, p); R(0.06, 0.06, 'bandpass', 1700, p, 2, 900, 0.035); break;
      case 'pulo': R(0.28, 0.16, 'bandpass', 700, p, 1.4, 1800, 0, 0.1); this.madeira(p, 0.22, 0.12); T(85, 0.14, 0.3, 'sine', 45, p, 0.003, 0.38); R(0.1, 0.18, 'lowpass', 600, p, 1, 200, 0.38); break;
      case 'palete': this.madeira(p, 0.6); this.madeira(p, 0.35, 0.09); R(0.45, 0.45, 'lowpass', 1600, p, 1, 150); T(65, 0.45, 0.55, 'sine', 32, p); break;
      case 'palQuebrada': for (let k = 0; k < 6; k++) this.madeira(p, 0.5 - k * 0.05, k * 0.06 + Math.random() * 0.03); R(0.5, 0.3, 'highpass', 1500, p); T(60, 0.3, 0.35, 'sine', 35, p); break;
      case 'quebrando': this.madeira(p, 0.3); R(0.25, 0.12, 'bandpass', 900, p, 3, 300); break;
      case 'golpe': R(0.09, 0.55, 'bandpass', 1100, p, 0.8, 300); T(120, 0.2, 0.5, 'sine', 42, p); R(0.3, 0.2, 'lowpass', 500, p, 1, 100); break;
      case 'tapa': R(0.045, 0.9, 'bandpass', 2100, p, 0.7, 1300); R(0.03, 0.5, 'highpass', 4200, p); R(0.14, 0.35, 'lowpass', 900, p, 1, 250); T(190, 0.09, 0.35, 'sine', 80, p); break;
      case 'swing': R(0.24, 0.3, 'bandpass', 700, p, 2.5, 2600, 0, 0.12); R(0.2, 0.18, 'bandpass', 2600, p, 2, 500, 0.1, 0.02); break;
      case 'gancho': R(0.18, 0.5, 'lowpass', 900, p); this.metal(310, 1.6, 0.16, p); this.metal(520, 0.7, 0.08, p, 0.13); T(70, 0.3, 0.3, 'sine', 40, p); break;
      case 'gerador': for (let k = 0; k < 7; k++) { const at = k * k * 0.012 + k * 0.07; R(0.07, 0.25, 'lowpass', 700, p, 1, 200, at); T(60 + k * 9, 0.09, 0.2, 'square', 45 + k * 9, p, 0.003, at); }
        T(70, 1.8, 0.22, 'sawtooth', 220, p, 0.5, 0.6); this.metal(660, 1.4, 0.12, p, 1.1); break;
      case 'explosao': R(0.06, 0.9, 'highpass', 2000, p); R(1.0, 0.8, 'lowpass', 2500, p, 1, 70); T(55, 0.8, 0.7, 'sine', 26, p); for (let k = 0; k < 6; k++) R(0.03, 0.25, 'bandpass', 3500, p, 3, 2000, 0.1 + Math.random() * 0.6); break;
      case 'teste': T(1250, 0.14, 0.22, 'sine', 1250); T(2500, 0.08, 0.06, 'sine', 2500); break;
      case 'otimo': T(880, 0.14, 0.18, 'triangle', 890); T(1318, 0.3, 0.18, 'triangle', 1318, null, 0.005, 0.07); break;
      case 'bom': T(660, 0.12, 0.15, 'triangle', 700); break;
      case 'chute': this.madeira(p, 0.35); this.metal(180, 0.6, 0.18, p); T(150, 0.3, 0.3, 'square', 55, p); R(0.35, 0.22, 'highpass', 2200, p); break;
      case 'armario': T(230, 0.32, 0.07, 'sawtooth', 390, p, 0.08); R(0.3, 0.1, 'bandpass', 1200, p, 8, 2200); this.metal(140, 0.35, 0.14, p, 0.3); R(0.08, 0.25, 'lowpass', 800, p, 1, 300, 0.3); break;
      case 'energia': for (let k = 0; k < 3; k++) { T(440, 0.55, 0.14, 'sawtooth', 440, null, 0.04, k * 0.7); T(554, 0.55, 0.12, 'square', 554, null, 0.04, k * 0.7); } break;
      case 'portao': R(1.5, 0.3, 'bandpass', 350, p, 4, 700, 0, 0.3); T(55, 1.6, 0.25, 'sawtooth', 95, p, 0.3); for (let k = 0; k < 8; k++) this.metal(230, 0.18, 0.07, p, k * 0.17); this.metal(120, 1.2, 0.2, p, 1.45); break;
      case 'coracao': T(66, 0.15, 0.6, 'sine', 40); T(132, 0.06, 0.12, 'triangle', 80); T(56, 0.2, 0.45, 'sine', 36, null, 0.005, 0.18); break;
      case 'atordoado': T(260, 0.7, 0.2, 'sawtooth', 90, p, 0.05); this.grito(p, 0.2, 190); break;
      case 'pulso': T(180, 1.3, 0.25, 'sine', 900, null, 0.3); T(183, 1.3, 0.18, 'sine', 915, null, 0.3); R(1.1, 0.18, 'bandpass', 500, null, 5, 3500, 0, 0.4); break;
      case 'besta': R(0.03, 0.55, 'highpass', 3000, p); T(230, 0.3, 0.4, 'sawtooth', 70, p); T(115, 0.22, 0.35, 'triangle', 60, p); R(0.3, 0.2, 'bandpass', 2400, p, 3, 700, 0.03, 0.03); break;
      case 'quadrelaParede': this.madeira(p, 0.4); T(900, 0.18, 0.08, 'triangle', 850, p, 0.002, 0.02); break;
      case 'recarga': R(0.03, 0.3, 'bandpass', 2600, p, 3); this.metal(520, 0.12, 0.12, p); this.metal(760, 0.15, 0.12, p, 0.1); break;
      case 'sino': this.metal(196, 3.5, 0.25, null); this.metal(196, 3, 0.15, null, 1.1); break;
    }
  },
  // sons da noite, distantes e esparsos
  noite() {
    const q = Math.random(), o = this.ouvinte, an = Math.random() * 6.28, p = { x: o.x + Math.sin(an) * 14, y: o.y, z: o.z + Math.cos(an) * 14, alc: 40 };
    if (q < 0.35) { for (let k = 0; k < 9; k++) this.tom(4300, 0.04, 0.035, 'sine', 4250, p, 0.008, k * 0.07 + (k > 4 ? 0.2 : 0)); } // grilo
    else if (q < 0.6) { this.tom(390, 0.35, 0.09, 'sine', 370, p, 0.08); this.tom(350, 0.6, 0.11, 'sine', 320, p, 0.1, 0.5); } // coruja
    else if (q < 0.82) { this.tom(95, 1.4, 0.07, 'sawtooth', 140, p, 0.5); this.ruido(1.2, 0.08, 'bandpass', 420, p, 8, 620, 0, 0.5); } // metal rangendo
    else { for (let k = 0; k < 2; k++) this.tom(520, 0.3, 0.06, 'sawtooth', 360, p, 0.03, k * 0.38); } // corvo
  },
  ambiente(perseguicao, gerVol) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.caca.gain.setTargetAtTime(perseguicao ? 0.07 : 0, t, perseguicao ? 0.35 : 1.2);
    this.gerG.gain.setTargetAtTime(gerVol * 0.07, t, 0.3);
    if (!this.on || c.state !== 'running') return;
    if (perseguicao && t >= this.prox.caca) { // tambores da caçada
      this.prox.caca = t + 0.86;
      [[0, 1], [0.215, 0.5], [0.43, 0.8], [0.645, 0.5]].forEach(([at, v]) => { this.tom(90, 0.18, 0.22 * v, 'sine', 42, null, 0.004, at); this.ruido(0.07, 0.07 * v, 'lowpass', 900, null, 1, 300, at); });
    }
    if (t >= this.prox.noite) { this.prox.noite = t + 5 + Math.random() * 9; this.noite(); }
  }
};

