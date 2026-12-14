// =====================================================================
// 6. RENDERIZAÇÃO — WebGL puro (sem bibliotecas). Cenário estático em um
//    único buffer; atores e objetos dinâmicos em lote recriado a cada quadro.
// =====================================================================
const hex = (c, k = 1) => [((c >> 16) & 255) / 255 * k, ((c >> 8) & 255) / 255 * k, (c & 255) / 255 * k];
const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; },
  olhar(e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
};
class Xf { // pilha de transformações para montar bonecos
  constructor() { this.m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); this.p = []; }
  reset() { this.m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); this.p.length = 0; return this; }
  push() { this.p.push(this.m.slice()); return this; } pop() { this.m = this.p.pop(); return this; }
  t(x, y, z) { const m = this.m; for (let r = 0; r < 3; r++) m[12 + r] += m[r] * x + m[4 + r] * y + m[8 + r] * z; return this; }
  rx(a) { if (!a) return this; const m = this.m, c = Math.cos(a), s = Math.sin(a); for (let r = 0; r < 3; r++) { const y = m[4 + r], z = m[8 + r]; m[4 + r] = y * c + z * s; m[8 + r] = z * c - y * s; } return this; }
  ry(a) { if (!a) return this; const m = this.m, c = Math.cos(a), s = Math.sin(a); for (let r = 0; r < 3; r++) { const x = m[r], z = m[8 + r]; m[r] = x * c - z * s; m[8 + r] = x * s + z * c; } return this; }
  rz(a) { if (!a) return this; const m = this.m, c = Math.cos(a), s = Math.sin(a); for (let r = 0; r < 3; r++) { const x = m[r], y = m[4 + r]; m[r] = x * c + y * s; m[4 + r] = y * c - x * s; } return this; }
  s(x, y, z) { const m = this.m; for (let r = 0; r < 3; r++) { m[r] *= x; m[4 + r] *= y; m[8 + r] *= z; } return this; }
}
// faces de uma caixa unitária: normal + 4 cantos (±1)
const FACES = [[[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
  [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
  [[0, 0, 1], [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]]], [[0, 0, -1], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]]];

class Lote { // acumula caixas transformadas: pos(3) normal(3) cor(4: rgb + emissivo)
  constructor(max) { this.f = max ? new Float32Array(max * 24 * 10) : []; this.n = 0; this.max = max; }
  limpa() { this.n = 0; if (!this.max) this.f = []; }
  // caixa em coordenadas locais da matriz m (centro c, meia-medida h)
  caixa(m, cx, cy, cz, hx, hy, hz, cor, em = 0, ao = 0.72, semBase = true) {
    if (this.max && this.n >= this.max) return;
    const din = !!this.max, f = this.f, T = Lote.tmp; let o = this.n * 240;
    for (let fi = 0; fi < 6; fi++) {
      if (fi === 3 && semBase) { if (din) { f.fill(0, o, o + 40); o += 40; } continue; }
      const nn = FACES[fi][0], cs = FACES[fi][1];
      let nx = m[0] * nn[0] + m[4] * nn[1] + m[8] * nn[2], ny = m[1] * nn[0] + m[5] * nn[1] + m[9] * nn[2], nz = m[2] * nn[0] + m[6] * nn[1] + m[10] * nn[2];
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const sh = fi === 2 ? 1.08 : 1;
      for (let q = 0; q < 4; q++) {
        const c = cs[q], lx = cx + c[0] * hx, ly = cy + c[1] * hy, lz = cz + c[2] * hz, k = (c[1] < 0 ? ao : 1) * sh, b = q * 10;
        T[b] = m[0] * lx + m[4] * ly + m[8] * lz + m[12]; T[b + 1] = m[1] * lx + m[5] * ly + m[9] * lz + m[13]; T[b + 2] = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
        T[b + 3] = nx; T[b + 4] = ny; T[b + 5] = nz; T[b + 6] = cor[0] * k; T[b + 7] = cor[1] * k; T[b + 8] = cor[2] * k; T[b + 9] = em;
      }
      if (din) { f.set(T, o); o += 40; }
      else for (const q of [0, 1, 2, 0, 2, 3]) for (let e = 0; e < 10; e++) f.push(T[q * 10 + e]);
    }
    this.n++;
  }
}
Lote.tmp = new Float32Array(40);
const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const VS = `attribute vec3 p,n;attribute vec4 c;uniform mat4 P,V;varying vec3 wp,wn;varying vec4 vc;
void main(){wp=p;wn=n;vc=c;gl_Position=P*V*vec4(p,1.);}`;
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 wp,wn;varying vec4 vc;uniform sampler2D txA,txB;
uniform vec3 eye,fogC,ceu,solo,lua,luaC;uniform vec2 fogR;uniform vec4 Lp[16],Lc[16];uniform float alfa;
void main(){vec3 nn=normalize(wn);vec3 a=mix(solo,ceu,nn.y*.5+.5)+luaC*max(dot(nn,lua),0.);
for(int i=0;i<16;i++){vec3 d=Lp[i].xyz-wp;float l=length(d)+.001;float at=max(0.,1.-l/Lp[i].w);a+=Lc[i].rgb*at*at*(max(dot(nn,d/l),0.)*.85+.15);}
vec3 base=vc.rgb;float em=max(vc.a,0.);
// textura do cenário: alfa negativo = -(1 + padrão), +8 = padrão em escala dobrada
float k=floor(-vc.a-.5);vec3 an=abs(nn);vec2 uv=an.y>.5?wp.xz:vec2(an.x>.5?wp.z:wp.x,wp.y);
float g=step(7.5,k);k-=8.*g;uv*=(1.-.5*g)*.5;
vec4 m=vec4(equal(vec4(mod(k,4.)),vec4(0.,1.,2.,3.)));
float t=k<3.5?dot(texture2D(txA,uv),m):dot(texture2D(txB,uv),m);
if(vc.a<-.5)base*=t*2.;
vec3 col=base*a+base*em*1.6;float f=smoothstep(fogR.x,fogR.y,length(wp-eye));
gl_FragColor=vec4(mix(col,fogC,f),alfa);}`;

// ---------------------------------------------------------- texturas de parede e piso
// Geradas no navegador (sem arquivos): 8 padrões em tons de cinza, um por canal, 128 = neutro.
// txA: tijolo, concreto, asfalto, terra · txB: madeira, chapa, grama, lajota
const PADRAO = [3, 2, 1, 0, 5, 4, 6, 5, 1, 1, 3, 7, 5, 5, 5, 5, 5, 4, 5, 1, 8]; // material -> padrão
const codTex = m => -(1 + PADRAO[m]);
function texturasCenario() {
  const N = 256, r = semente(9);
  const grade = n => Float32Array.from({ length: n * n }, () => r() * 2 - 1);
  const G8 = grade(8), G16 = grade(16), G32 = grade(32), G64 = grade(64), G128 = grade(128), G256 = grade(256);
  const ruido = (G, n, x, y) => { // ruído suave que se repete sem emenda
    const fx = x * n / N, fy = y * n / N, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const g = (a, b) => G[(b % n) * n + (a % n)];
    return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
  };
  const grao = (x, y) => G256[y * N + x];
  const junta = (v, passo, l) => v % passo < l;
  const P = [
    (x, y) => { const f = y >> 5, xx = (x + (f % 2) * 32) % N; if (junta(y, 32, 3) || junta(xx, 64, 3)) return 1.3 + grao(x, y) * 0.1; // tijolo
      return 0.98 + G32[(f * 5 + (xx >> 6) * 11) % 1024] * 0.2 + ruido(G64, 64, x, y) * 0.1 + grao(x, y) * 0.08 - (junta(y + 29, 32, 3) ? 0.15 : 0); },
    (x, y) => 1 + ruido(G8, 8, x, y) * 0.13 + ruido(G32, 32, x, y) * 0.09 + grao(x, y) * 0.07 - (x < 2 || y < 2 ? 0.28 : 0) - (ruido(G16, 16, x, y) > 0.55 ? 0.1 : 0), // concreto
    (x, y) => 1 + ruido(G16, 16, x, y) * 0.07 + ruido(G128, 128, x, y) * 0.16 + grao(x, y) * 0.16 - (Math.abs(ruido(G8, 8, x, y)) < 0.025 ? 0.3 : 0), // asfalto
    (x, y) => { const p = ruido(G64, 64, x, y); return 1 + ruido(G8, 8, x, y) * 0.18 + ruido(G32, 32, x, y) * 0.14 + grao(x, y) * 0.1 + (p > 0.45 ? 0.3 : p < -0.55 ? -0.25 : 0); }, // terra
    (x, y) => { const t = y >> 5; if (junta(y, 32, 2) || junta(x + t * 90, N, 2)) return 0.55; // tábuas
      return 1 + G16[(t * 7) % 256] * 0.14 + ruido(G64, 64, x >> 3, y * 2 % N) * 0.2 + grao(x, y) * 0.05; },
    (x, y) => 1 + Math.sin(x * Math.PI * 2 * 8 / N) * 0.17 + ruido(G32, 32, x, y) * 0.07 - Math.max(0, ruido(G16, 16, x, y >> 2)) * 0.22 - (junta(y, 128, 3) ? 0.3 : 0) + grao(x, y) * 0.04, // chapa ondulada
    (x, y) => 1 + ruido(G16, 16, x, y) * 0.2 + ruido(G128, 128, x, y) * 0.3 + grao(x, y) * 0.2, // grama
    (x, y) => { if (junta(x, 64, 2) || junta(y, 64, 2)) return 0.68; // lajota
      return 1 + G16[((y >> 6) * 4 + (x >> 6)) * 9 % 256] * 0.13 + ruido(G32, 32, x, y) * 0.08 + grao(x, y) * 0.05; }
  ];
  return [0, 4].map(b => {
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) d[(y * N + x) * 4 + c] = clamp(P[b + c](x, y) * 128, 0, 255);
    return d;
  });
}

// ---------------------------------------------------------- céu: estrelas e lua (só visual)
const DIR_LUA = [0.45, 0.33, -0.83].map((v, i, a) => v / Math.hypot(...a)); // onde a lua aparece
const LUZ_LUA = [0.40, 0.66, -0.64]; // o luar vem do mesmo lado, um pouco mais alto
const VS_CEU = `attribute vec2 q;uniform vec3 fr,dr,cm;varying vec3 d;
void main(){d=fr+q.x*dr+q.y*cm;gl_Position=vec4(q,0.,1.);}`;
const FS_CEU = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 d;uniform vec3 hor,lua;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ru(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 v=normalize(d);float alt=clamp(v.y,0.,1.);
vec3 col=mix(hor,vec3(.012,.02,.055),pow(alt,.45));
vec3 p=v*130.,i=floor(p);float n=h(i);
if(n>.965){float b=(n-.965)/.035;col+=vec3(.75,.82,1.)*smoothstep(.34,.05,length(fract(p)-.5))*(.35+b)*smoothstep(.01,.12,v.y);}
float a=distance(v,lua);
col+=vec3(.20,.27,.42)*exp(-a*9.)+vec3(.35,.42,.55)*exp(-a*30.);
float disco=smoothstep(.047,.043,a);
col=mix(col,vec3(.93,.94,.88)*(.72+.38*ru(v*75.)),disco);
gl_FragColor=vec4(col,1.);}`;

class Render {
  constructor(cv) {
    const gl = this.gl = cv.getContext('webgl', { antialias: true, alpha: false }) || cv.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL indisponível');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    this.u = {}; for (const n of ['P', 'V', 'eye', 'fogC', 'ceu', 'solo', 'lua', 'luaC', 'fogR', 'Lp', 'Lc', 'alfa', 'txA', 'txB']) this.u[n] = gl.getUniformLocation(pr, n);
    this.at = { p: gl.getAttribLocation(pr, 'p'), n: gl.getAttribLocation(pr, 'n'), c: gl.getAttribLocation(pr, 'c') };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    // unidades 6 e 7 ficam reservadas para o cenário (os modelos usam as primeiras)
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    texturasCenario().forEach((d, k) => {
      gl.activeTexture(gl.TEXTURE6 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    });
    gl.activeTexture(gl.TEXTURE0);
    this.din = new Lote(2600); this.aura = new Lote(700);
    this.bufD = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufD); gl.bufferData(gl.ARRAY_BUFFER, this.din.f.byteLength, gl.DYNAMIC_DRAW);
    this.bufA = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufA); gl.bufferData(gl.ARRAY_BUFFER, this.aura.f.byteLength, gl.DYNAMIC_DRAW);
    const idx = new Uint16Array(2600 * 36); for (let b = 0; b < 2600; b++) for (let f = 0; f < 6; f++) { const v = b * 24 + f * 4, o = b * 36 + f * 6; idx.set([v, v + 1, v + 2, v, v + 2, v + 3], o); }
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.estat = null; this.nEstat = 0; this.xf = new Xf();
    this.Lp = new Float32Array(64); this.Lc = new Float32Array(64);
  }
  ceu(cam, amb) {
    const gl = this.gl;
    if (!this.prCeu) {
      const sh = (t, c) => { const o = gl.createShader(t); gl.shaderSource(o, c); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = this.prCeu = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS_CEU)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS_CEU)); gl.linkProgram(pr);
      this.uCeu = {}; for (const n of ['fr', 'dr', 'cm', 'hor', 'lua']) this.uCeu[n] = gl.getUniformLocation(pr, n);
      this.aCeu = gl.getAttribLocation(pr, 'q'); this.bufCeu = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufCeu);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }
    const u = this.uCeu, e = cam.eye, a = cam.alvo, t = Math.tan(cam.fov / 2), asp = gl.canvas.width / gl.canvas.height;
    let f = [a[0] - e[0], a[1] - e[1], a[2] - e[2]]; const lf = Math.hypot(...f) || 1; f = f.map(v => v / lf);
    let r = [-f[2], 0, f[0]]; const lr = Math.hypot(...r) || 1; r = r.map(v => v / lr);
    const c = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    gl.useProgram(this.prCeu); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.uniform3fv(u.fr, f); gl.uniform3fv(u.dr, r.map(v => v * t * asp)); gl.uniform3fv(u.cm, c.map(v => v * t));
    gl.uniform3fv(u.hor, amb.fog); gl.uniform3fv(u.lua, DIR_LUA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufCeu); gl.enableVertexAttribArray(this.aCeu); gl.vertexAttribPointer(this.aCeu, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.useProgram(this.pr);
  }
  // cone de luz vermelha do assassino: sai dos pés e abre para a frente (o assassino não vê); soma luz (quanto mais longe, mais fraco)
  desenhaCone(m) {
    const gl = this.gl, u = this.u, N = 28, v = [];
    const vert = (x, y, z, forca) => v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], 0, 1, 0, forca, forca * 0.04, forca * 0.02, 0.6);
    // ponta nos pés, abrindo para a frente até um arco a ~4,5 m
    const borda = (i, y) => { const a = -0.42 + 0.84 * i / N, r = 4.5 - 0.5 * (2 * i / N - 1) ** 2; return [Math.sin(a) * r, y, 0.1 + Math.cos(a) * r]; };
    for (let i = 0; i < N; i++) {
      vert(0, 0.05, 0.1, 0.8); vert(...borda(i, 0.04), 0.05); vert(...borda(i + 1, 0.04), 0.05); // mancha no chão
      vert(0, 0.06, 0.1, 0.35); vert(...borda(i, 0.45), 0); vert(...borda(i + 1, 0.45), 0);      // leve volume de luz
    }
    if (!this.bufCone) this.bufCone = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufCone); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); this.atributos();
    gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.uniform1f(u.alfa, 0.42); gl.uniform2fv(u.fogR, [500, 600]);
    gl.drawArrays(gl.TRIANGLES, 0, v.length / 10);
    gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.uniform1f(u.alfa, 1);
  }
  atributos() {
    const gl = this.gl, a = this.at;
    gl.enableVertexAttribArray(a.p); gl.enableVertexAttribArray(a.n); gl.enableVertexAttribArray(a.c);
    gl.vertexAttribPointer(a.p, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(a.n, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(a.c, 4, gl.FLOAT, false, 40, 24);
  }
  // cenário estático: colunas sólidas da grade (mescladas) + decoração
  montaCenario(sv, extras) {
    const L = new Lote(0), I = ID;
    const excl = new Map();
    const ex = (x0, z0, x1, z1, y0, y1) => { for (let j = ci(z0 + 1e-3); j <= ci(z1 - 1e-3); j++) for (let i = ci(x0 + 1e-3); i <= ci(x1 - 1e-3); i++) { const c = j * NG + i; if (!excl.has(c)) excl.set(c, []); excl.get(c).push([y0, y1]); } };
    if (sv) {
      for (const g of sv.ger) ex(g.x - 0.5, g.z - 0.5, g.x + 0.5, g.z + 0.5, g.y, g.y + 1.0);
      for (const p of sv.por) ex(p.x0, p.z0, p.x1, p.z1, 0, 3.6);
      for (const h of sv.gan) ex(h.x - 0.2, h.z - 0.2, h.x + 0.2, h.z + 0.2, h.y, h.y < 0 ? -0.3 : h.y + 3.1);
      for (const m of sv.arm) { const lx = m.dx ? 0.25 : 0.5, lz = m.dx ? 0.5 : 0.25; ex(m.x - lx, m.z - lz, m.x + lx, m.z + lz, m.y, m.y + 2.1); }
      for (const o of sv.M.ocultos) ex(...o);
    }
    const chave = new Array(NG * NG), vis = new Uint8Array(NG * NG);
    for (let c = 0; c < NG * NG; c++) {
      let s = SP[c];
      for (const [a, b] of excl.get(c) || []) { // recorta apenas o intervalo de altura do objeto
        const o = []; for (let k = 0; k < s.length; k += 3) { const p = s[k], q = s[k + 1], m = s[k + 2]; if (q <= a + 0.01 || p >= b - 0.01) o.push(p, q, m); else { if (p < a - 0.01) o.push(p, a, m); if (q > b + 0.01) o.push(b, q, m); } }
        s = o;
      }
      chave[c] = s.join(',');
    }
    for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) {
      const c = j * NG + i; if (vis[c]) continue;
      const k = chave[c]; let w = 1, h = 1;
      while (i + w < NG && !vis[c + w] && chave[c + w] === k && w < 40) w++;
      let ok = true;
      while (ok && j + h < NG && h < 40) { for (let q = 0; q < w; q++) { const cc = (j + h) * NG + i + q; if (vis[cc] || chave[cc] !== k) { ok = false; break; } } if (ok) h++; }
      for (let b = 0; b < h; b++) for (let q = 0; q < w; q++) vis[(j + b) * NG + i + q] = 1;
      if (!k) continue;
      const s = k.split(',').map(Number), x0 = cw(i) - CEL / 2, z0 = cw(j) - CEL / 2, x1 = x0 + w * CEL, z1 = z0 + h * CEL;
      for (let q = 0; q < s.length; q += 3) {
        let y0 = Math.max(s[q], -3), y1 = s[q + 1]; if (y1 <= -2.95) continue;
        const mt = MAT[s[q + 2]], v = 0.975 + ((i * 7 + j * 13 + q) % 5) * 0.012;
        L.caixa(I, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, [mt[0] * v, mt[1] * v, mt[2] * v], codTex(s[q + 2]), y1 - y0 > 1.5 ? 0.55 : 0.8);
      }
    }
    const deco = d => {
      const cor = hex(d.c);
      if (d.t === 'b') L.caixa(I, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, (d.z0 + d.z1) / 2, Math.abs(d.x1 - d.x0) / 2, Math.abs(d.y1 - d.y0) / 2, Math.abs(d.z1 - d.z0) / 2, cor, d.e, 0.9);
      else { const n = 8; for (let k = 0; k < n; k++) { const a = k / n * Math.PI; const x = new Xf().t(d.x, d.y0 + d.h / 2, d.z).ry(a); L.caixa(x.m, 0, 0, 0, d.r, d.h / 2, d.r * 0.41, cor, d.e, 0.85); } }
    };
    if (sv) {
      sv.M.deco.forEach(deco);
      // molduras das janelas, ganchos e armários (modelos fixos)
      for (const w of sv.jan) {
        const tx = w.nz, tz = w.nx, hw = w.w / 2 + 0.25, x = new Xf().t(w.x, w.y, w.z).ry(Math.atan2(w.nx, w.nz)).m;
        L.caixa(x, 0, 0.95, 0, hw, 0.06, 0.3, [0.32, 0.22, 0.13]); L.caixa(x, 0, 2.05, 0, hw, 0.06, 0.3, [0.32, 0.22, 0.13]);
        L.caixa(x, -hw, 1.5, 0, 0.06, 0.55, 0.3, [0.32, 0.22, 0.13]); L.caixa(x, hw, 1.5, 0, 0.06, 0.55, 0.3, [0.32, 0.22, 0.13]);
      }
      if (!HK.pronto) for (const h of sv.gan) {
        const x = new Xf().t(h.x, h.y, h.z).ry(Math.atan2(h.dx, h.dz)).m;
        L.caixa(x, 0, 0.05, 0, 0.4, 0.05, 0.4, [0.2, 0.16, 0.12]);
        L.caixa(x, 0, 1.55, 0, 0.09, 1.55, 0.09, [0.35, 0.16, 0.12]);
        L.caixa(x, 0, 3.05, 0.3, 0.07, 0.07, 0.38, [0.35, 0.16, 0.12]);
        L.caixa(x, 0, 2.85, 0.62, 0.03, 0.2, 0.03, [0.55, 0.55, 0.55], 0.1);
        L.caixa(x, 0, 2.68, 0.55, 0.03, 0.03, 0.08, [0.55, 0.55, 0.55], 0.1);
      }
      if (!AR.pronto) for (const m of sv.arm) {
        const x = new Xf().t(m.x, m.y, m.z).ry(Math.atan2(m.dx, m.dz)).m;
        L.caixa(x, 0, 1.05, -0.05, 0.5, 1.05, 0.22, [0.33, 0.37, 0.36]);
        for (let k = 0; k < 3; k++) L.caixa(x, 0, 1.6 + k * 0.1, 0.18, 0.3, 0.015, 0.02, [0.1, 0.1, 0.1]);
      }
      if (!GER.pronto) for (const g of sv.ger) {
        const x = new Xf().t(g.x, g.y, g.z).m;
        L.caixa(x, 0, 0.38, 0, 0.5, 0.38, 0.45, [0.3, 0.27, 0.2]); L.caixa(x, -0.15, 0.85, 0, 0.3, 0.1, 0.3, [0.22, 0.2, 0.18]);
        L.caixa(x, 0.38, 1.6, 0.38, 0.04, 0.85, 0.04, [0.3, 0.3, 0.3]);
        for (let k = 0; k < 4; k++) L.caixa(x, 0.51, 0.25 + k * 0.12, 0, 0.01, 0.03, 0.3, [0.15, 0.13, 0.1]);
      }
    }
    if (extras) extras.forEach(deco);
    // detalhes do chão: rachaduras, poças e folhas (sem colisão)
    for (let k = 0; k < 520 * ESC * ESC; k++) {
      const x = rnd(-47 * ESC, 47 * ESC), z = rnd(-47 * ESC, 47 * ESC), y = chao(x, z, 8);
      if (y < -2.7 && y > -2.8) { } else if (Math.abs(y) > 0.05 && Math.abs(y + 2.6) > 0.05) continue;
      const tp = k % 3, r = rnd(0.25, 0.9), mt = SP[ci(z) * NG + ci(x)].find((v, q) => q % 3 === 2 && SP[ci(z) * NG + ci(x)][q - 1] === y) ?? 0, base = MAT[mt] || MAT[0];
      const cor = tp === 0 ? base.map(v => v * 0.55) : tp === 1 ? base.map(v => v * 0.7) : [base[0] * 0.9 + 0.04, base[1] * 0.85 + 0.02, base[2] * 0.6];
      L.caixa(I, x, y + 0.012 + k * 1e-5, z, tp === 1 ? r * 0.12 : r, 0.01, tp === 1 ? r * 1.6 : r * 0.7, cor, codTex(mt), 1);
    }
    const gl = this.gl, f = new Float32Array(L.f);
    if (this.estat) gl.deleteBuffer(this.estat);
    this.estat = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.estat); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    this.nEstat = f.length / 10;
  }
  luzes(lista, eye) {
    const L = lista.slice().sort((a, b) => (Math.hypot(a.x - eye[0], a.y - eye[1], a.z - eye[2]) - a.r * 0.5) - (Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]) - b.r * 0.5)).slice(0, 16);
    this.Lp.fill(0); this.Lc.fill(0);
    L.forEach((l, k) => { this.Lp.set([l.x, l.y, l.z, l.r], k * 4); this.Lc.set([l.c[0] * (l.i ?? 1), l.c[1] * (l.i ?? 1), l.c[2] * (l.i ?? 1), 0], k * 4); });
    for (let k = L.length; k < 16; k++) this.Lp[k * 4 + 3] = 0.01;
  }
  quadro(cam, amb) {
    const gl = this.gl, c = gl.canvas, u = this.u;
    gl.viewport(0, 0, c.width, c.height);
    gl.clearColor(amb.fog[0], amb.fog[1], amb.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.ceu(cam, amb);
    const Pm = M4.persp(cam.fov, c.width / c.height, 0.08, 120), Vm = M4.olhar(cam.eye, cam.alvo);
    gl.uniformMatrix4fv(u.P, false, Pm);
    gl.uniformMatrix4fv(u.V, false, Vm);
    gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.fogC, amb.fog); gl.uniform2fv(u.fogR, amb.fogR);
    gl.uniform3fv(u.ceu, amb.ceu); gl.uniform3fv(u.solo, amb.solo); gl.uniform3fv(u.lua, LUZ_LUA); gl.uniform3fv(u.luaC, amb.lua);
    gl.uniform4fv(u.Lp, this.Lp); gl.uniform4fv(u.Lc, this.Lc); gl.uniform1f(u.alfa, 1); gl.uniform1i(u.txA, 6); gl.uniform1i(u.txB, 7);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    if (this.estat) { gl.bindBuffer(gl.ARRAY_BUFFER, this.estat); this.atributos(); gl.drawArrays(gl.TRIANGLES, 0, this.nEstat); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    if (this.din.n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufD); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.din.f.subarray(0, this.din.n * 240)); this.atributos(); gl.drawElements(gl.TRIANGLES, this.din.n * 36, gl.UNSIGNED_SHORT, 0); }
    if (GF.lista.length) { if (GF.pronto) GF.desenha(this, cam, amb, Pm, Vm); GF.lista.length = 0; }
    if (RM.lista.length) { if (RM.pronto) RM.desenha(this, cam, amb, Pm, Vm); RM.lista.length = 0; }
    if (RN.lista.length) { if (RN.pronto) RN.desenha(this, cam, amb, Pm, Vm); RN.lista.length = 0; }
    if (CA.lista.length) { if (CA.pronto) CA.desenha(this, cam, amb, Pm, Vm); CA.lista.length = 0; }
    if (GER.lista.length) { if (GER.pronto) GER.desenha(this, cam, amb, Pm, Vm); GER.lista.length = 0; }
    if (AR.lista.length) { if (AR.pronto) AR.desenha(this, cam, amb, Pm, Vm); AR.lista.length = 0; }
    if (PP.lista.length) { if (PP.pronto) PP.desenha(this, cam, amb, Pm, Vm); PP.lista.length = 0; }
    if (HK.lista.length) { if (HK.pronto) HK.desenha(this, cam, amb, Pm, Vm); HK.lista.length = 0; }
    if (this.cone) { this.desenhaCone(this.cone); this.cone = null; }
    if (this.aura.n) { // auras visíveis através das paredes
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniform1f(u.alfa, 0.4); gl.uniform2fv(u.fogR, [500, 600]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.aura.f.subarray(0, this.aura.n * 240)); this.atributos(); gl.drawElements(gl.TRIANGLES, this.aura.n * 36, gl.UNSIGNED_SHORT, 0);
    }
  }
}

