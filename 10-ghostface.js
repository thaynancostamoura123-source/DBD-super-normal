// =====================================================================
// GHOSTFACE — malha 3D com textura (corpo + faca), dados embutidos em base64
// no <script id="gf-dados">. O modelo original não tem esqueleto: aqui ele usa
// 5 "ossos" calculados (coluna, braço E/D, perna E/D) com pesos gravados em
// cada vértice. Só o assassino com modelo:'ghostface' usa este desenho; sem
// WebGL/dados, o jogo volta sozinho ao boneco de caixas.
// =====================================================================
const VS_GF = `attribute vec3 p,n;attribute vec2 uv;attribute vec4 w;uniform mat4 P,V,M;uniform mat4 B[5];uniform vec4 art;uniform vec2 alt;
vec3 dobra(vec3 v,float y,float a){float k=a*(1.-smoothstep(y-.07,y+.07,p.y)),c=cos(k),s=sin(k);v.y-=y;return vec3(v.x,c*v.y-s*v.z+y,s*v.y+c*v.z);}
varying vec3 wp,wn;varying vec2 vt;
void main(){float wi=1.-w.x-w.y-w.z-w.w;mat4 ba=p.x>0.?B[2]:B[1];vec4 q=vec4(p,1.),d=vec4(n,0.);
float co=p.x>0.?art.w:art.z;vec4 qa=vec4(dobra(p,alt.y,co),1.),ql=vec4(dobra(p,alt.x,art.x),1.),qr=vec4(dobra(p,alt.x,art.y),1.);
vec4 s=wi*q+w.x*(B[0]*q)+w.y*(ba*qa)+w.z*(B[3]*ql)+w.w*(B[4]*qr);
vec4 sn=wi*d+w.x*(B[0]*d)+w.y*(ba*d)+w.z*(B[3]*d)+w.w*(B[4]*d);
vec4 W=M*s;wp=W.xyz;wn=(M*vec4(sn.xyz,0.)).xyz;vt=uv;gl_Position=P*V*W;}`;
const FS_GF = `precision mediump float;varying vec3 wp,wn;varying vec2 vt;uniform sampler2D tx;uniform float em,bri;
uniform vec3 eye,fogC,ceu,solo,lua,luaC;uniform vec2 fogR;uniform vec4 Lp[16],Lc[16];uniform float alfa;
void main(){vec3 nn=normalize(wn);if(!gl_FrontFacing)nn=-nn;vec3 a=mix(solo,ceu,nn.y*.5+.5)+luaC*max(dot(nn,lua),0.);
for(int i=0;i<16;i++){vec3 d=Lp[i].xyz-wp;float l=length(d)+.001;float at=max(0.,1.-l/Lp[i].w);a+=Lc[i].rgb*at*at*(max(dot(nn,d/l),0.)*.85+.15);}
vec3 b=texture2D(tx,vt).rgb*bri;vec3 col=b*a+b*em*1.6;float f=smoothstep(fogR.x,fogR.y,length(wp-eye));
gl_FragColor=vec4(mix(col,fogC,f),alfa);}`;
const GF = {
  META: {"subs": [{"nome": "MI_OKMask-material", "tex": 0, "em": 0.3, "vOff": 0, "nv": 392, "iOff": 10976, "ni": 2094}, {"nome": "MI_OKHead007-material", "tex": 1, "em": 0.05, "vOff": 15164, "nv": 470, "iOff": 28324, "ni": 2316}, {"nome": "MI_OKHood007-material", "tex": 2, "em": 0.1, "vOff": 32956, "nv": 3464, "iOff": 129948, "ni": 16098}, {"nome": "MI_OKTorso007-material", "tex": 3, "em": 0.1, "vOff": 162144, "nv": 1171, "iOff": 194932, "ni": 5892}, {"nome": "MI_OKDress007-material", "tex": 4, "em": 0.1, "vOff": 206716, "nv": 404, "iOff": 218028, "ni": 2013}, {"nome": "MI_OKLegs007-material", "tex": 5, "em": 0.1, "vOff": 222056, "nv": 2057, "iOff": 279652, "ni": 10272}], "quadril": 0.97, "ombro": [0.22, 1.44], "mao": [0.379, 0.8581, 0.0563], "faca": {"tex": 6, "em": 0.06, "vOff": 300196, "nv": 1962, "iOff": 355132, "ni": 9582, "ext": [-0.081, 0.339]}, "nTex": 7, "texOff": [[0, 37831], [37831, 380], [38211, 25331], [63542, 25721], [89263, 19449], [108712, 5326], [114038, 18871]], "geoLen": 374296}, pronto: false, lista: [], B: new Float32Array(80), B0: new Float32Array(80), xf: new Xf(), kx: new Xf(),
  inicia(gl) {
    try {
      const el = document.getElementById('gf-dados'); if (!el) return;
      const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length), M = this.META;
      for (let i = 0; i < u8.length; i++) u8[i] = bin.charCodeAt(i);
      for (let i = 0; i < 5; i++) { this.B0[i * 16] = this.B0[i * 16 + 5] = this.B0[i * 16 + 10] = this.B0[i * 16 + 15] = 1; }
      const geo = u8.buffer.slice(0, M.geoLen);
      this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo, gl.STATIC_DRAW);
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_GF)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_GF));
      ['p', 'n', 'uv', 'w'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = {}; for (const n of ['P', 'V', 'M', 'B', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'alfa', 'tx', 'em', 'bri', 'art', 'alt']) this.u[n] = gl.getUniformLocation(pr, n);
      this.tex = M.texOff.map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([40, 40, 44])); return t; });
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
      }).catch(e => console.warn('Ghostface: texturas não carregaram, usando o boneco de caixas', e));
    } catch (e) { console.warn('Ghostface indisponível, usando o boneco de caixas', e); }
  },
  // pose do corpo: x = pilha de transformações já na posição/escala do assassino
  cot(y, a) { return this.kx.reset().t(0, y, 0).rx(a).t(0, -y, 0).m.slice(); }, // cotovelo
  poe(x, p) {
    const yc = this.META.ombro[1] - 0.22, art = [p.jL || 0, p.jR || 0, p.cL || 0, p.cR || 0], alt = [this.META.quadril * 0.55, yc];
    const T = this.xf, B = this.B, M = this.META, hip = M.quadril, sx = M.ombro[0], sy = M.ombro[1];
    const coluna = () => T.reset().t(0, hip, 0).rx(p.incl).t(0, -hip, 0);
    B.set(coluna().m, 0);
    B.set(coluna().t(-sx, sy, 0).rx(p.bL).rz(-p.abL).t(sx, -sy, 0).m, 16);
    const bD = coluna().t(sx, sy, 0).rx(p.bR).rz(p.abR).t(-sx, -sy, 0).m; B.set(bD, 32);
    B.set(T.reset().t(0, hip, 0).rx(p.pL * 0.6).t(0, -hip, 0).m, 48);
    B.set(T.reset().t(0, hip, 0).rx(p.pR * 0.6).t(0, -hip, 0).m, 64);
    const mao = this.kx.reset().t(M.mao[0], M.mao[1], M.mao[2]).rx(0.35).m; // faca na mão direita, ponta levemente para baixo
    this.lista.push({ m: x.m.slice(), b: B.slice(), km: M4.mul(x.m, M4.mul(M4.mul(bD, this.cot(yc, art[3])), this.kx.reset().t(M.mao[0], M.mao[1], M.mao[2]).rx(0.35).m)), art, alt });
  },
  // faca vista em 1ª pessoa: x = mão do assassino
  faca1(x) { const k = this.kx; k.m.set(x.m); k.t(0, -0.01, 0.1).rx(0.15).s(1.8, 1.8, 1.8); this.lista.push({ km: k.m.slice() }); },
  desenha(R, cam, amb, Pm, Vm) {
    const gl = R.gl, u = this.u, M = this.META, FL = gl.FLOAT;
    gl.useProgram(this.pr);
    gl.uniformMatrix4fv(u.P, false, Pm); gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, R.Lp); gl.uniform4fv(u.Lc, R.Lc); gl.uniform1f(u.alfa, 1); gl.uniform1i(u.tx, 0); gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.CULL_FACE); // tecido fino: desenha os dois lados
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    const parte = (s, bri) => {
      gl.bindTexture(gl.TEXTURE_2D, this.tex[s.tex]); gl.uniform1f(u.em, s.em); gl.uniform1f(u.bri, bri);
      gl.vertexAttribPointer(0, 3, FL, false, 28, s.vOff); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, s.vOff + 12);
      gl.vertexAttribPointer(2, 2, FL, false, 28, s.vOff + 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, s.vOff + 24);
      gl.drawElements(gl.TRIANGLES, s.ni, gl.UNSIGNED_SHORT, s.iOff);
    };
    for (const e of this.lista) {
      gl.uniform4f(u.art, 0, 0, 0, 0); gl.uniform2f(u.alt, 0.46, 1.03);
      if (e.m) { gl.uniformMatrix4fv(u.M, false, e.m); gl.uniformMatrix4fv(u.B, false, e.b); gl.uniform4fv(u.art, e.art); gl.uniform2fv(u.alt, e.alt); for (const s of M.subs) parte(s, s.nome === 'MI_OKMask-material' ? 1.0 : 1.7); }
      gl.uniform4f(u.art, 0, 0, 0, 0); gl.uniformMatrix4fv(u.M, false, e.km); gl.uniformMatrix4fv(u.B, false, this.B0); parte(M.faca, 1.15);
    }
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.enable(gl.CULL_FACE); gl.useProgram(R.pr); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
  }
};

