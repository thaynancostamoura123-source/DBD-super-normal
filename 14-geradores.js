// =====================================================================
// GERADORES — malha 3D do gerador (modelo "generator dead by daylight"):
// cores por vértice (sem textura), lâmpadas emissivas e mastro telescópico.
// O mastro encolhe sozinho onde o teto é baixo (túneis, andar da fábrica).
// Dados em <script id="gr-dados">; sem WebGL/dados, volta às caixas.
// =====================================================================
const VS_GR = `attribute vec3 p,n;attribute vec4 c;uniform mat4 P,V,M;uniform float m0,m1,hs;varying vec3 wp,wn;varying vec4 vc;
void main(){vec3 q=p;if(q.y>m1)q.y-=hs;else if(q.y>m0)q.y=m0+(q.y-m0)*(1.-hs/(m1-m0));
vec4 W=M*vec4(q,1.);wp=W.xyz;wn=(M*vec4(n,0.)).xyz;vc=c;gl_Position=P*V*W;}`;
const FS_GR = `precision mediump float;varying vec3 wp,wn;varying vec4 vc;uniform vec3 eye,fogC,ceu,solo,lua,luaC,lamp;uniform vec2 fogR;uniform vec4 Lp[16],Lc[16];uniform float alfa,bri;
void main(){vec3 nn=normalize(wn);vec3 a=mix(solo,ceu,nn.y*.5+.5)+luaC*max(dot(nn,lua),0.);
for(int i=0;i<16;i++){vec3 d=Lp[i].xyz-wp;float l=length(d)+.001;float at=max(0.,1.-l/Lp[i].w);a+=Lc[i].rgb*at*at*(max(dot(nn,d/l),0.)*.85+.15);}
vec3 col=vc.rgb*bri*a+lamp*vc.a;float f=smoothstep(fogR.x,fogR.y,length(wp-eye));
gl_FragColor=vec4(mix(col,fogC,f),alfa);}`;
const GER = {
  META: {"nv": 17025, "ni": 88797, "iOff": 340500, "geoLen": 518094, "min": [-0.398, 0.0, -0.45], "max": [0.383, 3.325, 0.64], "lampada": [0.007, 3.031, 0.405], "m0": 1.196, "m1": 2.614, "alt": 3.325},
  pronto: false, lista: [], xf: new Xf(),
  inicia(gl) {
    try {
      const el = document.getElementById('gr-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length), M = this.META;
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, u8.buffer.slice(0, M.iOff), gl.STATIC_DRAW);
      this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u8.buffer.slice(M.iOff, M.geoLen), gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_GR)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_GR));
      ['p', 'n', 'c'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'm0', 'm1', 'hs', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'alfa', 'bri', 'lamp']) this.u[n] = gl.getUniformLocation(pr, n);
      this.pronto = true;
    } catch (e) { console.warn('Gerador 3D indisponível, usando caixas', e); }
  },
  // giro (múltiplos de 90°, para variar) e quanto o mastro precisa encolher sob tetos baixos — calculado uma vez por gerador
  info(g) {
    if (g._gr) return g._gr;
    const M = this.META, yaw = ((g.id * 5 + 1) % 4) * Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw);
    const mx = M.lampada[0] * c + M.lampada[2] * s, mz = -M.lampada[0] * s + M.lampada[2] * c; // posição do mastro após o giro (ry)
    let teto = 99;
    for (const [dx, dz] of [[0, 0], [mx, mz]]) { // célula do corpo e do mastro: primeiro bloco sólido acima do topo do gerador
      const i = ci(g.x + dx), j = ci(g.z + dz); if (i < 0 || j < 0 || i >= NG || j >= NG) continue;
      const sp = SP[j * NG + i]; for (let k = 0; k < sp.length; k += 3) if (sp[k] >= g.y + 0.99) { teto = Math.min(teto, sp[k] - g.y); break; }
    }
    const hs = clamp(M.alt - (teto - 0.1), 0, (M.m1 - M.m0) * 0.88);
    return g._gr = { yaw, hs, lx: mx, lz: mz, ly: M.lampada[1] - hs };
  },
  // anel de progresso no chão, em volta do gerador (escuro = falta consertar; laranja = feito até aqui; dourado = pronto)
  anel(L, x, p, feito) {
    const Rr = 0.62, S = 2 * Rr, h = 0.03;
    for (let i = 0; i < 4; i++) {
      const [sx, sz, dx, dz] = [[-Rr, -Rr, 1, 0], [Rr, -Rr, 0, 1], [Rr, Rr, -1, 0], [-Rr, Rr, 0, -1]][i], f = clamp(p * 4 - i, 0, 1) * S;
      L.caixa(x.m, sx + dx * S / 2, 0.012, sz + dz * S / 2, dx ? S / 2 : h, 0.012, dz ? S / 2 : h, [0.07, 0.07, 0.07], 0, 1);
      if (f > 0.01) L.caixa(x.m, sx + dx * f / 2, 0.016, sz + dz * f / 2, dx ? f / 2 : h, 0.012, dz ? f / 2 : h, feito ? [1, 0.85, 0.4] : [0.95, 0.6, 0.2], feito ? 0.7 : 0.9, 1);
    }
  },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, M = this.META, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.alfa, 1); gl.uniform1f(u.bri, 1.55);
    gl.uniform1f(u.m0, M.m0); gl.uniform1f(u.m1, M.m1);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, FL, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    const lim = amb.fogR[1] + 3;
    for (const e of this.lista) {
      if (Math.hypot(e.m[12] - cam.eye[0], e.m[14] - cam.eye[2]) > lim) continue; // além da névoa: não desenha
      gl.uniformMatrix4fv(u.M, false, e.m); gl.uniform1f(u.hs, e.hs); gl.uniform3fv(u.lamp, e.e);
      gl.drawElements(gl.TRIANGLES, M.ni, gl.UNSIGNED_SHORT, 0);
    }
    for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};
// FIM GERADORES

