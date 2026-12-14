// =====================================================================
// ARMÁRIOS — malha 3D do armário duplo (modelo "dead by daylight locker"),
// com textura (ferrugem vermelha) e a porta esquerda abrindo de verdade.
// Dados em <script id="ar-dados"> (geometria) e <script id="ar-tex"> (JPEG);
// sem WebGL/dados, volta à caixa simples.
// =====================================================================
const VS_AR = `attribute vec3 p,n;attribute vec2 u;uniform mat4 P,V,M;varying vec3 wp,wn;varying vec2 vu;
void main(){vec4 W=M*vec4(p,1.);wp=W.xyz;wn=(M*vec4(n,0.)).xyz;vu=u;gl_Position=P*V*W;}`;
const FS_AR = `precision mediump float;varying vec3 wp,wn;varying vec2 vu;uniform sampler2D tx;uniform vec3 eye,fogC,ceu,solo,lua,luaC;uniform vec2 fogR;uniform vec4 Lp[16],Lc[16];uniform float bri;
void main(){vec3 nn=normalize(wn);if(!gl_FrontFacing)nn=-nn;vec3 a=mix(solo,ceu,nn.y*.5+.5)+luaC*max(dot(nn,lua),0.);
for(int i=0;i<16;i++){vec3 d=Lp[i].xyz-wp;float l=length(d)+.001;float at=max(0.,1.-l/Lp[i].w);a+=Lc[i].rgb*at*at*(max(dot(nn,d/l),0.)*.85+.15);}
vec3 col=texture2D(tx,vu).rgb*bri*a;float f=smoothstep(fogR.x,fogR.y,length(wp-eye));
gl_FragColor=vec4(mix(col,fogC,f),1.);}`;
const AR = {
  META: {"n0": 540, "n1": 432, "n2": 432, "hA": [-0.4638, 0.205]},
  pronto: false, lista: [], xf: new Xf(), pa: {},
  inicia(gl) {
    try {
      const el = document.getElementById('ar-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, u8, gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_AR)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_AR));
      ['p', 'n', 'u'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'tx', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'bri']) this.u[n] = gl.getUniformLocation(pr, n);
      // textura: começa como cor lisa e troca pela imagem quando ela terminar de decodificar
      const tex = this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([92, 62, 56, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const te = document.getElementById('ar-tex');
      if (te) {
        const img = new Image();
        img.onload = () => {
          try {
            gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          } catch (e) { console.warn('Textura do armário falhou', e); }
        };
        img.src = 'data:image/jpeg;base64,' + te.textContent.trim();
      }
      this.pronto = true;
    } catch (e) { console.warn('Armário 3D indisponível, usando caixas', e); }
  },
  // monta as matrizes do armário m (corpo + porta direita fixa; porta esquerda gira na dobradiça) e agenda o desenho
  poe(m, t) {
    const M = this.META, s = this.pa[m.id] || (this.pa[m.id] = { v: m.porta ? 1 : 0, t });
    s.v += ((m.porta ? 1 : 0) - s.v) * clamp((t - s.t) * 9, 0, 1); s.t = t;
    if (Math.abs((m.porta ? 1 : 0) - s.v) < 0.003) s.v = m.porta ? 1 : 0;
    const x = this.xf; x.reset().t(m.x, m.y, m.z).ry(Math.atan2(m.dx, m.dz));
    const b = x.m.slice();
    x.t(M.hA[0], 0, M.hA[1]).ry(-1.6 * s.v).t(-M.hA[0], 0, -M.hA[1]);
    this.lista.push({ b, d: x.m.slice() });
  },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, M = this.META, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.bri, 1.9);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.tx, 0);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, FL, false, 32, 0); gl.vertexAttribPointer(1, 3, FL, false, 32, 12); gl.vertexAttribPointer(2, 2, FL, false, 32, 24);
    const lim = amb.fogR[1] + 3, n01 = M.n0 + M.n1;
    for (const e of this.lista) {
      if (Math.hypot(e.b[12] - cam.eye[0], e.b[14] - cam.eye[2]) > lim) continue;
      gl.uniformMatrix4fv(u.M, false, e.b); gl.drawArrays(gl.TRIANGLES, 0, n01);              // corpo + porta direita
      gl.uniformMatrix4fv(u.M, false, e.d); gl.drawArrays(gl.TRIANGLES, n01, M.n2);           // porta esquerda (articulada)
    }
    for (let i = 0; i < 3; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};
// FIM ARMÁRIOS

