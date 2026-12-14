// =====================================================================
// SOBREVIVENTES — malha 3D de um romano (toga + túnica). Mesmo esquema do
// Ghostface: 5 "ossos" calculados, pesos gravados nos vértices. A cor da
// toga (a "faixa") vem de uma máscara e muda por sobrevivente (ch.faixa).
// Dados em <script id="rm-dados">; sem WebGL/dados, volta ao boneco de caixas.
// =====================================================================
const FS_RM = `precision mediump float;varying vec3 wp,wn;varying vec2 vt;uniform sampler2D tx,mk;uniform vec3 tint;uniform float em,bri;
uniform vec3 eye,fogC,ceu,solo,lua,luaC;uniform vec2 fogR;uniform vec4 Lp[16],Lc[16];uniform float alfa;
void main(){vec3 nn=normalize(wn);if(!gl_FrontFacing)nn=-nn;vec3 a=mix(solo,ceu,nn.y*.5+.5)+luaC*max(dot(nn,lua),0.);
for(int i=0;i<16;i++){vec3 d=Lp[i].xyz-wp;float l=length(d)+.001;float at=max(0.,1.-l/Lp[i].w);a+=Lc[i].rgb*at*at*(max(dot(nn,d/l),0.)*.85+.15);}
vec3 b0=texture2D(tx,vt).rgb;float m=texture2D(mk,vt).r;float lu=dot(b0,vec3(.3,.59,.11));vec3 b=mix(b0,tint*(lu*2.75),m)*bri;
vec3 col=b*a+b*em;float f=smoothstep(fogR.x,fogR.y,length(wp-eye));
gl_FragColor=vec4(mix(col,fogC,f),alfa);}`;
const RM = {
  META: {"nv": 9574, "iOff": 268072, "ni": 29973, "geoLen": 328018, "quadril": 0.92, "ombro": [0.2, 1.44], "texOff": [[0, 152898], [152898, 75552]]},
  pronto: false, lista: [], B: new Float32Array(80), xf: new Xf(), kx: new Xf(),
  inicia(gl) {
    try {
      const el = document.getElementById('rm-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length), M = this.META;
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      const geo = u8.buffer.slice(0, M.geoLen);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_GF)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_RM));
      ['p', 'n', 'uv', 'w'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'B', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'alfa', 'tx', 'mk', 'tint', 'em', 'bri', 'art', 'alt']) this.u[n] = gl.getUniformLocation(pr, n);
      this.tex = M.texOff.map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([60, 55, 50])); return t; });
      Promise.all(M.texOff.map(([o, l]) => new Promise((ok, no) => {
        const im = new Image(); im.onload = () => ok(im); im.onerror = no;
        im.src = URL.createObjectURL(new Blob([u8.subarray(M.geoLen + o, M.geoLen + o + l)], { type: 'image/jpeg' }));
      }))).then(ims => {
        ims.forEach((im, i) => {
          gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
          URL.revokeObjectURL(im.src);
        });
        this.pronto = true;
      }).catch(e => console.warn('Romano: texturas não carregaram, usando o boneco de caixas', e));
    } catch (e) { console.warn('Romano indisponível, usando o boneco de caixas', e); }
  },
  // pose: braços e pernas com amplitude reduzida (toga e túnica longas)
  cot(y, a) { return this.kx.reset().t(0, y, 0).rx(a).t(0, -y, 0).m.slice(); },
  poe(x, p, cor) {
    const T = this.xf, B = this.B, M = this.META, hip = M.quadril, sx = M.ombro[0], sy = M.ombro[1], ka = 0.55, kp = 0.45;
    const coluna = () => T.reset().t(0, hip, 0).rx(p.incl).t(0, -hip, 0);
    B.set(coluna().m, 0);
    B.set(coluna().t(-sx, sy, 0).rx(p.bL * ka).rz(-p.abL).t(sx, -sy, 0).m, 16);
    B.set(coluna().t(sx, sy, 0).rx(p.bR * ka).rz(p.abR).t(-sx, -sy, 0).m, 32);
    B.set(T.reset().t(0, hip, 0).rx(p.pL * kp).t(0, -hip, 0).m, 48);
    B.set(T.reset().t(0, hip, 0).rx(p.pR * kp).t(0, -hip, 0).m, 64);
    this.lista.push({ m: x.m.slice(), b: B.slice(), c: cor, art: [p.jL || 0, p.jR || 0, p.cL || 0, p.cR || 0], alt: [M.quadril * 0.55, M.ombro[1] - 0.28] });
  },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, M = this.META, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.alfa, 1); gl.uniform1f(u.em, 0.08); gl.uniform1f(u.bri, 1.6);
    gl.uniform1i(u.tx, 0); gl.uniform1i(u.mk, 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[0]);
    gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, FL, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, 12);
    gl.vertexAttribPointer(2, 2, FL, false, 28, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 24);
    for (const e of this.lista) {
      gl.uniformMatrix4fv(u.M, false, e.m); gl.uniformMatrix4fv(u.B, false, e.b); gl.uniform3fv(u.tint, e.c); gl.uniform4fv(u.art, e.art); gl.uniform2fv(u.alt, e.alt);
      gl.drawElements(gl.TRIANGLES, M.ni, gl.UNSIGNED_SHORT, M.iOff);
    }
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};

